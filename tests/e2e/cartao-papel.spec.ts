import type { Page } from "@playwright/test";
import { expect, node, test } from "./app";

// árvore sintética: os filhos trazem especialista da API; o papel vem da posição (runTree); o supervisor não traz especialista
const comPapel = (page: Page) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const nodes = tree.nodes.map((n: any) =>
      n.id === tree.root
        ? { ...n, especialista: null, catalogo: null }
        : { ...n, especialista: "agentspec:python:code-reviewer", catalogo: "AgentSpec" },
    );
    await route.fulfill({ json: { ...tree, nodes } });
  });

test("nó e cartão mostram o papel em negrito e o especialista com o catálogo de origem", async ({ page, start }) => {
  const app = await start();
  await comPapel(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  const leaf = node(page, "agent-tree-w1");
  await expect(leaf.locator("strong").first()).toHaveText("worker");
  await expect(leaf).not.toContainText("papel:");
  await expect(leaf).toContainText("especialista: agentspec:python:code-reviewer (AgentSpec)");
  await leaf.hover();
  const card = page.getByTestId("agent-card");
  await expect(card.locator("strong").first()).toHaveText("worker");
  await expect(card).not.toContainText("papel:");
  await expect(card).toContainText("especialista: agentspec:python:code-reviewer (AgentSpec)");
});

test("sem especialista na API, o nó e o cartão dizem não declarado; o papel da raiz é supervisor", async ({ page, start }) => {
  const app = await start();
  await comPapel(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  const boss = node(page, "tree-main");
  await expect(boss.locator("strong").first()).toHaveText(/^supervisor$/i);
  await expect(boss).toContainText("especialista: não declarado");
  await boss.hover();
  const card = page.getByTestId("agent-card");
  await expect(card.locator("strong").first()).toHaveText(/^supervisor$/i);
  await expect(card).toContainText("especialista: não declarado");
});

test("ver a fonte do especialista abre a janela da fonte e o cartão continua aberto", async ({ page, start }) => {
  const app = await start();
  await comPapel(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await node(page, "agent-tree-w1").hover();
  const card = page.getByTestId("agent-card");
  await card.locator('button[data-field="especialista"]').click();
  await expect(page.getByTestId("provenance")).toBeVisible();
  await expect(card).toBeVisible();
});
