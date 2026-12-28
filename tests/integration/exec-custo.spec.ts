// F3 execucoes-custo-api: cada item da lista de Execuções traz o custo da execução com tudo que ela chamou (workers e juízes).
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { listRuns, metricOfRuns } from "../../src/server/metrics";
import { fixtures, ingest } from "../unit/helpers";

let db: any;
beforeAll(async () => {
  db = (await ingest(fixtures().configPath)).db;
}, 60_000);
afterAll(() => db?.close());

/** A execução e todos os alcançados por aresta a partir dela. */
function alcance(id: number): number[] {
  const next = new Map<number, number[]>();
  for (const e of db.raw.prepare("SELECT from_id, to_id FROM edge").all() as any[]) next.set(e.from_id, [...(next.get(e.from_id) ?? []), e.to_id]);
  const reach = new Set<number>([id]);
  for (const from of reach) for (const to of next.get(from) ?? []) reach.add(to);
  return [...reach];
}

describe("lista de Execuções: custo", () => {
  test("C-1: cada item tem nanoUsd igual ao custo da execução somado ao de tudo que ela chamou", () => {
    const lista = listRuns(db) as any[];
    expect(lista.length).toBeGreaterThan(10);
    for (const r of lista) {
      expect("nanoUsd" in r, `run ${r.id} tem o campo`).toBe(true);
      expect(r.nanoUsd, `run ${r.id}`).toBe(metricOfRuns(db, alcance(r.id)).nanoUsd);
    }
  });

  test("C-2: sem dado de custo o valor é null, nunca 0, e há itens com custo e itens sem", () => {
    const lista = listRuns(db) as any[];
    expect(lista.some((r) => typeof r.nanoUsd === "number" && r.nanoUsd > 0)).toBe(true);
    for (const r of lista) expect(r.nanoUsd === null || (typeof r.nanoUsd === "number" && r.nanoUsd >= 0), `run ${r.id}`).toBe(true);
    const semChamada = lista.filter((r) => metricOfRuns(db, alcance(r.id)).calls === 0);
    for (const r of semChamada) expect(r.nanoUsd, `run ${r.id} sem chamada`).toBeNull();
  });

  test("C-3: os outros campos da lista não mudam (rótulo, projeto curto, selos)", () => {
    const [r] = listRuns(db);
    expect(Object.keys(r!)).toEqual(expect.arrayContaining(["label", "repo", "workers", "judges", "over200k", "status", "startedAt"]));
  });
});
