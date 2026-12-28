import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { finops as rawFinops } from "../../src/server/metrics";
import { expected, expectMetric, fixtures, ingest, sumMetrics, tmp, TOKEN_KEYS, treeOf } from "../unit/helpers";
import { makeBig } from "../fixtures/make";

const now = new Date(expected.periods.now);
let db: any;
beforeAll(async () => {
  db = (await ingest(fixtures().configPath)).db;
}, 60_000);
afterAll(() => db?.close());

/** finops com toda linha de balde e quebra conferida antes de qualquer filtro: sem chamada não há tokens nem valor (null, nunca 0). */
function finops(database: any, q: any): any {
  const r: any = rawFinops(database, q);
  for (const group of ["buckets", "byModel", "byAgent", "byProject", "byBilling", "byFactory"])
    for (const { key, metric: m } of r[group]) {
      const label = `${q.period} ${q.project ?? "sem filtro"} ${group} ${key}`;
      expect(Number.isInteger(m.calls) && m.calls >= 0, `${label}.calls = ${m.calls}`).toBe(true);
      if (m.calls === 0) expect([m.nanoUsd, m.missing, ...Object.values(m.tokens).filter((v) => v !== null)], label).toEqual([null, 0]);
    }
  return r;
}

// Totais SEM filtro de projeto, somados à mão do expected.json (as duas chamadas sem instante de dirty-main ficam de fora):
// [calls, missing, nanoUsd, input, output, cacheWriteShort, cacheWriteLong, cacheRead, total]
const UNFILTERED: Record<string, number[]> = {
  dia: [43, 8, 6_907_816_000, 552_294, 10_953, 8_510, 15_000, 103_903, 690_660],
  semana: [65, 9, 7_070_860_500, 758_257, 17_115, 8_510, 15_000, 103_903, 902_785],
  mes: [68, 9, 7_074_460_500, 758_557, 17_415, 8_510, 15_000, 103_903, 903_385],
  "6meses": [70, 9, 7_076_860_500, 758_757, 17_615, 8_510, 15_000, 103_903, 903_785],
  intervalo: [5, 0, 6_000_000, 500, 500, 0, 0, 0, 1_000], // 30/11 a 06/12: só F-TIME tem chamada
};

function consistent(r: any, label: string) {
  const total = { calls: r.total.calls, missing: r.total.missing, nanoUsd: r.total.nanoUsd, tokens: Object.fromEntries(TOKEN_KEYS.map((k) => [k, r.total.tokens[k]])) };
  for (const group of ["buckets", "byModel", "byAgent", "byProject", "byBilling", "byFactory"]) {
    const rows = r[group].map((x: any) => x.metric).filter((m: any) => m.calls > 0);
    if (total.calls === 0) expect(rows, `${label}.${group}`).toHaveLength(0);
    else expect(sumMetrics(rows), `${label}.${group}`).toEqual(total);
  }
}

describe("FinOps", () => {
  test("E-FIN-SUM soma dos baldes, total e quebras iguais ao gabarito em cada período e filtro", () => {
    expect(Object.keys(expected.periods.ranges).sort()).toEqual(Object.keys(UNFILTERED).sort());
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
      // F-TREE é toda de 11/12 (sexta): um balde só
      const treeBuckets: Record<string, string[]> = { semana: ["2026-12-11"], mes: ["2026-12-11"], "6meses": ["2026-12-07"] };
      expect(tree.buckets.filter((b: any) => b.metric.calls > 0).map((b: any) => b.key), `f-tree ${key}`).toEqual(treeBuckets[key] ?? []);
      if (key === "dia" || key === "intervalo") expect([tree.total.calls, tree.total.nanoUsd], key).toEqual([0, null]);
      else {
        const card = treeOf(db, "tree-main").total;
        expectMetric(card, expected.subtrees.executionTotals["tree-main"], "cartão");
        expectMetric(tree.total, { calls: card.calls, tokens: card.tokens, nanoUsd: card.nanoUsd, missing: card.missing }, `f-tree ${key}`);
      }
      const all: any = finops(db, { ...q, project: undefined });
      const [calls, missing, nanoUsd, ...counts] = UNFILTERED[key]!;
      expectMetric(all.total, { calls, missing, nanoUsd, tokens: Object.fromEntries(TOKEN_KEYS.map((k, i) => [k, counts[i]])) }, `sem filtro ${key}`);
      consistent(all, `sem filtro ${key}`);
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

  test("E-FIN-SUM byAgent em F-TIME: cada período põe em cada execução só as chamadas dela dentro do intervalo", () => {
    // À mão, de claudeFixtures: toda chamada de F-TIME é Sonnet com 100 de input e 100 de output (US$ 0,0012).
    // Dia de São Paulo vira às 03:00Z: das três chamadas de time-day/week/month/year, duas são da véspera.
    const calls: Record<string, [Record<string, string>, Record<string, number>]> = {
      dia: [{}, { "time-day": 1 }],
      semana: [{}, { "time-day": 3, "time-week": 1, "time-resumed": 2, "time-parent": 2, "agent-time-child": 2 }],
      mes: [{}, { "time-day": 3, "time-week": 3, "time-month": 1, "time-resumed": 2, "time-parent": 2, "agent-time-child": 2 }],
      "6meses": [{}, { "time-day": 3, "time-week": 3, "time-month": 3, "time-resumed": 2, "time-parent": 2, "agent-time-child": 2 }],
      intervalo: [{ from: "2026-11-30", to: "2026-12-06" }, { "time-week": 2, "time-month": 3 }],
    };
    for (const [period, [custom, want]] of Object.entries(calls)) {
      const r: any = finops(db, { period: period as any, ...custom, project: "f-time", now });
      const rows = r.byAgent; // sem filtrar: execução sem chamada no período não aparece
      expect(rows.map((x: any) => x.key).sort(), period).toEqual(Object.keys(want).sort());
      for (const [id, n] of Object.entries(want))
        expectMetric(rows.find((x: any) => x.key === id).metric, {
          calls: n, missing: 0, nanoUsd: n * 1_200_000,
          tokens: { input: n * 100, output: n * 100, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: n * 200 },
        }, `${period} ${id}`);
    }
  });

  test("E-FIN-SUM byAgent: chave = externalId da execução e parcela = só as chamadas dela", () => {
    // F-BILL são dois projetos (bill-api está em f-bill-api): sem filtro, no único dia em que só ele existe
    for (const [project, q] of [["f-tree", { period: "semana" }], ["f-codex", { period: "semana" }], ["f-bill", { period: "intervalo", from: "2026-12-09", to: "2026-12-09" }]] as const) {
      const bill = project === "f-bill";
      const r: any = finops(db, { ...q, project: bill ? undefined : project, now });
      if (project === "f-tree") expect(r.quality.undatedCalls).toBe(0);
      const want = Object.entries<any>(expected.sessions).filter(([, s]) => s.project === project || (bill && s.project === "f-bill-api"));
      if (bill) expect(want.map(([id]) => id)).toContain("bill-api");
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

  test("E-FIN-PERF 100 mil chamadas: consulta de 6 meses em menos de 2 s de processador", async () => {
    const big = makeBig(join(tmp(), "big"));
    const large = await ingest(big.configPath);
    // tempo de processador, não de relógio: com a máquina cheia a espera na fila não é custo da consulta
    const antes = process.cpuUsage();
    const half: any = finops(large.db, { period: "6meses", now });
    const { user, system } = process.cpuUsage(antes);
    expect((user + system) / 1000, "ms de CPU da consulta de 6 meses").toBeLessThan(2_000);
    // ts(i) = 13/05 12:00Z + floor(213 dias * i / 100000); antes de 01/07 03:00Z (48,625 dias) ficam i <= 22828
    expect(half.total.calls).toBe(100_000 - 22_829);
    expect(half.buckets.reduce((a: number, b: any) => a + b.metric.calls, 0)).toBe(100_000 - 22_829);
    const all: any = finops(large.db, { period: "intervalo", from: "2026-05-01", to: "2026-12-31", now });
    const { calls, nanoUsd, ...tokens } = big.totals;
    expectMetric(all.total, { calls, nanoUsd, tokens, missing: 0 }, "F-BIG");
    large.db.close();
  }, 600_000);
});
