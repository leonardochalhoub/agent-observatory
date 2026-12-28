// Pensamento sem texto (T-20261214-pensamento-vazio): o passo entra no histórico com a frase do provedor, sem texto inventado.
// Tabela de casos: bloco com texto vazio, bloco com texto (segredo e 32 KiB), sem tokens de pensamento, redacted_thinking, Codex com reasoning.
import { join } from "node:path";
import { expect, test } from "vitest";
import { textoDoPasso } from "../../src/lib/detalhe";
import { claudeCode } from "../../src/server/adapters/claude-code";
import { codex } from "../../src/server/adapters/codex";
import { openDb } from "../../src/server/db";
import { agentDetail } from "../../src/server/detail";
import { tmp } from "./helpers";

const SECRET = "sk-ant-sintetico0000000000";
const LIMITE = 32768; // max_body_bytes: o mesmo corte dos Passos
const TS = "2026-12-14T12:00:00.000Z";
const CLAUDE = "/home/fake/projects/p/pen-1.jsonl";

const ctx = (path: string, state: Record<string, any> = {}) => ({ path, line: 1, db: null as any, config: null as any, state });
const events = (rows: any[]) => rows.filter((r) => r.kind === "event");

/** Linha de assistant com um bloco; `tokens` vira output_tokens_details.thinking_tokens quando dado. */
function asst(block: Record<string, unknown>, tokens?: number, id = "msg_pen_1") {
  return JSON.stringify({
    type: "assistant", uuid: `uuid-${id}`, sessionId: "pen-1", timestamp: TS, cwd: "/home/fake/p", gitBranch: "main",
    message: {
      id, model: "claude-sonnet-5-5", role: "assistant", content: [block], stop_reason: null,
      usage: { input_tokens: 10, output_tokens: 20, ...(tokens === undefined ? {} : { output_tokens_details: { thinking_tokens: tokens } }) },
    },
  });
}

/** Banco com um agente (id 1) e nada mais; os eventos e usos entram à mão, como o ingest os gravaria. */
function banco() {
  const db = openDb(join(tmp(), "obs.db"));
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, started_at, ended_at) VALUES (1, 'agente', 'claude-code', 'main', '2026-12-14T12:00:00Z', '2026-12-14T12:05:00Z')").run();
  return db;
}

function pensamento(db: ReturnType<typeof banco>, ref: string | null, body: string, name = "thinking") {
  db.raw
    .prepare("INSERT INTO event (run_id, ts, type, name, body, truncated, ref, src_path, src_line, read_at, key) VALUES (1, ?, 'message', ?, ?, 0, ?, 'x', 1, 'x', ?)")
    .run(TS, name, body, ref, `k-${ref ?? "sem"}-${name}-${body.length}-${Math.random()}`);
}

function uso(db: ReturnType<typeof banco>, messageId: string, reasoning: number | null) {
  db.raw
    .prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, reasoning, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, 1, ?, 'anthropic', 'claude-sonnet-5-5', ?, 'x', 1, 'x', '{}')")
    .run(messageId, TS, reasoning);
}

test("B-1 bloco com texto vazio: vira evento de pensamento com corpo vazio, sem texto inventado", () => {
  const rows = claudeCode.parseLine(asst({ type: "thinking", thinking: "", signature: "x" }, 40), ctx(CLAUDE));
  expect(events(rows)).toEqual([expect.objectContaining({ type: "message", name: "thinking", body: "", ref: "msg_pen_1" })]);
});

test("B-4 bloco com texto: o corpo é o do log, sem acréscimo", () => {
  const rows = claudeCode.parseLine(asst({ type: "thinking", thinking: "pensei em voz alta" }), ctx(CLAUDE));
  expect(events(rows)).toEqual([expect.objectContaining({ name: "thinking", body: "pensei em voz alta" })]);
});

test("B-2 textoDoPasso: pensamento sem texto diz a frase do provedor; sem corpo gravado, 'Não registrado pela fonte'", () => {
  expect(textoDoPasso({ papel: "pensamento", nome: null, texto: "", cortada: false })).toBe("pensamento · texto omitido pelo provedor");
  expect(textoDoPasso({ papel: "pensamento", nome: null, texto: "pensei", cortada: false })).toBe("pensei");
  expect(textoDoPasso({ papel: "pensamento", nome: null, texto: null, cortada: false })).toBe("Não registrado pela fonte");
  expect(textoDoPasso({ papel: "entrada", nome: null, texto: "", cortada: false })).toBe("Não registrado pela fonte");
});

test("B-2 no histórico: o passo de pensamento vazio mostra a frase do provedor", () => {
  const db = banco();
  pensamento(db, "msg_pen_1", "");
  const [passo] = agentDetail(db, 1, 1)!.passos;
  expect(passo).toMatchObject({ papel: "pensamento", texto: "", cortada: false });
  expect(textoDoPasso(passo!)).toBe("pensamento · texto omitido pelo provedor");
  db.close();
});

test("B-3 bloco sem tokens de pensamento: tokens null quando a fonte não tem o campo; 40 quando tem", () => {
  const com = claudeCode.parseLine(asst({ type: "thinking", thinking: "" }, 40), ctx(CLAUDE));
  const [uso40] = com.filter((r: any) => r.kind === "usage");
  expect(uso40).toMatchObject({ callId: "msg_pen_1", tokens: { reasoning: 40 } });
  const sem = claudeCode.parseLine(asst({ type: "thinking", thinking: "" }, undefined, "msg_sem"), ctx(CLAUDE));
  expect(events(sem)).toHaveLength(1);
  expect(sem.filter((r: any) => r.kind === "usage")).toEqual([expect.objectContaining({ callId: "msg_sem", tokens: expect.objectContaining({ reasoning: null }) })]);

  // o passo leva os tokens da chamada de mesmo ref (message.id); sem usage ou sem campo, null
  const db = banco();
  pensamento(db, "msg_pen_1", "");
  uso(db, "msg_pen_1", 40);
  pensamento(db, "msg_sem", "");
  uso(db, "msg_sem", null);
  pensamento(db, "msg_orfao", "");
  const passos = agentDetail(db, 1, 1)!.passos;
  expect(passos.map((p) => p.tokens)).toEqual([40, null, null]);
  db.close();
});

test("B-4 bloco com texto: segredo redigido e corte de 32 KiB", () => {
  const db = banco();
  pensamento(db, "msg_longo", `pensei com ${SECRET} e ${"a".repeat(40 * 1024)}`);
  const [passo] = agentDetail(db, 1, 1)!.passos;
  expect(passo!.texto).not.toContain(SECRET);
  expect(passo!.texto).toContain("[REDIGIDO:anthropic]");
  expect(Buffer.byteLength(passo!.texto!, "utf8")).toBeLessThanOrEqual(LIMITE);
  expect(passo!.cortada).toBe(true);
  db.close();
});

test("B-6 redacted_thinking: passo de pensamento com 'pensamento · protegido pelo provedor'", () => {
  const rows = claudeCode.parseLine(asst({ type: "redacted_thinking", data: "opaco" }), ctx(CLAUDE));
  expect(events(rows)).toEqual([expect.objectContaining({ name: "redacted_thinking", body: "", ref: "msg_pen_1" })]);
  const db = banco();
  pensamento(db, "msg_pen_1", "", "redacted_thinking");
  const [passo] = agentDetail(db, 1, 1)!.passos;
  expect(passo).toMatchObject({ papel: "pensamento", protegido: true });
  expect(textoDoPasso(passo!)).toBe("pensamento · protegido pelo provedor");
  db.close();
});

test("B-7 Codex com reasoning: sem summary vira passo omitido; com summary, o texto; sem bloco, sem passo", () => {
  const state: Record<string, any> = {};
  const linha = (payload: Record<string, unknown>, type = "response_item") => JSON.stringify({ type, timestamp: TS, payload });
  const parse = (line: string) => codex.parseLine(line, ctx("/home/fake/.codex/s.jsonl", state));
  parse(linha({ session_id: "cx-1", cwd: "/home/fake/p", git: { branch: "main" } }, "session_meta"));
  expect(events(parse(linha({ type: "reasoning", summary: [], encrypted_content: "opaco" })))).toEqual([
    expect.objectContaining({ type: "message", name: "thinking", body: "" }),
  ]);
  expect(events(parse(linha({ type: "reasoning", summary: [{ type: "summary_text", text: "resumo" }], encrypted_content: "opaco" })))).toEqual([
    expect.objectContaining({ name: "thinking", body: "resumo" }),
  ]);
  expect(events(parse(linha({ type: "message", role: "user", content: [] })))).toEqual([]);
});
