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

test("cartao-a: hover e teclado mostram os mesmos valores do próprio agente; Esc, saída do mouse e do foco fecham", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  const card = page.getByTestId("agent-card");
  await expect(card).toBeHidden();

  await openCard(page, node(page, "tree-main"));
  await expectColumn(card.getByTestId("card-own"), SUB["tree-main"].own, "hover");
  const hovered = await values(card);
  const axe = await new AxeBuilder({ page }).include('[data-testid="agent-card"]').analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);

  // fica aberto quando o mouse sai, até Esc ou clique fora
  await page.mouse.move(0, 0);
  await page.waitForTimeout(400);
  await expect(card).toBeVisible();
  expect(await values(card)).toEqual(hovered);
  await page.mouse.click(5, 5);
  await expect(card).toBeHidden();

  // outro nó mostra os dados dele
  await openCard(page, node(page, "agent-tree-w2"));
  await expectColumn(card.getByTestId("card-own"), SUB["agent-tree-w2"].own, "w2");
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await page.mouse.move(0, 0);

  await tabTo(page, "tree-main");
  await expect(card).toBeVisible();
  expect(await values(card)).toEqual(hovered);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();

  // depois do Esc o nó não aponta cartão que não existe; Enter reabre e leva o foco para dentro
  const focused = page.locator(".react-flow__node:focus");
  await expect(focused).not.toHaveAttribute("aria-describedby", /agent-card/);
  await page.keyboard.press("Enter");
  await expect(card.locator("button").first()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("provenance")).toBeVisible();
  await page.waitForTimeout(400);
  await expect(card).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("provenance")).toBeHidden();
  await expect(card).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(focused).toHaveCount(1);

  // o nó focado aponta o cartão só enquanto o cartão aberto é o dele
  await tabTo(page, "tree-main");
  await expect(focused).toHaveAttribute("aria-describedby", /agent-card/);
  await node(page, "agent-tree-w2").hover();
  await expectColumn(card.getByTestId("card-own"), SUB["agent-tree-w2"].own, "hover com outro focado");
  await expect(focused).not.toHaveAttribute("aria-describedby", /agent-card/);
  // Esc depois de abrir por hover, com o foco noutro nó: o foco vai para o dono do cartão, sem reabrir
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(page.locator('.react-flow__node:focus [data-testid="node"]')).toHaveAttribute("data-external-id", "agent-tree-w2");
  await expect(card).toBeHidden();
  await page.mouse.move(0, 0);
  await tabTo(page, "tree-main");
  await page.getByRole("button", { name: "Ir ao supervisor", exact: true }).focus();
  await expect(card).toBeHidden();

  // foco que sai do documento (outra janela ou controles do navegador) também fecha
  await openCard(page, node(page, "tree-main"));
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(card).toBeHidden();
});

test("cartao-a: toque abre, cabe a 390 px, a fonte abre sem fechar o cartão e tocar fora fecha", async ({ browser, start }) => {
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
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(box.y + box.height).toBeLessThanOrEqual(844);

  await field(card, "input").locator("button").tap();
  await expect(page.getByTestId("provenance")).toBeVisible();
  await page.waitForTimeout(400);
  await expect(card).toBeVisible();
  await page.getByTestId("provenance").getByRole("button", { name: "Fechar" }).tap();
  await expect(card).toBeVisible();

  const now = (await card.boundingBox())!;
  await page.touchscreen.tap(5, now.y > 40 ? now.y / 2 : (now.y + now.height + 844) / 2);
  await expect(card).toBeHidden();
  await mobile.close();
});
