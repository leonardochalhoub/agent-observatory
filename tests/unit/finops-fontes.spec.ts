// gasto-por-factory: as fontes dos preços saem de config/prices.json (endereço e datas), nunca escritas no código.
// Tabelas inventadas em pasta temporária, relógio fixo.
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { fontesDePreco } from "../../src/server/metrics";
import { loadPrices, type PriceTable } from "../../src/server/pricing";

const linha = (provider: string, checked_at: string, source_url: string, model = "modelo-aurora") => ({
  provider, model, tier: "standard", valid_from: "2026-01-01", min_prompt_tokens: 0,
  input: 1, cache_write_short: 1, cache_write_long: 1, cache_read: 1, output: 1, source_url, checked_at,
});
const tabela = (rows: any[]): PriceTable => ({ rows, multipliers: [] });

// FON-1 (R-13, A-6): uma linha por empresa, com o endereço do arquivo e a menor e a maior data conferida
test("FON-1 uma fonte por empresa, com endereço e intervalo de datas vindos da tabela", () => {
  const t = tabela([
    linha("anthropic", "2026-12-12", "https://fornecedor-aurora.example/precos"),
    linha("anthropic", "2026-12-22", "https://fornecedor-aurora.example/precos", "modelo-dois"),
    linha("openai", "2026-12-12", "https://loja-aurora.example/precos"),
  ]);
  expect(fontesDePreco(t)).toEqual([
    { empresa: "anthropic", url: "https://fornecedor-aurora.example/precos", de: "2026-12-12", ate: "2026-12-22" },
    { empresa: "openai", url: "https://loja-aurora.example/precos", de: "2026-12-12", ate: "2026-12-12" },
  ]);
});

// FON-2 (R-13, A-6): trocar o arquivo muda a saída sem mexer no código
test("FON-2 trocar o arquivo de preços muda as fontes sem mudar o código", () => {
  const dir = mkdtempSync(join(process.env.TMPDIR ?? "/tmp", "fontes-"));
  const arquivo = join(dir, "prices.json");
  writeFileSync(arquivo, JSON.stringify(tabela([linha("openai", "2027-01-05", "https://outra-aurora.example/tabela")])));
  expect(fontesDePreco(loadPrices(arquivo))).toEqual([{ empresa: "openai", url: "https://outra-aurora.example/tabela", de: "2027-01-05", ate: "2027-01-05" }]);
});

// FON-3 (R-13): empresa sem linha no arquivo não aparece; arquivo vazio dá lista vazia, nunca endereço inventado
test("FON-3 sem linha, sem fonte; nenhum endereço fixo no código", () => {
  expect(fontesDePreco(tabela([]))).toEqual([]);
  const saida = JSON.stringify(fontesDePreco(tabela([linha("anthropic", "2026-12-12", "https://fornecedor-aurora.example/precos")])));
  expect(saida).not.toContain("openai");
  expect(saida).not.toContain("platform.claude.com");
});
