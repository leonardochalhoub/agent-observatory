// F9a abrir-trace: worker, juiz e subagente abrem por id com `parte`; o rótulo do pai nunca é texto de mensagem; os spans do worker somam o "Só este agente".
// Fixtures sintéticas no formato do despacho do Orca, sem texto real. Mensagens esperadas na base (medidas):
//   AT-1 juiz/subagente: "expected [] to deeply equal [ N ]"; AT-2: "expected 'MARCADOR-PEDIDO …' not to contain 'MARCADOR-PEDIDO'"; AT-3 guarda (passa na base).
import { join } from "node:path";
import { expect, test } from "vitest";
import { listRuns, runTree } from "../../src/server/metrics";
import { passos } from "../../src/server/spans";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
const tool = (session: string, s: number, ref: string, output: string) => [
  { ...asstRow(session, at(s), ref, "claude-x", 1, 1), message: { id: ref, model: "claude-x", content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: "x" } }] } },
  { ...userRow(session, at(s + 20), "", s), message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: output }] } },
];
const brief = (id: string) => `You are working inside Orca. You are a dispatched worker.\n... --task-id task_1 --dispatch-id ${id}`;
const ready = (id: string) => `dispatchId=${id} taskId=task_1 runId=run_1 state=ready agent=claude`;

// coord -> sup (nasce em 100) -> w (nasce em 300)
async function scene() {
  const dir = tmp();
  const claude = (name: string, rows: unknown[]) => writeLines(join(dir, "claude", "p", `${name}.jsonl`), rows);
  claude("coord", [userRow("coord", at(0), "MARCADOR-PEDIDO coordene a tarefa"), asstRow("coord", at(5), "c-a", "claude-x", 10, 10), ...tool("coord", 90, "c1", ready("ctx_a1"))]);
  claude("sup", [userRow("sup", at(100), brief("ctx_a1")), asstRow("sup", at(105), "s-a", "claude-x", 20, 20), ...tool("sup", 280, "s1", ready("ctx_b1"))]);
  claude("w", [userRow("w", at(300), brief("ctx_b1")), asstRow("w", at(305), "w-a", "claude-x", 40, 40), ...tool("w", 310, "w1", "feito")]);
  return (await ingest(config(dir))).db;
}

const pagina = (db: any, id: number) => listRuns(db, { page: { limit: 1, q: "", id } });
const idDe = (db: any, ext: string) => listRuns(db).find((r) => r.externalId === ext)!.id;
const muda = (db: any, ext: string, sql: string, ...args: unknown[]) => db.raw.prepare(`UPDATE run SET ${sql} WHERE external_id = ?`).run(...args, ext);

test("AT-1 worker, juiz e subagente abrem por id, cada um com a mãe em `parte`", async () => {
  for (const [alvo, sql] of [["worker", null], ["juiz", "role = 'judge'"], ["subagente", "kind = 'subagent'"]] as const) {
    const db = await scene();
    if (sql) muda(db, "w", sql);
    const [sup, w] = [idDe(db, "sup"), idDe(db, "w")];
    expect(pagina(db, w).runs.map((r) => r.id), alvo).toEqual([w]);
    expect((pagina(db, w).runs[0] as any).parte, alvo).toMatchObject({ id: sup, root: idDe(db, "coord") });
  }
  const db = await scene();
  expect(pagina(db, 999999).runs).toEqual([]);
});

test("AT-2 o rótulo do pai nunca é texto de mensagem: nome do bot, ou o título de reserva da lista", async () => {
  const db = await scene();
  const [sup, w] = [idDe(db, "sup"), idDe(db, "w")];
  // pai despachado, sem nome nem título: a 1ª mensagem é o preâmbulo do Orca
  const doW = (pagina(db, w).runs[0] as any).parte.label as string;
  expect(doW).not.toContain("You are working inside Orca");
  expect(doW).toMatch(/^Claude · /);
  // coordenadora sem nome: a 1ª mensagem tem um marcador
  const doSup = (pagina(db, sup).runs[0] as any).parte.label as string;
  expect(doSup).not.toContain("MARCADOR-PEDIDO");
  expect(doSup).toMatch(/^Claude · /);
  // bot do Orca: o rótulo é o nome do bot
  muda(db, "coord", "kind = 'bot', role = ?", "Bot de Teste");
  expect((pagina(db, sup).runs[0] as any).parte.label).toBe("Bot de Teste");
});

test("AT-3 os spans de modelo do worker somam o 'Só este agente' (tokens)", async () => {
  const db = await scene();
  const w = idDe(db, "w");
  const proprio = runTree(db, w).nodes.find((n) => n.id === w)!.own.tokens.total!;
  const spans = passos(db, w).spans;
  expect(spans.some((s) => s.kind === "ferramenta")).toBe(true);
  expect(spans.filter((s) => s.kind === "modelo").reduce((a, s) => a + (s.tokens ?? 0), 0)).toBe(proprio);
});
