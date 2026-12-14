// Aba Tabela no navegador: a coluna Nome traz o mesmo título que o nó do grafo mostra (title do nó == title da célula).
import { expect, openRun, test } from "./app";

test("TN-1 coluna Nome vem logo depois de Papel e cada linha tem o título do nó correspondente", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "sup-main");

  // títulos dos nós do grafo, por id externo
  const nodes = page.getByTestId("node");
  const porId = new Map<string, string>();
  for (let i = 0; i < (await nodes.count()); i++) {
    const n = nodes.nth(i);
    porId.set((await n.getAttribute("data-external-id")) ?? "", (await n.getAttribute("title")) ?? "");
  }

  await page.getByTestId("tab-tabela").click();
  await expect(page.locator("table thead th").nth(1)).toHaveText("Nome");
  const linhas = page.locator("table tbody tr");
  await expect(linhas).toHaveCount(3);

  const titulos = await page.locator('table tbody td[data-coluna="nome"]').evaluateAll((tds) => tds.map((td) => td.getAttribute("title") ?? td.textContent ?? ""));
  expect([...titulos].sort()).toEqual([...porId.values()].sort());
});
