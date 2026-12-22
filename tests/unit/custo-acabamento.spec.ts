// T-20261214-custo-acabamento: um teste por célula da tabela de casos. Fixtures 100% sintéticas.
import { mkdirSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, test } from "vitest";
import { dolar, signed, usd } from "../../src/components/format";
import { finops } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const SONNET = "claude-sonnet-5-5";
const NOW = new Date("2026-12-14T12:00:00Z");
const DIA = { period: "intervalo" as const, from: "2026-12-12", to: "2026-12-13", now: NOW };
const T = (s: number) => `2026-12-12T12:00:0${s}.000Z`;

describe("formatação em US$ com 2 casas", () => {
  test("positivo", () => {
    expect([usd(31_713_900_000), signed(31.7139)]).toEqual(["≈ US$ 31,71", "+US$ 31,71"]);
  });
  test("negativo", () => {
    expect(signed(-20.3282)).toBe("−US$ 20,33");
  });
  test("menos de 1 centavo: 2 algarismos significativos, sem zeros à direita, no mínimo 2 casas", () => {
    expect([usd(1_200_000), signed(0.001), signed(-0.001)]).toEqual(["≈ US$ 0,0012", "+US$ 0,001", "−US$ 0,001"]);
    expect([0.00001, 0.00022, 0.0012, 0.005, 0.00996, 0.01, 0].map(dolar)).toEqual(["US$ 0,00001", "US$ 0,00022", "US$ 0,0012", "US$ 0,005", "US$ 0,01", "US$ 0,01", "US$ 0,00"]);
  });
  test("zero", () => {
    expect([usd(0), signed(0)]).toEqual(["≈ US$ 0,00", "+US$ 0,00"]);
  });
});

/** Sessão com o transcript sem uso próprio e uma chamada no registro model-calls. */
async function registro(model: string, usage: boolean) {
  const dir = tmp();
  const cfg = config(dir);
  writeLines(join(dir, "claude", "p", "s.jsonl"), [userRow("s", T(1), "pedido sintético")]);
  const base = { sessionId: "s", cwd: "/home/fake/p", isSidechain: true };
  const came = { requestId: "req_1", ...(usage ? { usage: { input_tokens: 10, output_tokens: 2, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } : {}) };
  const path = join(dir, "claude", "p", "s", "subagents", "model-calls", "calls.jsonl.record");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(
    path,
    [
      { ...base, parentUuid: null, type: "attachment", uuid: "s1", timestamp: T(2), attachment: { type: "model_call", source: "recap", sent: { model } } },
      { ...base, parentUuid: "s1", type: "user", uuid: "u1", timestamp: T(2), isMeta: true, message: { role: "user", content: "meta sintética" } },
      { ...base, parentUuid: "u1", type: "attachment", uuid: "c1", timestamp: T(3), attachment: { type: "model_call", source: "recap", came } },
    ].map((r) => JSON.stringify(r) + "\n").join(""),
  );
  const { db } = await ingest(cfg);
  return finops(db, DIA);
}

describe("chamada sem preço", () => {
  test("com tokens: conta como sem preço e a soma é parcial", async () => {
    const r = await registro("claude-fake-9", true);
    expect([r.quality.unpricedCalls, r.quality.callsWithoutTokens, r.total.missing]).toEqual([1, 0, 1]);
  });
  test("registro sem usage: conta à parte e não marca parcial", async () => {
    const r = await registro(SONNET, false);
    expect([r.quality.unpricedCalls, r.quality.callsWithoutTokens, r.total.missing, r.total.calls, r.total.nanoUsd]).toEqual([0, 1, 0, 1, null]);
  });
});

describe("cost-state fora dos dois casos comuns", () => {
  const cost = (id: string, usdValue: number) => ({
    type: "cost-state",
    sessionId: id,
    cwd: "/home/fake/p",
    modelUsage: { [SONNET]: { inputTokens: 100, outputTokens: 10, cacheReadInputTokens: 0, cacheCreationInputTokens: 0, costUSD: usdValue } },
  });
  const antigo = new Date("2026-12-12T13:00:00Z");
  async function banco(id: string, rows: unknown[]) {
    const dir = tmp();
    const path = join(dir, "claude", "p", `${id}.jsonl`);
    writeLines(path, rows);
    utimesSync(path, antigo, antigo);
    return (await ingest(config(dir))).db;
  }

  test("só no cost-state, sem chamada local: entra no recorte do seu dia", async () => {
    const db = await banco("so-cost", [cost("so-cost", 5)]);
    const cs = finops(db, DIA).quality.costState;
    expect([cs.over.runs, cs.over.usd, cs.over.tokens]).toEqual([1, 5, 110]);
    expect(cs.rows.map((r) => [r.id, r.usd, r.models, r.transcript])).toEqual([["so-cost", 5, [SONNET], null]]);
    expect(finops(db, { ...DIA, from: "2026-12-01", to: "2026-12-02" }).quality.costState.rows).toEqual([]);
  });

  test("encerrada com o painel acima: grupo próprio, fora de over e behind", async () => {
    const db = await banco("acima", [{ ...asstRow("acima", T(0), "m1", SONNET, 1000, 1000), cwd: "/home/fake/p" }, cost("acima", 0.001)]);
    const cs = finops(db, DIA).quality.costState;
    expect([cs.over.runs, cs.behind.runs, cs.above.runs]).toEqual([0, 0, 1]);
    expect(cs.above.usd).toBeCloseTo(0.001 - 0.012, 6);
  });
});
