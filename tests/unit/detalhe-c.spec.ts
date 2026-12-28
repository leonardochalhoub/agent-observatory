// Detalhe do agente (folha detalhe-c): decisões com a fonte e tokens próprios por chamada, pelo servidor.
// Tabela de casos: agente sem dado, juiz, mensagem acima de 32 KiB, segredo no texto, agente em andamento, execução de 1 agente.
import { join } from "node:path";
import { expect, test } from "vitest";
import { decisoesDoAgente, tokensDoAgente } from "../../src/server/detail";
import { openDb } from "../../src/server/db";
import { tmp } from "./helpers";

const secret = "sk-ant-sintetico0000000000";
const LIMITE = 32768; // mesmo corte de 32 KiB das mensagens

function banco() {
  const db = openDb(join(tmp(), "obs.db"));
  let next = 1;
  let seq = 1000;
  const run = (external: string, opts: { ended?: string | null; role?: string | null } = {}) => {
    const id = next++;
    db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, started_at, ended_at) VALUES (?,?,'claude-code','main',?,'2026-12-14T12:00:00Z',?)")
      .run(id, external, opts.role ?? null, opts.ended === undefined ? "2026-12-14T12:05:00Z" : opts.ended);
    return id;
  };
  const decision = (runId: number, who: string, what: string, why: string | null, evidence: string) => {
    const id = seq++;
    db.raw.prepare("INSERT INTO decision (id, run_id, who, what, why, evidence_ref, ts, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,?,'2026-12-14T12:02:00Z','x',1,'x',?)")
      .run(id, runId, who, what, why, evidence, `d${id}`);
  };
  const usage = (runId: number, model: string, input: number, output: number, cacheWrite: number, cacheRead: number) => {
    const id = seq++;
    db.raw.prepare("INSERT INTO usage (id, source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES (?,'claude-code',?,?,'2026-12-14T12:03:00Z','anthropic',?,?,?,?,0,?,'x',1,'x','{}')")
      .run(id, `m${id}`, runId, model, input, output, cacheWrite, cacheRead);
  };
  const edge = (from: number, to: number, kind: string) =>
    db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,'x',0,'x')").run(from, to, kind);
  return { db, run, decision, usage, edge };
}

test("agente sem dado: nenhuma decisão, tokens ausentes e nenhuma chamada", () => {
  const { db, run } = banco();
  const id = run("vazio");
  expect(decisoesDoAgente(db, id, id)).toEqual({ decisoes: [] });
  expect(tokensDoAgente(db, id, id)).toEqual({
    tokens: { input: null, output: null, cacheWrite: null, cacheRead: null, total: null, usd: null, missing: 0 },
    chamadas: [],
  });
});

test("juiz: decisões e tokens são só os do próprio juiz", () => {
  const { db, run, decision, usage, edge } = banco();
  const main = run("principal");
  const judge = run("juiz", { role: "judge" });
  edge(main, judge, "evaluation");
  decision(main, "Teo", "delegou a tarefa", "pedido do dono", "fonte-principal.jsonl:1");
  decision(judge, "Bruno", "aprovou", null, "fonte-juiz.jsonl:7");
  usage(main, "claude-sonnet-5-5", 100, 10, 0, 0);
  usage(judge, "gpt-6.3-astra", 5, 1, 0, 0);
  expect(decisoesDoAgente(db, main, judge)!.decisoes.filter((d) => d.tipo === "registrada").map((d) => d.texto)).toEqual(["Bruno: aprovou"]);
  const tokens = tokensDoAgente(db, main, judge)!;
  expect(tokens.chamadas.map((c) => c.modelo)).toEqual(["gpt-6.3-astra"]);
  expect(tokens.tokens.input).toBe(5);
});

test("mensagem acima de 32 KiB: decisão chega com o corte e marcada como cortada", () => {
  const { db, run, decision } = banco();
  const id = run("longo");
  decision(id, "Teo", "x".repeat(LIMITE + 5000), null, "fonte.jsonl:2");
  const [d] = decisoesDoAgente(db, id, id)!.decisoes;
  expect(d!.texto.startsWith("Teo: xxx")).toBe(true);
  expect(d!.cortada).toBe(true);
  expect(Buffer.byteLength(d!.texto, "utf8")).toBeLessThanOrEqual(LIMITE);
});

test("segredo no texto: decisão sai redigida, sem o segredo no JSON", () => {
  const { db, run, decision } = banco();
  const id = run("segredo");
  decision(id, "Teo", `usou a chave ${secret}`, `motivo ${secret}`, "fonte.jsonl:3");
  const detail = decisoesDoAgente(db, id, id)!;
  expect(detail.decisoes[0]!.texto).toContain("usou a chave [REDIGIDO:anthropic]");
  expect(JSON.stringify(detail)).not.toContain(secret);
});

test("agente em andamento: os tokens já gravados aparecem, só a linha do modelo", () => {
  const { db, run, usage } = banco();
  const id = run("andamento", { ended: null });
  usage(id, "claude-sonnet-5-5", 40, 4, 0, 0);
  expect(decisoesDoAgente(db, id, id)!.decisoes.map((d) => d.tipo)).toEqual(["modelo"]);
  expect(tokensDoAgente(db, id, id)!.tokens.input).toBe(40);
});

test("execução de 1 agente: decisão com a fonte e uma chamada com o modelo e os tokens", () => {
  const { db, run, decision, usage } = banco();
  const id = run("solo");
  decision(id, "Teo", "escolheu o Read", "arquivo pedido", "decisions.jsonl:12");
  usage(id, "claude-sonnet-5-5", 100, 1000, 7000, 65000);
  expect(decisoesDoAgente(db, id, id)!.decisoes.filter((d) => d.tipo === "registrada")).toMatchObject([
    { texto: "Teo: escolheu o Read · porquê: arquivo pedido", fonte: "decisions.jsonl:12", cortada: false },
  ]);
  const tokens = tokensDoAgente(db, id, id)!;
  expect(tokens.chamadas).toMatchObject([{ modelo: "claude-sonnet-5-5" }]);
  expect(tokens.tokens).toMatchObject({ input: 100, output: 1000, cacheWrite: 7000, cacheRead: 65000, total: 73100 });
});

test("fora da árvore da raiz ou inexistente: undefined", () => {
  const { db, run, decision } = banco();
  const root = run("raiz");
  const outro = run("outro");
  decision(outro, "Teo", "de outro run", null, "x.jsonl:1");
  expect(decisoesDoAgente(db, root, outro)).toBeUndefined();
  expect(tokensDoAgente(db, root, outro)).toBeUndefined();
  expect(decisoesDoAgente(db, root, 999)).toBeUndefined();
});
