import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { finops } from "../../src/server/metrics";
import { expected, expectMetric, fixtures, ingest, sumMetrics, tmp, TOKEN_KEYS, treeOf } from "../unit/helpers";
import { makeBig } from "../fixtures/make";

const now = new Date(expected.periods.now);
let db: any;
beforeAll(async () => {
  db = (await ingest(fixtures().configPath)).db;
}, 60_000);
afterAll(() => db?.close());

function consistent(r: any, label: string) {
  const total = { calls: r.total.calls, missing: r.total.missing, nanoUsd: r.total.nanoUsd, tokens: Object.fromEntries(TOKEN_KEYS.map((k) => [k, r.total.tokens[k]])) };
  for (const group of ["buckets", "byModel", "byAgent", "byProject", "byBilling"]) {
    const rows = r[group].map((x: any) => x.metric).filter((m: any) => m.calls > 0);
    if (total.calls === 0) expect(rows, `${label}.${group}`).toHaveLength(0);
    else expect(sumMetrics(rows), `${label}.${group}`).toEqual(total);
  }
}

describe("FinOps", () => {
  test("E-FIN-SUM soma dos baldes, total e quebras iguais ao gabarito em cada período e filtro", () => {
    for (const [key, want] of Object.entries<any>(expected.periods.ranges)) {
      const q: any = { period: key, now, project: expected.periods.project, ...want.custom };
      const r: any = finops(db, q);
      expect(new Date(r.range.from).toISOString(), key).toBe(want.from);
      expect(new Date(r.range.to).toISOString(), key).toBe(want.to);
      expectMetric(r.total, want, key);
      const buckets = Object.fromEntries(r.buckets.filter((b: any) => b.metric.calls > 0).map((b: any) => [b.key, b.metric]));
      expect(Object.keys(buckets).sort(), key).toEqual(Object.keys(want.buckets).sort());
      for (const [k, b] of Object.entries<any>(want.buckets)) expectMetric(buckets[k], b, `${key} ${k}`);
      consistent(r, key);
      expect(Date.parse(r.dataSince)).not.toBeNaN();

      // F-TREE: só existe em 11/12
      const tree: any = finops(db, { ...q, project: "f-tree" });
      consistent(tree, `f-tree ${key}`);
      if (key === "dia" || key === "intervalo") expect([tree.total.calls, tree.total.nanoUsd], key).toEqual([0, null]);
      else {
        const card = treeOf(db, "tree-main").total;
        expectMetric(card, expected.subtrees.executionTotals["tree-main"], "cartão");
        expectMetric(tree.total, { calls: card.calls, tokens: card.tokens, nanoUsd: card.nanoUsd, missing: card.missing }, `f-tree ${key}`);
      }
      consistent(finops(db, { ...q, project: undefined }), `sem filtro ${key}`);
    }
  }, 60_000);

  test("E-FIN-SUM total sem filtro e de f-codex iguais ao expected.json", () => {
    // sem instante não há período: as duas chamadas de dirty-main (timestamp ausente e "ontem", 12+12 tokens, sem preço) ficam de fora
    const t = expected.totals;
    const all: any = finops(db, { period: "intervalo", from: "2025-12-31", to: "2026-12-31", now });
    expectMetric(all.total, {
      calls: t.calls - 2, missing: t.missing - 2, nanoUsd: t.nanoUsd,
      tokens: { ...t.tokens, input: t.tokens.input - 12, output: t.tokens.output - 12, total: t.tokens.total - 24 },
    }, "sem filtro");
    consistent(all, "sem filtro");
    expect(all.quality.undatedCalls).toBe(2);
    const codex = sumMetrics(Object.values<any>(expected.sessions).filter((s) => s.project === "f-codex"));
    for (const period of ["dia", "semana", "mes", "6meses"] as const) {
      const r: any = finops(db, { period, now, project: "f-codex" });
      expectMetric(r.total, codex, `f-codex ${period}`);
      consistent(r, `f-codex ${period}`);
    }
  });

  test("E-FIN-SUM byAgent: chave = externalId da execução e parcela = só as chamadas dela", () => {
    for (const [project, q] of [["f-tree", { period: "semana" }], ["f-bill", { period: "intervalo", from: "2026-12-09", to: "2026-12-09" }]] as const) {
      const r: any = finops(db, { ...q, project, now });
      if (project === "f-tree") expect(r.quality.undatedCalls).toBe(0);
      const want = Object.entries<any>(expected.sessions).filter(([, s]) => s.project === project);
      expect(r.byAgent.map((x: any) => x.key).sort(), project).toEqual(want.map(([id]) => id).sort());
      for (const [id, { startedAt: _s, endedAt: _e, ...s }] of want) expectMetric(r.byAgent.find((x: any) => x.key === id).metric, s, `${project} ${id}`);
    }
  });

  test("E-FIN-SUM as quebras usam o modelo e o projeto certos", () => {
    const r: any = finops(db, { period: "intervalo", from: "2026-12-09", to: "2026-12-09", now });
    const rows = (group: string) => Object.fromEntries(r[group].filter((x: any) => x.metric.calls > 0).map((x: any) => [x.key, x.metric.nanoUsd]));
    const s = expected.sessions;
    expect(rows("byProject")).toEqual({ "f-bill": s["bill-login"].nanoUsd + s["bill-unrecorded"].nanoUsd, "f-bill-api": s["bill-api"].nanoUsd });
    expect(rows("byModel")).toEqual({ "claude-sonnet-5-5": s["bill-login"].nanoUsd + s["bill-api"].nanoUsd, "claude-opus-5-5": s["bill-unrecorded"].nanoUsd });
  });

  test("E-FIN-PERF 100 mil chamadas: consulta de 6 meses em menos de 2 s", async () => {
    const big = makeBig(join(tmp(), "big"));
    const large = await ingest(big.configPath);
    const started = performance.now();
    const half: any = finops(large.db, { period: "6meses", now });
    const elapsed = performance.now() - started;
    expect(elapsed).toBeLessThan(2_000);
    // ts(i) = 13/05 12:00Z + floor(213 dias * i / 100000); antes de 01/07 03:00Z (48,625 dias) ficam i <= 22828
    expect(half.total.calls).toBe(100_000 - 22_829);
    expect(half.buckets.reduce((a: number, b: any) => a + b.metric.calls, 0)).toBe(100_000 - 22_829);
    const all: any = finops(large.db, { period: "intervalo", from: "2026-05-01", to: "2026-12-31", now });
    const { calls, nanoUsd, ...tokens } = big.totals;
    expectMetric(all.total, { calls, nanoUsd, tokens, missing: 0 }, "F-BIG");
    large.db.close();
  }, 600_000);
});
