import type { Page } from "@playwright/test";
import { expect, node, test } from "./app";

const CLAUDE_CODE = "o Claude Code não envia temperatura";
const CODEX = "o config do Codex não tem chave de temperatura, só model_reasoning_effort";

// dois juízes sintéticos sob o supervisor: um com modelo gpt-* e outro sem modelo registrado
const judges = (page: Page) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const judge = (id: number, model: string | null) => ({ ...boss, id, externalId: `x${id}`, name: "judge", role: "judge", model, hasChildren: false, judgment: null });
    const extra = [judge(9001, "gpt-teste"), judge(9002, null)];
    await route.fulfill({
      json: {
        ...tree,
        nodes: [...tree.nodes, ...extra],
        edges: [...tree.edges, ...extra.map((j) => ({ from: j.id, to: tree.root, kind: "participated", evidence: "", inferred: false }))],
      },
    });
  });

test("cartão do agente mostra a temperatura da regra e a fonte, no cartão de foco", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  const boss = node(page, "tree-main");
  await expect(boss).toContainText("temperatura: 1,0 · padrão da API");
  await expect(boss.locator(`[title="${CLAUDE_CODE}"]`)).toHaveCount(1);

  await boss.hover();
  const card = page.getByTestId("agent-card");
  await expect(card).toContainText("temperatura: 1,0 · padrão da API");
  await expect(card.getByText(`fonte da temperatura: ${CLAUDE_CODE}`)).toBeVisible();
});

test("passo de modelo no Detalhe mostra a temperatura e a fonte", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  const call = page.getByTestId("span").filter({ hasText: /^modelo: claude-opus-5 / }).first();
  await call.getByRole("button", { name: "Detalhe" }).click();
  await expect(call).toContainText("temperatura: 1,0 · padrão da API");
  await expect(call).toContainText(`fonte da temperatura: ${CLAUDE_CODE}`);
});

test("juiz com modelo gpt-* mostra o padrão do provedor com a fonte do Codex; sem modelo, não registrado sem fonte", async ({ page, start }) => {
  const app = await start();
  await judges(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));

  const codex = node(page, "x9001");
  await expect(codex).toContainText("temperatura: padrão do provedor · não ajustável no Codex");
  await expect(codex.locator(`[title="${CODEX}"]`)).toHaveCount(1);

  const none = node(page, "x9002");
  await expect(none).toContainText("temperatura: não registrado");
  await expect(none).not.toContainText("fonte da temperatura");
  await expect(none.locator(`[title="${CODEX}"], [title="${CLAUDE_CODE}"]`)).toHaveCount(0);
});
