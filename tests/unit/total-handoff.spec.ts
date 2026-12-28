// T5 total-handoff: o "Total das chamadas" dos Passos soma todas as linhas que a lista mostra, também as de handoff.
// Tabela de casos: H1 sem handoff; H2 com handoff (marcadas, subtotal próprio); H3 handoff encadeado;
// H4 alcançado por spawn e por handoff (não é handoff, conta uma vez); H5 chamadas de handoff sem token;
// H6 total = soma das linhas visíveis em todos os casos; H7 a fonte (runs) é o mesmo conjunto que o total soma.
import { join } from "node:path";
import { expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { passos } from "../../src/server/spans";
import { tmp } from "./helpers";

type Chamada = [input: number | null, output: number | null];

function banco(runs: Record<number, Chamada[]>, edges: [number, number, "spawn" | "handoff"][]) {
  const db = openDb(join(tmp(), "obs.db"));
  let seq = 1;
  for (const [id, chamadas] of Object.entries(runs)) {
    db.raw.prepare("INSERT INTO run (id, external_id, source, kind, started_at, ended_at, src_path, src_line) VALUES (?,?,'claude-code','main','2026-12-14T12:00:00Z','2026-12-14T12:30:00Z','r.jsonl',1)").run(Number(id), `r${id}`);
    chamadas.forEach(([input, output], i) =>
      db.raw
        .prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code',?,?,?,'anthropic','claude-sonnet-5-5',?,?,'u.jsonl',?,'x','{}')")
        .run(`m${seq++}`, Number(id), `2026-12-14T12:${String(10 + i).padStart(2, "0")}:00Z`, input, output, i + 1));
  }
  for (const [from, to, kind] of edges)
    db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,'ev',0,'x')").run(from, to, kind);
  return db;
}

const modelo = (r: ReturnType<typeof passos>) => r!.spans.filter((s) => s.kind === "modelo");
const soma = (xs: { tokens?: number | null }[]) => (xs.every((x) => x.tokens == null) ? null : xs.reduce((a, x) => a + (x.tokens ?? 0), 0));
const marcados = (r: ReturnType<typeof passos>) => r!.spans.filter((s) => (s as any).handoff === true);

test("H1 sem handoff: nada marcado, sem subtotal, total = soma das linhas", () => {
  const r = passos(banco({ 1: [[10, 5], [20, 5]], 2: [[3, 1]] }, [[1, 2, "spawn"]]), 1)!;
  expect(r.total.tokens.total).toBe(44);
  expect(soma(modelo(r))).toBe(44);
  expect(marcados(r)).toEqual([]);
  expect(r.handoff).toBeNull();
  expect([...r.runs].sort()).toEqual([1, 2]);
});

test("H2 com handoff: as linhas da execução recebida são marcadas, o total as soma e o subtotal é só delas", () => {
  const r = passos(banco({ 1: [[10, 5]], 2: [[20, 20], [5, 5]] }, [[1, 2, "handoff"]]), 1)!;
  expect(r.total.tokens.total).toBe(15 + 40 + 10);
  expect(soma(modelo(r))).toBe(65);
  expect(r.handoff!.total.tokens.total).toBe(50);
  expect(soma(marcados(r).filter((s) => s.kind === "modelo"))).toBe(50);
  expect(marcados(r).filter((s) => s.kind === "agente")).toHaveLength(1);
  expect(modelo(r).filter((s) => (s as any).handoff)).toHaveLength(2);
  expect(r.handoff!.runs).toEqual([2]);
  expect([...r.runs].sort()).toEqual([1, 2]);
});

test("H3 handoff encadeado: as duas execuções recebidas são marcadas", () => {
  const r = passos(banco({ 1: [[1, 1]], 2: [[2, 2]], 3: [[4, 4]] }, [[1, 2, "handoff"], [2, 3, "handoff"]]), 1)!;
  expect(r.total.tokens.total).toBe(2 + 4 + 8);
  expect(r.handoff!.runs.sort()).toEqual([2, 3]);
  expect(r.handoff!.total.tokens.total).toBe(12);
});

test("H4 alcançada por spawn e por handoff: não é handoff e conta uma vez", () => {
  const r = passos(banco({ 1: [[1, 1]], 2: [[5, 5]] }, [[1, 2, "spawn"], [1, 2, "handoff"]]), 1)!;
  expect(r.total.tokens.total).toBe(12);
  expect(r.handoff).toBeNull();
  expect(marcados(r)).toEqual([]);
});

test("H5 chamada de handoff sem tokens: não soma e não vira zero; subtotal sem dado é null", () => {
  const r = passos(banco({ 1: [[1, 1]], 2: [[null, null]] }, [[1, 2, "handoff"]]), 1)!;
  expect(r.total.tokens.total).toBe(2);
  expect(r.handoff!.total.tokens.total).toBeNull();
  expect(soma(modelo(r))).toBe(2);
});

test("H6 em todos os casos: total = soma das linhas visíveis, e nunca o contrário do subtotal", () => {
  const casos: [Record<number, Chamada[]>, [number, number, "spawn" | "handoff"][]][] = [
    [{ 1: [[1, 2]] }, []],
    [{ 1: [[1, 2], [3, 4]], 2: [[5, 6]] }, [[1, 2, "handoff"]]],
    [{ 1: [[1, 2]], 2: [[null, 7]], 3: [[8, 9]] }, [[1, 2, "spawn"], [2, 3, "handoff"]]],
  ];
  for (const [runs, edges] of casos) {
    const r = passos(banco(runs, edges), 1)!;
    expect(r.total.tokens.total).toBe(soma(modelo(r)));
    if (r.handoff) expect(r.handoff.total.tokens.total).toBe(soma(modelo(r).filter((s) => (s as any).handoff)));
  }
});

test("H7 a fonte do total: runs são exatamente as execuções cujas linhas aparecem", () => {
  const r = passos(banco({ 1: [[1, 1]], 2: [[2, 2]] }, [[1, 2, "handoff"]]), 1)!;
  const visiveis = r.spans.filter((s) => s.kind === "agente").map((s) => s.run!).sort();
  expect([...r.runs].sort()).toEqual(visiveis);
});
