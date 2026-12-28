import type { Page } from "@playwright/test";
import { expect, node, test } from "./app";
import { abrirGrupos } from "./grupos";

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
  await boss.click();
  const card = page.getByTestId("agent-card");
  await expect(card).toContainText("temperatura: 1,0 · padrão da API");
  await expect(card.getByText(`fonte da temperatura: ${CLAUDE_CODE}`)).toBeVisible();
});

test("passo de modelo no Detalhe mostra a temperatura e a fonte", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await abrirGrupos(page);
  const call = page.getByTestId("span").filter({ hasText: /^modelo\s*claude-opus-5/ }).first();
  await call.click();
  const aberto = page.getByTestId("span-detalhe");
  await expect(aberto).toContainText("temperatura: 1,0 · padrão da API");
  await expect(aberto).toContainText(`fonte da temperatura: ${CLAUDE_CODE}`);
});

test("juiz com modelo gpt-* mostra o padrão do provedor com a fonte do Codex; sem modelo, não registrado sem fonte", async ({ page, start }) => {
  const app = await start();
  await judges(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));

  const card = page.getByTestId("agent-card");
  await node(page, "x9001").click();
  await expect(card).toContainText("temperatura: padrão do provedor · não ajustável no Codex");
  await expect(card).toContainText(`fonte da temperatura: ${CODEX}`);

  await page.mouse.move(0, 0);
  await page.keyboard.press("Escape");
  await node(page, "x9002").click();
  await expect(card).toContainText("temperatura: não registrado");
  await expect(card).not.toContainText("fonte da temperatura");
});

test("cartão de foco pelo teclado mostra a temperatura e a fonte", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  // foco e Enter no nó, sem mouse: o cartão abre com a temperatura e a fonte
  const target = page.locator(".react-flow__node", { has: page.locator('[data-external-id="tree-main"]') });
  await target.focus();
  await page.keyboard.press("Enter");
  const card = page.getByTestId("agent-card");
  await expect(card).toContainText("temperatura: 1,0 · padrão da API");
  await expect(card.getByText(`fonte da temperatura: ${CLAUDE_CODE}`)).toBeVisible();
});

test("juiz gpt-* com judgeTemperature no ledger: o número não vai ao cartão, vale a regra do Codex", async ({ page, start }) => {
  const app = await start();
  await page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const judge = { ...boss, id: 9003, externalId: "x9003", name: "judge", role: "judge", model: "gpt-teste", hasChildren: false, judgment: { verdict: "UPHELD", passes: 2, judgeType: "adversarial", judgeTemperature: 0.2 } };
    await route.fulfill({
      json: {
        ...tree,
        nodes: [...tree.nodes, judge],
        edges: [...tree.edges, { from: judge.id, to: tree.root, kind: "participated", evidence: "", inferred: false }],
      },
    });
  });
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await node(page, "x9003").click();
  const j = page.getByTestId("agent-card");
  await expect(j).toContainText("temperatura: padrão do provedor · não ajustável no Codex");
  await expect(j).not.toContainText("temperatura: 0,2");
  await expect(j).not.toContainText("temperatura: 0.2");
});
