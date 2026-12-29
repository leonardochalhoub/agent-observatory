// o texto novo do fluxo ao vivo em três idiomas, numa só tabela. Dados inventados.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const PASTA = join(process.cwd(), "src/i18n");
const tabela = (arquivo: string): Record<string, string[]> => JSON.parse(readFileSync(join(PASTA, arquivo), "utf8"));

/** Texto novo: "Português": ["Espanhol", "Inglês"]. */
const NOVOS: Record<string, string[]> = {
  "sem lição nova": ["sin lección nueva", "no new lesson"],
};

describe("textos do fluxo ao vivo", () => {
  test("Com o SUPERVISOR saiu de todos os arquivos de src/i18n", () => {
    for (const f of readdirSync(PASTA).filter((f) => f.endsWith(".json"))) {
      expect(Object.keys(tabela(f)), f).not.toContain("Com o SUPERVISOR");
    }
  });

  test("B-1 'sem lição nova' tem a tradução em espanhol e em inglês, em fluxo.json", () => {
    const fluxo = tabela("fluxo.json");
    for (const [pt, traducoes] of Object.entries(NOVOS)) expect(fluxo[pt], pt).toEqual(traducoes);
  });

  test("B-2 cada chave nova aparece em um só arquivo de src/i18n", () => {
    for (const pt of Object.keys(NOVOS)) {
      const onde = readdirSync(PASTA)
        .filter((f) => f.endsWith(".json") && pt in tabela(f))
        .sort();
      expect(onde, pt).toEqual(["fluxo.json"]);
    }
  });
});
