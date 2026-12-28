// F3 execucoes-custo-passada: o custo da lista sai numa passada só: a tabela de preços é lida no máximo uma vez por chamada de listRuns.
import { afterAll, beforeAll, expect, test, vi } from "vitest";

const contador = vi.hoisted(() => ({ n: 0 }));
vi.mock("../../src/server/pricing", async (original) => {
  const real = await original<typeof import("../../src/server/pricing")>();
  return { ...real, loadPrices: (path: string) => (contador.n++, real.loadPrices(path)) };
});

import { listRuns, metricOfRuns } from "../../src/server/metrics";
import { fixtures, ingest } from "../unit/helpers";

let db: any;
beforeAll(async () => {
  db = (await ingest(fixtures().configPath)).db;
}, 60_000);
afterAll(() => db?.close());

test("P-1: listRuns lê a tabela de preços no máximo uma vez, com muitas execuções", () => {
  contador.n = 0;
  const lista = listRuns(db);
  expect(lista.length).toBeGreaterThan(10);
  expect(contador.n, "leituras da tabela de preços").toBeLessThanOrEqual(1);
});

test("P-2: o custo de cada item continua igual ao da execução com tudo que ela chamou", () => {
  const next = new Map<number, number[]>();
  for (const e of db.raw.prepare("SELECT from_id, to_id FROM edge").all() as any[]) next.set(e.from_id, [...(next.get(e.from_id) ?? []), e.to_id]);
  for (const r of listRuns(db) as any[]) {
    const reach = new Set<number>([r.id]);
    for (const from of reach) for (const to of next.get(from) ?? []) reach.add(to);
    expect(r.nanoUsd, `run ${r.id}`).toBe(metricOfRuns(db, [...reach]).nanoUsd);
  }
});
