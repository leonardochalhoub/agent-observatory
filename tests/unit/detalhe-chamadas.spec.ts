// Chamadas do agente (folha detalhe-chamadas): uma linha por caso da tabela do spec.
import { join } from "node:path";
import { expect, test } from "vitest";
import { tokensDoAgente } from "../../src/server/detail";
import { openDb } from "../../src/server/db";
import { tmp } from "./helpers";

function banco() {
  const db = openDb(join(tmp(), "obs.db"));
  let next = 1;
  let seq = 1000;
  const run = (external: string) => {
    const id = next++;
    db.raw.prepare("INSERT INTO run (id, external_id, source, kind, started_at) VALUES (?,?,'claude-code','main','2026-12-14T12:00:00Z')").run(id, external);
    return id;
  };
  const usage = (runId: number, o: { ts?: string | null; model?: string | null; t?: (number | null)[]; line?: number } = {}) => {
    const id = seq++;
    const [input, output, cws, cwl, read] = o.t ?? [100, 10, 5, 3, 7];
    db.raw.prepare("INSERT INTO usage (id, source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES (?,'claude-code',?,?,?,'anthropic',?,?,?,?,?,?,'u.jsonl',?,'x','{}')")
      .run(id, `m${id}`, runId, o.ts === undefined ? "2026-12-14T12:01:00Z" : o.ts, o.model === undefined ? "claude-sonnet-5-5" : o.model, input, output, cws, cwl, read, o.line ?? 1);
  };
  return { db, run, usage };
}
const soma = (l: (number | null)[]) => l.reduce<number>((s, v) => s + (v ?? 0), 0);

test("cada chamada tem hora, modelo, os quatro tokens, custo e fonte", () => {
  const { db, run, usage } = banco();
  const id = run("uma");
  usage(id, { line: 4 });
  const [c] = tokensDoAgente(db, id, id)!.chamadas;
  expect(c).toMatchObject({ instante: "2026-12-14T12:01:00Z", modelo: "claude-sonnet-5-5", input: 100, output: 10, cacheWrite: 8, cacheRead: 7, fonte: "u.jsonl:4" });
  expect(c!.usd).toBeGreaterThan(0);
});

test("a soma das chamadas é igual ao total, em ordem de hora", () => {
  const { db, run, usage } = banco();
  const id = run("soma");
  usage(id, { ts: "2026-12-14T12:03:00Z", t: [1, 2, 3, 4, 5] });
  usage(id, { ts: "2026-12-14T12:02:00Z", t: [10, 20, null, null, 50] });
  const { tokens, chamadas } = tokensDoAgente(db, id, id)!;
  expect(chamadas.map((c) => c.input)).toEqual([10, 1]);
  for (const k of ["input", "output", "cacheWrite", "cacheRead"] as const) expect(soma(chamadas.map((c) => c[k])), k).toBe(tokens[k]);
  expect(soma(chamadas.map((c) => c.usd))).toBeCloseTo(tokens.usd!, 9);
});

test("usage ausente é null, nunca zero; sem modelo e sem hora também", () => {
  const { db, run, usage } = banco();
  const id = run("vazio");
  usage(id, { ts: null, model: null, t: [null, null, null, null, null] });
  expect(tokensDoAgente(db, id, id)!.chamadas).toEqual([
    { instante: null, modelo: null, input: null, output: null, cacheWrite: null, cacheRead: null, usd: null, esforco: null, fonte: "u.jsonl:1" },
  ]);
});

test("agente sem uso: nenhuma chamada; fora da árvore: undefined", () => {
  const { db, run } = banco();
  const id = run("a");
  const outro = run("b");
  expect(tokensDoAgente(db, id, id)!.chamadas).toEqual([]);
  expect(tokensDoAgente(db, id, outro)).toBeUndefined();
});
