// Folha B, A-1 e R-2, R-3, R-5, R-7: em dia, a página diz a situação, o que é, o caminho, o porquê, e nenhuma palavra técnica fora dos blocos recolhidos.
import { expect, test } from "./app";
import { abreEm } from "./fontes-leitura";

const PASSOS = ["Confere a cada segundo o que mudou", "Lê só as linhas novas", "Só abre para ler: nada é alterado nem apagado", "Substitui senhas e chaves conhecidas por um aviso", "Guarda tudo só neste computador"];
const PALAVRAS_TECNICAS = ["jsonl", "tipo desconhecido", "cursor", "parser"];

test("A-1: em dia, a página tem ✓, a frase, o parágrafo, 4 fontes, 5 passos, 6 abas e o Por que importa", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt");
  await expect(page.getByTestId("fontes-situacao")).toContainText("✓");
  await expect(page.getByTestId("fontes-situacao")).toContainText("Tudo em dia. A última novidade chegou há 4 segundos.");
  await expect(page.getByText("O painel não recebe dados de ninguém")).toBeVisible(); // R-2
  await expect(page.locator('[data-testid^="fonte-"]')).toHaveCount(4);
  await expect(page.getByTestId("fontes-caminho").locator("a")).toHaveCount(6); // R-3: as seis abas
  for (const passo of PASSOS) await expect(page.getByTestId("fontes-caminho")).toContainText(passo);
  await expect(page.getByText("Por que importa")).toBeVisible(); // R-5
  await expect(page.getByText("Se isso acontecer, o aviso aparece nesta página.")).toBeVisible();
  await page.context().close();
});

test("R-7: fora dos blocos recolhidos, nenhuma palavra técnica, nos três idiomas", async ({ browser, start }) => {
  const app = await start();
  for (const idioma of ["pt", "es", "en"] as const) {
    const page = await abreEm(browser, app.url("/ingestao"), idioma);
    const visivel = (await page.evaluate(() => document.body.innerText)).toLowerCase();
    const achadas = PALAVRAS_TECNICAS.filter((p) => visivel.includes(p));
    expect(achadas, idioma).toEqual([]);
    await page.context().close();
  }
});
