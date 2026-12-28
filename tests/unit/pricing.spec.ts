import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { loadPrices, priceCall } from "../../src/server/pricing";
import { asstRow, config, expected, ingest, nodeOf, REPO, tmp, userRow, writeLines } from "./helpers";

const PRICES = join(REPO, "config", "prices.json");
const AT = new Date("2026-12-12T12:00:00Z");
const tokens = (t: Record<string, number | null>) => ({ input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, reasoning: null, ...t });
const price = (model: string, t: Record<string, number | null>, extra: Record<string, unknown> = {}): any =>
  priceCall(loadPrices(PRICES), { provider: model.startsWith("gpt") ? "openai" : "anthropic", model, at: AT, tokens: tokens(t), ...extra } as any);

describe("preços", () => {
  test("E-PRICE-1 Sonnet 5.5 com cache de 1h dá US$ 0,6587105", () => {
    const r = price("claude-sonnet-5-5", { input: 20, output: 19209, cacheWriteLong: 96169, cacheRead: 819045 });
    expect(r.nanoUsd).toBe(658710500);
    expect(r.reason).toBeNull();
  });

  test("E-PRICE-5 Sonnet 5.6 tem preço: 1000 de cada contagem dá US$ 0,0186", () => {
    const r = price("claude-sonnet-5-6", { input: 1000, output: 1000, cacheWriteShort: 1000, cacheWriteLong: 1000, cacheRead: 1000 });
    expect(r.nanoUsd).toBe(18_600_000);
    expect(r.reason).toBeNull();
  });

  test("E-PRICE-2 faixa do Haiku, fast, geo US e data anterior ao valid_from", () => {
    expect(price("claude-haiku-5-5", { input: 100000, output: 100 }).nanoUsd).toBe(10050000);
    expect(price("claude-haiku-5-5", { input: 100001, output: 100 }).nanoUsd).toBe(50250500);
    // o limite vale para o prompt inteiro: cache read e write também contam
    const haiku = (cacheWriteShort: number, cacheWriteLong: number, cacheRead: number) =>
      price("claude-haiku-5-5", { input: 50000, output: 100, cacheWriteShort, cacheWriteLong, cacheRead }).nanoUsd;
    expect(haiku(30000, 0, 20000)).toBe(9_000_000);
    expect(haiku(30000, 0, 20001)).toBe(45_000_050);
    expect(haiku(30001, 0, 20000)).toBe(45_000_625);
    expect(haiku(0, 30001, 20000)).toBe(56_251_000);
    const fast = price("claude-opus-5-5", { input: 100, output: 100 }, { speed: "fast" });
    expect(fast.nanoUsd).toBeNull();
    expect(fast.reason).toBeTruthy();
    expect(price("claude-sonnet-5-5", { input: 1000, output: 1000 }, { geo: "us" }).nanoUsd).toBe(expected.sessions["bill-api"].nanoUsd);
    // o 1,1× vale para todas as categorias, cache inclusive (18,6 M nano sem geo)
    expect(price("claude-sonnet-5-5", { input: 1000, output: 1000, cacheWriteShort: 1000, cacheWriteLong: 1000, cacheRead: 1000 }, { geo: "us" }).nanoUsd).toBe(20_460_000);
    const old = price("claude-sonnet-5-5", { input: 100 }, { at: new Date("2025-06-01T12:00:00Z") });
    expect(old.nanoUsd).toBeNull();
    expect(old.reason).toBeTruthy();
    for (const k of ["input", "output", "cacheRead", "cacheWriteShort", "cacheWriteLong"])
      expect(price("claude-sonnet-5-5", { input: 1, output: 1, [k]: null }).nanoUsd, k).toBeNull();
  });

  test("E-PRICE-3 modelo fora da tabela é null, e o total fica parcial com 1 sem dado", async () => {
    const r = price("claude-fake-9", { input: 10, output: 20 });
    expect(r.nanoUsd).toBeNull();
    expect(r.reason).toBeTruthy();
    const dir = tmp();
    const cfgPath = config(dir);
    writeLines(join(dir, "claude", "p", "mix.jsonl"), [
      userRow("mix", "2026-12-12T12:00:00.000Z", "x"),
      asstRow("mix", "2026-12-12T12:00:01.000Z", "m1", "claude-sonnet-5-5", 1000, 1000),
      asstRow("mix", "2026-12-12T12:00:02.000Z", "m2", "claude-fake-9", 10, 20),
    ]);
    writeLines(join(dir, "claude", "p", "none.jsonl"), [asstRow("none", "2026-12-12T12:00:03.000Z", "m3", "claude-fake-9", 10, 20)]);
    const { db } = await ingest(cfgPath);
    const mix = nodeOf(db, "mix").own;
    expect([mix.nanoUsd, mix.missing]).toEqual([12000000, 1]);
    const none = nodeOf(db, "none").own;
    expect([none.nanoUsd, none.missing]).toEqual([null, 1]);
    db.close();
  });

  test("E-PRICE-4 toda linha de prices.json tem fonte, conferência e vigência", () => {
    expect(loadPrices(PRICES)).toBeTruthy();
    const file = JSON.parse(readFileSync(PRICES, "utf8"));
    expect(file.rows.length).toBeGreaterThan(0);
    for (const row of [...file.rows, ...file.multipliers]) {
      expect(row.source_url).toMatch(/^https:\/\//);
      expect(row.checked_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    for (const row of file.rows) expect(row.valid_from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test("E-CX-PRICE fronteira de 272 mil, cache write, AT-019 e modelo sem preço", () => {
    const call = (id: string) => {
      const c = expected.codexCalls[id];
      return price("gpt-6.3-astra", { input: c.input, output: c.output, cacheWriteShort: c.cacheWriteShort, cacheRead: c.cacheRead });
    };
    for (const id of ["resp_low", "resp_high", "resp_1", "resp_2", "resp_3"]) expect(call(id).nanoUsd, id).toBe(expected.codexCalls[id].nanoUsd);
    expect(call("resp_1").nanoUsd).toBe(7160000);
    expect(call("resp_1").assumptions).toEqual(expect.arrayContaining(["standard", "cache-30min"]));
    const astra = (cacheWriteShort: number, cacheRead: number) =>
      price("gpt-6.3-astra", { input: 200000, output: 1000, cacheWriteShort, cacheRead }).nanoUsd;
    expect(astra(40000, 32000)).toBe(2_052_800_000);
    expect(astra(40000, 32001)).toBe(4_085_600_800);
    expect(astra(40001, 32000)).toBe(4_085_620_000);
    const none = price("gpt-fake-1", { input: 10, output: 10 });
    expect(none.nanoUsd).toBeNull();
    expect(none.reason).toBeTruthy();
  });

  test.each([
    ["gpt-6.2-sol", 417_200_000, 829_400_200],
    ["gpt-6-luna", 21_220_000, 42_190_020],
  ])("CX-355 tarifa padrão de %s nas duas faixas", (model, short, long) => {
    // 200.000 tokens novos + 72.000 em cache ficam na faixa curta.
    const call = (cacheRead: number) => price(model, { input: 200_000, cacheRead, output: 1_000 },
      { at: new Date("2026-12-26T15:00:00Z") }).nanoUsd;
    expect(call(72_000)).toBe(short);
    expect(call(72_001)).toBe(long);
  });
});
