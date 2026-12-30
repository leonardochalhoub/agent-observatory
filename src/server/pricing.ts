import { readFileSync } from "node:fs";
import type { Provider, Tokens } from "./types";

export interface PriceRow {
  provider: Provider;
  model: string;
  tier: "standard" | "fast";
  valid_from: string;
  min_prompt_tokens: number;
  input: number | null;
  cache_write_short: number | null;
  cache_write_long: number | null;
  cache_read: number | null;
  output: number | null;
  source_url: string;
  checked_at: string;
}
export interface PriceTable {
  rows: PriceRow[];
  multipliers: { provider: Provider; key: string; value: number; source_url: string; checked_at: string }[];
}

const CATEGORIES = [
  ["input", "input"],
  ["output", "output"],
  ["cacheWriteShort", "cache_write_short"],
  ["cacheWriteLong", "cache_write_long"],
  ["cacheRead", "cache_read"],
] as const;

/** Lê e valida a tabela de preços; inválida, lança. */
export function loadPrices(path: string): PriceTable {
  const t = JSON.parse(readFileSync(path, "utf8")) as PriceTable;
  /** Diz se o preço é nulo ou um número finito não negativo. */
  const price = (v: unknown) => v === null || (typeof v === "number" && Number.isFinite(v) && v >= 0);
  const ok =
    Array.isArray(t?.rows) &&
    Array.isArray(t.multipliers) &&
    t.rows.every(
      (r) =>
        (r.tier === "standard" || r.tier === "fast") &&
        /^\d{4}-\d{2}-\d{2}$/.test(r.valid_from) &&
        Number.isInteger(r.min_prompt_tokens) &&
        CATEGORIES.every(([, column]) => price(r[column])),
    ) &&
    t.multipliers.every((m) => Number.isFinite(m.value) && m.value > 0);
  if (!ok) throw new Error(`tabela de preços inválida: ${path}`);
  return t;
}

/** nanoUsd inteiro (US$ 1 = 1e9). Sem preço ou sem contagem: null com o motivo, nunca 0. */
export function priceCall(
  t: PriceTable,
  c: { provider: Provider; model: string; at: Date; tokens: Tokens; speed?: string | null; geo?: string | null },
): { nanoUsd: number | null; assumptions: string[]; reason: string | null } {
  // o Codex não registra faixa de serviço nem duração do cache
  const assumptions = c.provider === "openai" ? ["standard", "cache-30min"] : [];
  /** Resultado sem preço (`null`), com o motivo. */
  const none = (reason: string) => ({ nanoUsd: null, assumptions, reason });

  if (c.speed && c.speed !== "standard" && c.speed !== "fast") return none(`sem preço para a velocidade ${c.speed}`);
  const tier = c.speed === "fast" ? "fast" : "standard";
  if (Number.isNaN(c.at.getTime())) return none("chamada sem data");
  if (CATEGORIES.some(([key]) => !Number.isInteger(c.tokens[key]) || c.tokens[key]! < 0)) return none("contagem de tokens ausente ou inválida");
  const { input, cacheWriteShort, cacheWriteLong, cacheRead } = c.tokens as Record<keyof Tokens, number>;

  const day = c.at.toISOString().slice(0, 10); // vigência em data UTC, como o oráculo
  const current = t.rows.filter((r) => r.provider === c.provider && r.model === c.model && r.tier === tier && r.valid_from <= day);
  const validFrom = current.map((r) => r.valid_from).sort().at(-1);
  const prompt = input + cacheWriteShort + cacheWriteLong + cacheRead;
  const row = current
    .filter((r) => r.valid_from === validFrom && r.min_prompt_tokens <= prompt)
    .sort((a, b) => b.min_prompt_tokens - a.min_prompt_tokens)[0];
  if (!row) return none(`sem preço para ${c.model} (${tier}) em ${day}`);
  if (tier === "fast" && [row.cache_write_short, row.cache_write_long, row.cache_read].includes(null))
    return none(`sem preço de cache em fast para ${c.model}`);

  let multiplier = 1;
  if (c.geo?.toLowerCase() === "us") {
    const m = t.multipliers.find((x) => x.provider === c.provider && x.key === "geo_us");
    if (!m) return none("sem multiplicador para geo us");
    multiplier = m.value;
    assumptions.push("geo-us");
  }

  let nano = 0;
  for (const [key, column] of CATEGORIES) {
    const tokens = c.tokens[key]!;
    if (!tokens) continue;
    const usdPerMillion = row[column];
    if (usdPerMillion === null) return none(`sem preço de ${column} para ${c.model}`);
    nano += tokens * usdPerMillion * 1000;
  }
  return { nanoUsd: Math.round(nano * multiplier), assumptions, reason: null };
}
