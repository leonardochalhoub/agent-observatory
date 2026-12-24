// F4b: a 390 px a execução abre como lista em árvore; o grafo abre por um botão.
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";

const grande = (page: Page) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const extra = (id: number, over: object) => ({ ...boss, id, externalId: `x${id}`, hasChildren: false, judgment: null, ...over });
    const workers = Array.from({ length: 53 }, (_, i) => extra(5000 + i, { name: `tarefa ${i} com um texto bem longo que precisa quebrar dentro da linha`, role: null }));
    const subs = [extra(7000, { name: "sub", role: null })];
    await route.fulfill({
      json: { ...tree, nodes: [boss, ...workers, ...subs], edges: [...workers.map((w) => ({ from: tree.root, to: w.id, kind: "spawn" })), { from: 5000, to: 7000, kind: "spawn" }] },
    });
  });

async function abrir(page: Page, app: App, w: number, id = "tree-main") {
  await page.setViewportSize({ width: w, height: 844 });
  await page.goto(app.url(`/?run=${app.runId(id)}`));
}

test("T-1: a 390 o padrão é a árvore, supervisor primeiro e filhos recuados, 30 visíveis e o resto em 'Mais N itens'", async ({ page, start }) => {
  const app = await start();
  await grande(page);
  await abrir(page, app, 390);
  const lista = page.getByTestId("graph-tree");
  await expect(lista).toBeVisible();
  await expect(page.getByTestId("graph")).toBeHidden();
  const itens = lista.getByTestId("tree-item");
  await expect(itens).toHaveCount(55);
  await expect(lista.locator('[data-testid="tree-item"]:visible')).toHaveCount(30);
  await expect(lista.locator("summary", { hasText: "Mais" })).toHaveText("Mais 25 itens");
  await expect(itens.nth(0)).toHaveAttribute("data-tree-id", "tree-main");
  // pai antes dos filhos: o sub-worker vem logo depois do seu worker, um nível abaixo
  await expect(itens.nth(1)).toHaveAttribute("data-tree-id", "x5000");
  await expect(itens.nth(2)).toHaveAttribute("data-tree-id", "x7000");
  const x = async (i: number) => (await itens.nth(i).locator("[data-testid=tree-nome]").boundingBox())!.x;
  expect(await x(1)).toBeGreaterThan(await x(0));
  expect(await x(2)).toBeGreaterThan(await x(1));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("T-2: a 390 o botão abre o grafo e os controles não cobrem nó", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 390);
  await page.getByRole("button", { name: "Abrir o grafo", exact: true }).click();
  await expect(page.getByTestId("graph")).toBeVisible();
  await expect(page.getByTestId("node").first()).toBeVisible();
  // a 390 o grupo dos controles não tem caixa própria (display: contents): mede a barra inteira
  const b = (await page.locator(".graph-bar").boundingBox())!;
  const g = (await page.getByTestId("graph").boundingBox())!;
  // F5d: os controles ficam dentro da caixa, na tira do topo, e nunca sobre um nó
  expect(b.x >= g.x && b.y >= g.y && b.x + b.width <= g.x + g.width && b.y + b.height <= g.y + g.height).toBe(true);
  for (const n of await page.getByTestId("node").all()) {
    const r = (await n.boundingBox())!;
    expect(b.x + b.width <= r.x || r.x + r.width <= b.x || b.y + b.height <= r.y || r.y + r.height <= b.y).toBe(true);
  }
});

test("T-3: a 390, execução sem filhos diz que não delegou a ninguém", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 390, "solo-main");
  await expect(page.getByTestId("graph-tree")).toContainText("Esta execução não delegou a ninguém");
});

test("T-4: erro na árvore mostra 'Tentar de novo'", async ({ page, start }) => {
  const app = await start();
  await page.route("**/api/runs/*/tree", (route) => route.fulfill({ status: 500, json: {} }));
  await abrir(page, app, 390);
  await expect(page.getByRole("button", { name: "Tentar de novo" }).first()).toBeVisible();
});

test("T-5: a 1440 aparece o grafo, sem a lista", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 1440);
  await expect(page.getByTestId("graph")).toBeVisible();
  await expect(page.getByTestId("node").first()).toBeVisible();
  await expect(page.getByTestId("graph-tree")).toBeHidden();
});
