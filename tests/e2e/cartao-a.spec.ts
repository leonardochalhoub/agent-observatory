import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { expect, expectColumn, field, node, openCard, openRun, S, SUB, test } from "./app";

const FIELDS = ["usd", "input", "output", "cache_write", "cache_read", "total", "inicio", "fim", "duracao"];
const values = (card: Locator) => Promise.all(FIELDS.map((f) => field(card.getByTestId("card-own"), f).innerText()));

async function tabTo(page: Page, id: string) {
  await page.getByTestId("tab-arquitetura").focus();
  const inside = () => page.evaluate((want) => document.activeElement?.querySelector('[data-testid="node"]')?.getAttribute("data-external-id") === want, id);
  for (let i = 0; i < 100 && !(await inside()); i++) await page.keyboard.press("Tab");
  expect(await inside(), `${id} recebe foco por Tab`).toBe(true);
}

test("cartao-a: clique e teclado abrem o painel com os mesmos valores do próprio agente; só Esc e Fechar fecham", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  const card = page.getByTestId("agent-card");
  await expect(card).toBeHidden();

  await openCard(page, node(page, "tree-main"));
  await expectColumn(card.getByTestId("card-own"), SUB["tree-main"].own, "clique");
  const clicked = await values(card);
  const axe = await new AxeBuilder({ page }).include('[data-testid="agent-card"]').analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);

  // fica aberto quando o mouse sai
  await page.mouse.move(0, 0);
  await page.waitForTimeout(400);
  await expect(card).toBeVisible();
  expect(await values(card)).toEqual(clicked);
  await page.getByTestId("detail").getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(card).toBeHidden();

  // outro nó mostra os dados dele
  await openCard(page, node(page, "agent-tree-w2"));
  await expectColumn(card.getByTestId("card-own"), SUB["agent-tree-w2"].own, "w2");
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();

  await tabTo(page, "tree-main");
  await expect(card).toBeHidden();
  await page.keyboard.press("Enter");
  expect(await values(card)).toEqual(clicked);

  // a fonte de um número abre sem fechar o painel; Esc fecha primeiro a fonte, depois o painel
  await field(card.getByTestId("card-own"), "input").locator("button").click();
  await expect(page.getByTestId("provenance")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("provenance")).toBeHidden();
  await expect(card).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(page.locator('.react-flow__node:focus [data-testid="node"]')).toHaveAttribute("data-external-id", "tree-main");
});

test("cartao-a: toque abre, cabe a 390 px na largura, a fonte abre sem fechar o cartão e Fechar fecha", async ({ browser, start }) => {
  const app = await start();
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await mobile.newPage();
  await openRun(page, app, "solo-main");
  const card = page.getByTestId("agent-card");
  await node(page, "solo-main").tap();
  await expect(card).toBeVisible();
  await expectColumn(card.getByTestId("card-own"), S["solo-main"], "toque");
  const box = (await card.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);

  await field(card, "input").locator("button").tap();
  await expect(page.getByTestId("provenance")).toBeVisible();
  await page.waitForTimeout(400);
  await expect(card).toBeVisible();
  await page.getByTestId("provenance").getByRole("button", { name: "Fechar" }).tap();
  await expect(card).toBeVisible();

  await page.getByTestId("detail").getByRole("button", { name: "Fechar", exact: true }).tap();
  await expect(card).toBeHidden();
  await mobile.close();
});
