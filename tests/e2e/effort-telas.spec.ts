// T5 effort-telas no navegador. A execução solo-main tem effort low (1ª chamada), high (2ª) e nenhum nas outras.
// Casos: E1 o cartão mostra o último (high); E2 Tabela tem a coluna Esforço; E3 cada chamada do detalhe mostra o seu;
// E4 a decisão "modelo e esforço" cita o esforço; E5 sem dado, "não registrado" (tree-main não tem effort).
import { expect, node, openDetailTab, openRun, test } from "./app";

test("E1 o cartão do nó mostra o último effort registrado", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  await expect(page.getByTestId("agent-card")).toContainText("esforço: high");
});

test("E2 a Tabela tem a coluna Esforço depois de Temperatura", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "solo-main");
  await page.getByTestId("tab-tabela").click();
  await expect(page.locator("table thead th").first()).toBeVisible();
  const nomes = (await page.locator("table thead th").allTextContents()).map((n) => n.trim());
  expect(nomes.indexOf("Esforço")).toBeGreaterThan(-1);
  expect(nomes.indexOf("Esforço")).toBe(nomes.indexOf("Temperatura") + 1);
  await expect(page.locator('table tbody td[data-coluna="esforco"]').first()).toHaveText("high");
});

test("E3 cada chamada do detalhe mostra o seu esforço, e a sem dado diz não registrado", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  const painel = await openDetailTab(page, "tokens");
  const linhas = painel.getByTestId("detail-chamada");
  await expect(linhas.nth(0)).toContainText("esforço: low");
  await expect(linhas.nth(1)).toContainText("esforço: high");
  await expect(linhas.nth(2)).toContainText("esforço: não registrado");
});

test("E4 a decisão modelo e esforço cita o esforço da fonte", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  const painel = await openDetailTab(page, "decisoes");
  await expect(painel).toContainText("esforço low");
  await expect(painel).toContainText("esforço high");
});

test("E5 sem effort na fonte, o cartão diz não registrado e nunca um padrão", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  await node(page, "tree-main").click();
  await expect(page.getByTestId("agent-card")).toContainText("esforço: não registrado");
});
