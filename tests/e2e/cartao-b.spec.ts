import AxeBuilder from "@axe-core/playwright";
import { expect, expectColumn, expectUsd, metric, node, openCard, openRun, S, SUB, test } from "./app";

const IDS = ["tree-main", "agent-tree-w1", "agent-tree-neto", "agent-tree-w2"];

test("cartao-b: cada nó tem o próprio valor como métrica com fonte, e o hover mostra o mesmo valor", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  for (const id of IDS) {
    const own = node(page, id).getByTestId("node-own-usd");
    if (SUB[id].own.nanoUsd === null) await expect(metric(own)).toHaveText("sem dado");
    else await expectUsd(own, SUB[id].own.nanoUsd);
  }

  const num = metric(node(page, "agent-tree-w1").getByTestId("node-own-usd"));
  await num.click();
  await expect(page.getByTestId("provenance")).toContainText("Regra:");
  // o cartão do agente repete o valor: os dois ficam
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("provenance")).toBeHidden();
  const card = await openCard(page, node(page, "agent-tree-w1"));
  await expectColumn(card.getByTestId("card-own"), SUB["agent-tree-w1"].own, "w1");
  await page.keyboard.press("Escape");

  // Enter num número de outro nó abre a fonte dele, não o painel
  await metric(node(page, "agent-tree-neto").getByTestId("node-own-usd")).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("provenance")).toContainText("Regra:");
  await expect(card).toBeHidden();
  await page.keyboard.press("Escape");
  await expectColumn((await openCard(page, node(page, "agent-tree-neto"))).getByTestId("card-own"), SUB["agent-tree-neto"].own, "neto");

  const axe = await new AxeBuilder({ page }).include('[data-testid="graph"]').analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
});

test("cartao-b: valor parcial vem marcado no nó", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "dirty-main");
  await expect(metric(node(page, "dirty-main").getByTestId("node-own-usd"))).toContainText(`parcial (${S["dirty-main"].missing} sem dado)`);
});

test.describe("toque", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });
  test("cartao-b: tocar no valor do nó abre o cartão, não a fonte", async ({ page, start }) => {
    const app = await start();
    await openRun(page, app, "tree-main");
    const box = (await metric(node(page, "tree-main").getByTestId("node-own-usd")).boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByTestId("agent-card")).toBeVisible();
    await expect(page.getByTestId("provenance")).toBeHidden();
  await page.mouse.move(0, 0);
  });
});
