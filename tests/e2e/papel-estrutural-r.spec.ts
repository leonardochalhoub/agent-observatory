import { expect, node, test } from "./app";

// árvore sintética tree-main: supervisor, w1 e w2 filhos da raiz, neto filho de w1 (sub-worker); sem juízes
test("nó mostra o papel em negrito como primeira linha, sem linha 'papel:'", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await expect(node(page, "tree-main").locator("strong").first()).toHaveText("supervisor");
  await expect(node(page, "agent-tree-w1").locator("strong").first()).toHaveText("worker");
  await expect(node(page, "agent-tree-neto").locator("strong").first()).toHaveText("sub-worker");
  await expect(page.getByTestId("graph")).not.toContainText("papel:");
  await node(page, "agent-tree-w1").hover();
  await expect(page.getByTestId("agent-card")).toContainText("especialista:");
});

test("cabeçalho conta os mesmos papéis que os títulos em negrito dos nós", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await expect(page.getByTestId("node")).toHaveCount(4);
  const papeis = await page.getByTestId("node").evaluateAll((els) => els.map((el) => el.querySelector("strong")?.textContent ?? ""));
  const conta = (p: string) => papeis.filter((x) => x === p).length;
  expect([conta("supervisor"), conta("worker"), conta("sub-worker")]).toEqual([1, 2, 1]);
  await expect(page.getByTestId("cab-contagem")).toHaveText(/^1 supervisor · \d+ workers? · 0 juízes$/);
});

test("cartão de hover mostra o papel em negrito, sem 'papel:', e a linha do especialista", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await node(page, "agent-tree-w1").hover();
  const card = page.getByTestId("agent-card");
  await expect(card.locator("strong").first()).toHaveText("worker");
  await expect(card).not.toContainText("papel:");
  await expect(card).toContainText("especialista:");
});

test("aba Tabela: coluna Papel com o papel estrutural e coluna Especialista", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await page.getByTestId("tab-tabela").click();
  await expect(page.getByTestId("linha-agente")).toHaveCount(4);
  const papeis = await page.locator('td[data-coluna="papel"]').allTextContents();
  expect([...papeis].sort()).toEqual(["sub-worker", "supervisor", "worker", "worker"]);
  await expect(page.locator("thead th").nth(2)).toHaveText("Especialista");
  await expect(page.locator('td[data-coluna="especialista"]')).toHaveCount(4);
});
