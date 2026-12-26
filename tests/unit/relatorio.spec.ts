// Folha relatorio-finops (tarefa 346): o que entra no papel com cada escolha de filtro.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const RAIZ = fileURLToPath(new URL("../../", import.meta.url));
const relatorio = async () => {
  const mod = await import("../../src/lib/relatorio").catch(() => null);
  expect(mod, "src/lib/relatorio.ts existe").not.toBeNull();
  return mod!;
};

describe("blocosDoRelatorio", () => {
  const casos = [
    ["sem filtro", "", "", "", { porFactory: true, tempo: "com-lista", semFiltro: true }],
    ["só factory", "aurora", "", "", { porFactory: false, tempo: "sem-lista", semFiltro: false }],
    ["só projeto", "", "loja", "", { porFactory: false, tempo: "fora", semFiltro: false }],
    ["os dois", "aurora", "loja", "", { porFactory: false, tempo: "fora", semFiltro: false }],
    ["só a factory do cartão de operações", "", "", "delta", { porFactory: true, tempo: "fora", semFiltro: true }],
    ["factory da página vence a do cartão", "aurora", "", "delta", { porFactory: false, tempo: "sem-lista", semFiltro: false }],
  ] as const;
  for (const [nome, factory, projeto, factoryDoCartao, esperado] of casos)
    test(`REL-1: ${nome}`, async () => {
      const { blocosDoRelatorio } = await relatorio();
      expect(blocosDoRelatorio({ factory, projeto, factoryDoCartao })).toEqual(esperado);
    });
});

test("REL-2: os três README citam o relatório no idioma de cada um", () => {
  for (const [arquivo, nome] of [["README.md", "FinOps report"], ["README.pt-BR.md", "Relatório de FinOps"], ["README.es.md", "Informe de FinOps"]] as const)
    expect(readFileSync(join(RAIZ, arquivo), "utf8"), arquivo).toContain(nome);
});
