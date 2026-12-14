import type { Page } from "@playwright/test";
import { expect, node, test } from "./app";

// árvore sintética: os filhos trazem papel e especialista da API; o supervisor não traz nenhum dos dois
const comPapel = (page: Page) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const nodes = tree.nodes.map((n: any) =>
      n.id === tree.root
        ? { ...n, papel: null, especialista: null, catalogo: null }
        : { ...n, papel: "subagente", especialista: "agentspec:python:code-reviewer", catalogo: "AgentSpec" },
    );
    await route.fulfill({ json: { ...tree, nodes } });
  });

test("nó e cartão mostram o papel e o especialista com o catálogo de origem", async ({ page, start }) => {
  const app = await start();
  await comPapel(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  const leaf = node(page, "tree-worker-wt");
  await expect(leaf).toContainText("papel: subagente");
  await expect(leaf).toContainText("especialista: agentspec:python:code-reviewer (AgentSpec)");
  await leaf.hover();
  const card = page.getByTestId("agent-card");
  await expect(card).toContainText("papel: subagente");
  await expect(card).toContainText("especialista: agentspec:python:code-reviewer (AgentSpec)");
});

test("sem papel nem especialista na API, o nó e o cartão dizem não declarado", async ({ page, start }) => {
  const app = await start();
  await comPapel(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  const boss = node(page, "tree-main");
  await expect(boss).toContainText("papel: não declarado");
  await expect(boss).toContainText("especialista: não declarado");
  await boss.hover();
  const card = page.getByTestId("agent-card");
  await expect(card).toContainText("papel: não declarado");
  await expect(card).toContainText("especialista: não declarado");
});

test("ver a fonte do especialista abre a janela da fonte e o cartão continua aberto", async ({ page, start }) => {
  const app = await start();
  await comPapel(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await node(page, "tree-worker-wt").hover();
  const card = page.getByTestId("agent-card");
  await card.locator('button[data-field="especialista"]').click();
  await expect(page.getByTestId("provenance")).toBeVisible();
  await expect(card).toBeVisible();
});
