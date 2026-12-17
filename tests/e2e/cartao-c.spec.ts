import AxeBuilder from "@axe-core/playwright";
import { expect, expectColumn, expectUsd, metric, node, openCard, openRun, SUB, test } from "./app";

test("cartao-c: com filhos, o nó e o cartão têm 'com os filhos' como métrica com fonte", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  for (const id of ["tree-main", "agent-tree-w1"]) {
    const sub = node(page, id).getByTestId("node-subtree-usd");
    await expectUsd(sub, SUB[id].subtree.nanoUsd);
    await openCard(page, node(page, id));
    const card = page.getByTestId("agent-card");
    await expectColumn(card.getByTestId("card-own"), SUB[id].own, id);
    await expectColumn(card.getByTestId("card-subtree"), SUB[id].subtree, id);
    await page.keyboard.press("Escape");
    await page.mouse.move(0, 0);
  }
  // a fonte do nó soma as linhas do agente e dos filhos
  await metric(node(page, "agent-tree-w1").getByTestId("node-subtree-usd")).click();
  const source = page.getByTestId("provenance");
  await expect(source).toContainText("Regra:");
  await expect(source).toContainText("agent-tree-w1.jsonl:");
  await expect(source).toContainText("agent-tree-neto.jsonl:");
  const axe = await new AxeBuilder({ page }).include('[data-testid="graph"]').include('[data-testid="agent-card"]').analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
});

test("cartao-c: sem filhos não há 'com os filhos' no nó nem coluna no cartão", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  for (const id of ["agent-tree-neto", "agent-tree-w2"]) {
    await openCard(page, node(page, id));
    const card = page.getByTestId("agent-card");
    await expect(card.getByTestId("card-own")).toBeVisible();
    await expect(card.getByTestId("card-subtree")).toHaveCount(0);
    await expect(card).not.toContainText("Com os filhos");
    await expect(node(page, id).getByTestId("node-subtree-usd")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page.mouse.move(0, 0);
  }
});

test("cartao-c: juiz marcado com filhos continua sem 'com os filhos'", async ({ page, start }) => {
  const app = await start();
  const { runs } = await app.json("/api/runs");
  let id = 0;
  let judge = "";
  for (const r of runs.filter((r: any) => r.source === "fabrica" && r.role === "supervisor")) {
    const found = (await app.json(`/api/runs/${r.id}/tree`)).nodes.find((n: any) => n.role === "judge");
    if (found) { id = r.id; judge = found.externalId; break; }
  }
  await page.route(`**/api/runs/${id}/tree`, async (route) => {
    const tree = await (await route.fetch()).json();
    tree.nodes.find((n: any) => n.externalId === judge).hasChildren = true;
    await route.fulfill({ json: tree });
  });
  await page.goto(app.url(`/?run=${id}`));
  await node(page, judge).click();
  await expect(page.getByTestId("agent-card")).toContainText("veredito:");
  await expect(node(page, judge)).not.toContainText("com os filhos");
});
