// Painel detail (folha detalhe-b): abre por clique e teclado no nó e na linha da Tabela; Esc fecha e devolve o foco.
import { expect, node, openRun, panelOf, test } from "./app";

const nodeFace = (page: import("@playwright/test").Page, ext: string) => page.locator(`.react-flow__node:has([data-testid="node"][data-external-id="${ext}"])`);

test("B-1 clicar num nó abre o detalhe com Resumo selecionado, depois Contexto e Entrada e saída", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "solo-main");
  await expect(page.getByTestId("detail")).toHaveCount(0);
  await node(page, "solo-main").click();
  await expect(page.getByTestId("detail")).toBeVisible();
  await expect(page.getByTestId("detail-tab-resumo")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("detail-tab-contexto")).toHaveAttribute("aria-selected", "false");
  await expect(page.getByTestId("detail-tab-io")).toHaveAttribute("aria-selected", "false");
  await page.getByTestId("detail-tab-io").click();
  const io = await panelOf(page, "detail-tab-io");
  await expect(io).toContainText("analise o arquivo sintético");
  await expect(io).toContainText("resposta sintética msg_solo_2");
});

test("B-2 Enter e espaço no nó abrem o detalhe; Esc fecha e devolve o foco ao nó", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "solo-main");
  const face = nodeFace(page, "solo-main");
  await face.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("detail")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("detail")).toHaveCount(0);
  await expect(face).toBeFocused();
  await page.keyboard.press(" ");
  await expect(page.getByTestId("detail")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(face).toBeFocused();
});

test("B-3 Enter numa linha da Tabela abre o detalhe; Esc devolve o foco à linha", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "sup-main");
  await page.getByTestId("tab-tabela").click();
  const row = page.getByTestId("linha-agente").first();
  await row.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("detail")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(row).toBeFocused();
});

test("B-4 contexto acima de 200 mil traz a marca '>200k' no resumo, e a aba Contexto não a repete", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("solo-main");
  await page.route(`**/api/runs/${id}/tree`, async (route) => {
    const tree = await (await route.fetch()).json();
    for (const n of tree.nodes) n.maxContext = 250000;
    await route.fulfill({ json: tree });
  });
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  await expect(page.getByTestId("card-own")).toContainText(">200k");
  await page.getByTestId("detail-tab-contexto").click();
  const contexto = await panelOf(page, "detail-tab-contexto");
  await expect(contexto).not.toContainText("200k");
});
