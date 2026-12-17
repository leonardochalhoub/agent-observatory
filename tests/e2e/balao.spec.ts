import type { Page } from "@playwright/test";
import { expect, field, node, openRun, test } from "./app";

const balao = (page: Page) => page.getByTestId("node-balloon");
const textos = (page: Page) => Promise.all(["balloon-usd", "balloon-tokens", "balloon-tempo"].map((t) => balao(page).getByTestId(t).innerText()));
const doCartao = async (page: Page) =>
  Promise.all([["usd", "Equivalente em API"], ["total", "Total de tokens"], ["duracao", "Duração"]].map(async ([f, rotulo]) => `${rotulo}: ${await field(page.getByTestId("agent-card").getByTestId("card-own"), f!).locator("dd").innerText()}`));

test("BA-1 o mouse sobre o nó mostra o balão com custo, tokens e tempo, sem botões e sem abrir o painel; sair o fecha", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  await expect(balao(page)).toHaveCount(0);
  await node(page, "agent-tree-w1").hover();
  await expect(balao(page)).toBeVisible();
  await page.waitForTimeout(600); // o React Flow remede o nó e não pode fechar o balão
  await expect(balao(page)).toBeVisible();
  await expect(balao(page).locator("button, a, input, select")).toHaveCount(0);
  await expect(page.getByTestId("detail")).toHaveCount(0);
  await expect(page.locator(".agent-card")).toHaveCount(0);
  const vistos = await textos(page);
  await page.mouse.move(0, 0);
  await expect(balao(page)).toHaveCount(0);
  await node(page, "agent-tree-w1").click();
  await expect(page.getByTestId("agent-card")).toBeVisible();
  expect(vistos).toEqual(await doCartao(page));
});

test("BA-2 o mouse sobre o nó destaca o nó e só as ligações dele", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  await node(page, "agent-tree-w1").hover();
  await expect(balao(page)).toBeVisible();
  const proprias = page.locator('[data-testid="edge"][data-from="agent-tree-w1"], [data-testid="edge"][data-to="agent-tree-w1"]');
  expect(await proprias.count()).toBeGreaterThan(0);
  for (const e of await proprias.all()) await expect(e).toHaveAttribute("data-destacada", "true");
  expect(await page.locator('[data-testid="edge"][data-destacada="true"]').count()).toBe(await proprias.count());
  await expect(page.locator('.react-flow__node[data-destacado="true"]')).toHaveCount(1);
  await expect(page.locator('.react-flow__node[data-destacado="true"]').getByTestId("node")).toHaveAttribute("data-external-id", "agent-tree-w1");
  await page.mouse.move(0, 0);
  await expect(page.locator('[data-destacado="true"], [data-destacada="true"]')).toHaveCount(0);
});

test("BA-3 o foco do teclado no nó mostra o balão; tirar o foco o fecha", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  await page.mouse.move(0, 0);
  await page.getByTestId("tab-arquitetura").focus();
  const dentro = () => page.evaluate(() => document.activeElement?.closest(".react-flow__node")?.querySelector('[data-testid="node"]')?.getAttribute("data-external-id") ?? null);
  for (let i = 0; i < 100 && (await dentro()) !== "tree-main"; i++) await page.keyboard.press("Tab");
  expect(await dentro()).toBe("tree-main");
  await expect(balao(page)).toBeVisible();
  await expect(page.locator('.react-flow__node[data-destacado="true"]')).toHaveCount(1);
  await page.getByRole("button", { name: "Ir ao supervisor", exact: true }).focus();
  await expect(balao(page)).toHaveCount(0);
});

test("BA-4 o balão do juiz traz os campos que saíram da face; outro nó troca o balão, sem acumular", async ({ page, start }) => {
  const app = await start();
  await page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const um = { ...boss.own, nanoUsd: 1_000_000_000, missing: 0 };
    const j = { ...boss, id: 9000, externalId: "j0", name: "avaliador", role: "judge", model: "gpt-teste", hasChildren: false, own: um, subtree: um, subtreeRuns: [9000], judgment: { verdict: "REFUTED", passes: 3, judgeType: "codigo", judgeTemperature: null } };
    await route.fulfill({ json: { ...tree, nodes: [...tree.nodes, j], edges: [...tree.edges, { from: 9000, to: tree.root, kind: "participated" }] } });
  });
  await openRun(page, app, "tree-main");
  await node(page, "j0").hover();
  for (const t of ["veredito: REFUTED", "passes: 3", "tipo: codigo", "contexto máximo:", "temperatura:", "especialista:", "Total de tokens:", "Duração:"]) await expect(balao(page)).toContainText(t);
  await node(page, "tree-main").hover();
  await expect(balao(page)).toHaveCount(1);
  await expect(balao(page)).not.toContainText("veredito");
});
