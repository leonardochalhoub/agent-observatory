import { expect, node, test } from "./app";

test("um nó por agente, nunca agrupado", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("six-main");
  const tree = await app.json(`/api/runs/${id}/tree`);
  expect(tree.nodes).toHaveLength(7);
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByTestId("node")).toHaveCount(7);
  for (let i = 1; i <= 6; i++) await expect(node(page, `agent-six-${i}`)).toBeVisible();
  await expect(page.getByTestId("node-group")).toHaveCount(0);
});

test("sem juiz e com até um worker, o custo fica só no cartão; fora disso o total aparece", async ({ page, start }) => {
  const app = await start();
  for (const [name, nodes, totals] of [["solo-main", 1, 0], ["codex-caller", 2, 0], ["sup-main", 3, 1]] as const) {
    await page.goto(app.url(`/?run=${app.runId(name)}`));
    await expect(page.getByTestId("node"), name).toHaveCount(nodes);
    await expect(page.getByTestId("graph-header"), name).toBeVisible();
    await expect(page.getByTestId("graph-total"), name).toHaveCount(totals);
    await expect(node(page, name), name).toContainText(/US\$|custo não registrado/);
  }
});
