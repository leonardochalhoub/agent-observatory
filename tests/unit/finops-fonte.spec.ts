// F68 finops-tres-cartoes (R-13): endereço e data da fonte dos preços saem de config/prices.json, nunca do código da tela.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const raiz = process.cwd();
const ler = (f: string) => readFileSync(resolve(raiz, f), "utf8");
const TELAS = ["src/components/Finops.tsx", "src/components/UltimasOperacoes.tsx", "src/lib/operacoes.ts"];

describe("FF: a fonte dos preços vem do arquivo", () => {
  it("FF-1: as telas e o filtro não escrevem endereço de tabela de preço", () => {
    for (const f of TELAS) {
      const s = ler(f);
      expect(s, f).not.toMatch(/https?:\/\//);
      expect(s, f).not.toMatch(/platform\.claude\.com|developers\.openai\.com|anthropic\.com\/|openai\.com\//);
    }
  });

  it("FF-2: cada linha de preço tem endereço https e a data conferida, e as duas empresas estão lá", () => {
    const arq = JSON.parse(ler("config/prices.json"));
    for (const r of arq.rows) {
      expect(r.source_url, `${r.provider} ${r.model}`).toMatch(/^https:\/\//);
      expect(r.checked_at, `${r.provider} ${r.model}`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(new Set(arq.rows.map((r: any) => r.provider))).toEqual(new Set(["anthropic", "openai"]));
  });
});
