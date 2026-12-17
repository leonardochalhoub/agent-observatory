// F5c altura-390: a 390 px a caixa do grafo não guarda altura medida: a altura vem do estado atual, por CSS.
import type { Page } from "@playwright/test";
import { expect, node, test } from "./app";

const mock = (page: Page) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const um = { ...boss.own, nanoUsd: 1_000_000_000, missing: 0 };
    const extra = (id: number, ext: string, over: object) => ({ ...boss, id, externalId: ext, hasChildren: false, judgment: null, own: um, subtree: um, subtreeRuns: [id], ...over });
    const j = Array.from({ length: 8 }, (_, i) => extra(9000 + i, `j${i}`, { name: `avaliador ${i}`, role: "judge", model: "gpt-teste", judgment: { verdict: "UPHELD", passes: 3, judgeType: "codigo", judgeTemperature: null } }));
    await route.fulfill({ json: { ...tree, nodes: [{ ...boss, hasChildren: true }, ...j], edges: j.map((n) => ({ from: n.id, to: tree.root, kind: "participated" })) } });
  });
const altura = (page: Page) => page.getByTestId("graph").evaluate((g) => g.getBoundingClientRect().height);
const botao = (page: Page) => page.getByRole("button", { name: "Abrir o grafo", exact: true });

for (const h of [844, 1100])
test(`H-1 a 390x${h}: abrir o grafo, abrir e fechar o grupo e fechar o grafo deixa a mesma altura da abertura`, async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: h });
  await mock(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await expect(botao(page)).toBeVisible();
  await botao(page).click();
  await expect(node(page, "tree-main")).toBeVisible();
  const abertura = await altura(page);
  expect(abertura).toBeGreaterThanOrEqual(360);
  for (let i = 0; i < 3; i++) {
    // abre o grupo pelo teclado (o nó pode estar fora da caixa), fecha com Esc
    await page.locator(".react-flow__node").filter({ has: page.getByTestId("node-group") }).first().focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("grupo-lista")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("detail")).toHaveCount(0);
    // fecha o grafo (volta à árvore) e abre de novo
    await botao(page).dispatchEvent("click");
    await expect(page.getByTestId("graph-tree")).toBeVisible();
    await botao(page).click();
    await expect(node(page, "tree-main")).toBeVisible();
    await expect.poll(() => altura(page).then((x) => Math.abs(x - abertura))).toBeLessThanOrEqual(1);
  }
  // voltar ao grafo depois de passar por outra aba
  await page.getByTestId("tab-linha").click();
  await page.getByTestId("tab-arquitetura").click();
  await botao(page).click();
  await expect(node(page, "tree-main")).toBeVisible();
  await expect.poll(() => altura(page).then((x) => Math.abs(x - abertura))).toBeLessThanOrEqual(1);
});

test("H-2: a 390 px a altura não é um valor fixo no estilo da caixa", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: 844 });
  await mock(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await botao(page).click();
  await expect(node(page, "tree-main")).toBeVisible();
  expect(await page.getByTestId("graph").evaluate((g) => (g as HTMLElement).style.height)).toBe("");
});
