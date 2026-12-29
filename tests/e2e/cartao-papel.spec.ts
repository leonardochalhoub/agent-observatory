import type { Page } from "@playwright/test";
import { expect, node, test } from "./app";

// árvore sintética: os filhos trazem especialista da API e a especialidade que o cartão lê (fatosAgente); o papel vem da posição (runTree); o supervisor não traz especialista
const comPapel = (page: Page) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const nodes = tree.nodes.map((n: any) =>
      n.id === tree.root
        ? { ...n, especialista: null, catalogo: null }
        : { ...n, especialista: "agentspec:python:code-reviewer", catalogo: "AgentSpec", fatosAgente: { ...n.fatosAgente, especialidade: "agentspec:python:code-reviewer" } },
    );
    await route.fulfill({ json: { ...tree, nodes } });
  });

test("nó e cartão mostram o papel em negrito; o balão mostra o especialista com o catálogo de origem; o cartão mostra a especialidade", async ({ page, start }) => {
  const app = await start();
  await comPapel(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  const leaf = node(page, "agent-tree-w1");
  await expect(leaf.locator("strong").first()).toHaveText("WORKER");
  await expect(leaf).not.toContainText("papel:");
  // o especialista com a origem sai no balão do nó; o cartão mostra a especialidade
  await leaf.hover();
  await expect(page.getByTestId("node-balloon")).toContainText("especialista: code-reviewer (AgentSpec)");
  await leaf.click();
  const card = page.getByTestId("agent-card");
  await expect(card.locator("strong").first()).toHaveText("WORKER");
  await expect(card).not.toContainText("papel:");
  await expect(card).toContainText("Especialidade agentspec:python:code-reviewer");
});

test("sem especialista na API, o nó e o cartão dizem o que a sessão é; o papel da raiz é supervisor", async ({ page, start }) => {
  const app = await start();
  await comPapel(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  const boss = node(page, "tree-main");
  await expect(boss.locator("strong").first()).toHaveText(/^supervisor$/i);
  // o texto do especialista da raiz sai no balão; o cartão da raiz mostra o papel
  await boss.hover();
  await expect(page.getByTestId("node-balloon")).toContainText("especialista: SUPERVISOR da Factory");
  await boss.click();
  const card = page.getByTestId("agent-card");
  await expect(card.locator("strong").first()).toHaveText(/^supervisor$/i);
});

test("o balão do worker mostra o especialista e a origem; o cartão não tem botão de fonte do especialista", async ({ page, start }) => {
  const app = await start();
  await comPapel(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  const leaf = node(page, "agent-tree-w1");
  await leaf.hover();
  await expect(page.getByTestId("node-balloon")).toContainText("especialista: code-reviewer (AgentSpec)");
  await leaf.click();
  const card = page.getByTestId("agent-card");
  await expect(card).toBeVisible();
  // a origem do especialista é lida no balão; o cartão não tem o botão de fonte
  await expect(card.locator('button[data-field="especialista"]')).toHaveCount(0);
});
