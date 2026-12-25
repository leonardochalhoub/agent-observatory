// F5d reenquadrar-detalhe: o grafo reenquadra ao abrir e fechar o detalhe e ao mudar a janela.
import type { Locator, Page } from "@playwright/test";
import { expect, node, test } from "./app";

// árvore sintética: juízes e workers soltos (até 4 irmãos não agrupam) e, se pedido, 4 sub-workers do primeiro worker (largura maior que a caixa com o detalhe aberto)
const mock = (page: Page, juizes: number, workers: number, subs: number) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const um = { ...boss.own, nanoUsd: 1_000_000_000, missing: 0, startedAt: "2026-12-14T12:05:07Z" };
    const extra = (id: number, ext: string, over: object) => ({ ...boss, id, externalId: ext, hasChildren: false, judgment: null, own: um, subtree: um, subtreeRuns: [id], ...over });
    const j = Array.from({ length: juizes }, (_, i) =>
      extra(9000 + i, `j${i}`, { name: `avaliador ${i}`, role: "judge", model: "gpt-teste", judgment: { verdict: "UPHELD", passes: 3, judgeType: "codigo", judgeTemperature: null } }));
    const w = Array.from({ length: workers }, (_, i) => extra(5000 + i, `w${i}`, { name: `tarefa ${i}`, role: null, model: "claude-teste", papel: `w${i}` }));
    const s = Array.from({ length: subs }, (_, i) => extra(7000 + i, `s${i}`, { name: `sub ${i}`, role: null, model: "claude-teste", papel: `s${i}` }));
    await route.fulfill({
      json: {
        ...tree,
        nodes: [{ ...boss, hasChildren: true }, ...j, ...w, ...s],
        edges: [
          ...j.map((n) => ({ from: n.id, to: tree.root, kind: "participated" })),
          ...w.map((n) => ({ from: tree.root, to: n.id, kind: "spawn" })),
          ...s.map((n) => ({ from: 5000, to: n.id, kind: "spawn" })),
        ],
      },
    });
  });
async function abrir(page: Page, app: any, juizes: number, workers: number, subs: number, w = 1440, h = 900) {
  await page.setViewportSize({ width: w, height: h });
  await mock(page, juizes, workers, subs);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await expect(page.getByTestId("node")).toHaveCount(1 + juizes + workers + subs);
  await page.waitForTimeout(600);
}
const box = async (l: Locator) => (await l.boundingBox())!;
const dentro = (g: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
  b.x >= g.x - 0.5 && b.y >= g.y - 0.5 && b.x + b.width <= g.x + g.width + 0.5 && b.y + b.height <= g.y + g.height + 0.5;
const matriz = (page: Page) => page.getByTestId("graph").evaluate((g) => { const m = new DOMMatrix(getComputedStyle(g.querySelector<HTMLElement>(".react-flow__viewport")!).transform); return [m.a, m.e, m.f]; });
const menorTexto = (page: Page) =>
  page.getByTestId("graph").evaluate((el) => Math.min(...[...el.querySelectorAll<HTMLElement>(".react-flow__viewport *")].filter((e) => [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize))) * new DOMMatrix(getComputedStyle(el.querySelector<HTMLElement>(".react-flow__viewport")!).transform).a);
const abrirNo = (page: Page, ext: string) => node(page, ext).click();

// F71 sobras-do-desenho (folha 5): um cartão só não passa de 0,8 (anexo M, item 4)
test("R-3: um cartão só, 1440 × 900: o zoom não passa de 0,8", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 0, 0, 0);
  // 0,8 é o teto de um cartão só; 1e-6 é a folga de ponto flutuante da matriz
  expect((await matriz(page))[0]).toBeLessThanOrEqual(0.8 + 1e-6);
});

test("R-1: a 1440x900 com o detalhe aberto num worker, o nó escolhido e o supervisor ficam inteiros na caixa, com texto de 12 px ou mais", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 3, 4, 4);
  await abrirNo(page, "w3");
  await expect(page.getByTestId("detail")).toBeVisible();
  await expect.poll(async () => {
    const g = await box(page.getByTestId("graph"));
    return [dentro(g, await box(node(page, "w3"))), dentro(g, await box(node(page, "tree-main")))];
  }).toEqual([true, true]);
  expect(await menorTexto(page)).toBeGreaterThanOrEqual(11.95);
});

test("R-2: ao fechar o detalhe, o enquadramento volta ao da abertura (mesmo transform, ±1 px)", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 3, 4, 4);
  // a abertura é o enquadramento do tamanho de agora: "Ir ao SUPERVISOR" o refaz depois que o layout assentou (a caixa muda de altura nos primeiros instantes)
  await page.getByRole("button", { name: "Ir ao SUPERVISOR", exact: true }).click();
  await page.waitForTimeout(400);
  const antes = await matriz(page);
  await abrirNo(page, "w3");
  await expect(page.getByTestId("detail")).toBeVisible();
  await expect.poll(async () => (await matriz(page)).some((v, i) => Math.abs(v - antes[i]!) > 1)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("detail")).toHaveCount(0);
  await expect.poll(async () => (await matriz(page)).every((v, i) => Math.abs(v - antes[i]!) <= 1)).toBe(true);
});

test("R-3: se todos os nós cabem com 12 px ou mais, o detalhe aberto mostra todos", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 2, 2, 0);
  await abrirNo(page, "w1");
  await expect(page.getByTestId("detail")).toBeVisible();
  await expect.poll(async () => {
    const g = await box(page.getByTestId("graph"));
    const todos = await page.getByTestId("node").all();
    return (await Promise.all(todos.map(async (n) => dentro(g, await box(n))))).filter(Boolean).length;
  }).toBe(5);
  expect(await menorTexto(page)).toBeGreaterThanOrEqual(11.95);
});

test("R-4: ao mudar o tamanho da janela, o grafo reenquadra (sem detalhe: todos os nós; com detalhe: o escolhido e o supervisor)", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 3, 4, 0);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect.poll(async () => {
    const g = await box(page.getByTestId("graph"));
    const todos = await page.getByTestId("node").all();
    return (await Promise.all(todos.map(async (n) => dentro(g, await box(n))))).filter(Boolean).length;
  }).toBe(8);
  await abrirNo(page, "w3");
  await expect(page.getByTestId("detail")).toBeVisible();
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect.poll(async () => {
    const g = await box(page.getByTestId("graph"));
    return [dentro(g, await box(node(page, "w3"))), dentro(g, await box(node(page, "tree-main")))];
  }).toEqual([true, true]);
});
