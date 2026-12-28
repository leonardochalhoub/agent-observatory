import type { Locator, Page } from "@playwright/test";
import { expect, node, openDetailTab, openRun, panelOf, test } from "./app";

/** Contexto máximo de solo-main: a chamada msg_solo_4, linha 9 do transcript. */
async function proof(page: Page, num: Locator) {
  await expect(num).toHaveText("30.640");
  await num.click();
  const panel = page.getByTestId("provenance");
  await expect(panel).toContainText("Regra: Maior contexto de uma chamada");
  await expect(panel.locator("code")).toHaveText([/\.jsonl:9$/]);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
}

test("C1 o contexto máximo do nó do grafo aponta a chamada", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  await proof(page, page.getByTestId("agent-card").locator('[data-metric][data-field="contexto"]'));
});

test("C2 com a aba Contexto aberta, o número do resumo aponta a chamada e a aba não o repete", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  const panel = await openDetailTab(page, "contexto");
  await expect(panel.locator('[data-field="contexto"]')).toHaveCount(0);
  await page.getByTestId("detail-tab-resumo").click(); // as métricas ficam na aba Resumo (F6e)
  await proof(page, page.getByTestId("card-own").locator('[data-metric][data-field="contexto"]'));
});

test("C3 a coluna Contexto da Tabela aponta a chamada", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "solo-main");
  await page.getByTestId("tab-tabela").click();
  const panel = await panelOf(page, "tab-tabela");
  await proof(page, panel.locator('td[data-coluna="contexto"] [data-metric]').first());
});

test("C4 agente sem contexto não tem botão", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("solo-main");
  await page.route(`**/api/runs/${id}/tree`, async (route) => {
    const tree = await (await route.fetch()).json();
    for (const n of tree.nodes) n.maxContext = null;
    await route.fulfill({ json: tree });
  });
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  await expect(page.getByTestId("agent-card")).toContainText("contexto máximo:");
  await expect(page.getByTestId("agent-card").locator('[data-field="contexto"]')).toHaveCount(0);
});
