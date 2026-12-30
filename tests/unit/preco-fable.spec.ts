import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { loadPrices, priceCall } from "../../src/server/pricing";
import type { Tokens } from "../../src/server/types";
import { REPO } from "./helpers";

const PRICES = join(REPO, "config", "prices.json");
const DIA = new Date("2026-12-29T12:00:00Z");
const MIL: Tokens = { input: 1000, output: 1000, cacheWriteShort: 1000, cacheWriteLong: 1000, cacheRead: 1000, reasoning: null };

describe("Fable 5.2 na tabela de preços", () => {
  test("E-FABLE-1 tem a linha standard com os preços da página da Anthropic, a fonte e a data da consulta", () => {
    const linha = loadPrices(PRICES).rows.find((r) => r.model === "claude-fable-5-2" && r.tier === "standard");
    expect(linha).toMatchObject({
      provider: "anthropic",
      input: 8,
      cache_write_short: 10,
      cache_write_long: 16,
      cache_read: 0.2,
      output: 40,
      source_url: "https://platform.claude.com/docs/en/about-claude/pricing",
      checked_at: "2026-12-29",
    });
  });

  test("E-FABLE-2 cobra 1.000 de cada contagem em 29/12/2026: US$ 0,0742, sem motivo de falta de preço", () => {
    const r = priceCall(loadPrices(PRICES), { provider: "anthropic", model: "claude-fable-5-2", at: DIA, tokens: MIL });
    expect(r.nanoUsd).toBe(74_200_000);
    expect(r.reason).toBeNull();
  });
});
