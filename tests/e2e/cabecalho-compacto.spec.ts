// F5d cabecalho-compacto: cabeçalho de até 120 px e o grafo inteiro a 1280x720 (juízes, supervisor e workers).
import type { Locator, Page } from "@playwright/test";
import { expect, node, test } from "./app";

// árvore sintética: 3 juízes, 4 workers e, se pedido, 3 sub-workers do primeiro worker
const mock = (page: Page, subs = 0) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const um = { ...boss.own, nanoUsd: 1_000_000_000, missing: 0, startedAt: "2026-12-14T12:05:07Z" };
    const extra = (id: number, ext: string, over: object) => ({ ...boss, id, externalId: ext, hasChildren: false, judgment: null, own: um, subtree: um, subtreeRuns: [id], ...over });
    const j = Array.from({ length: 3 }, (_, i) =>
      extra(9000 + i, `j${i}`, { name: `avaliador ${i}`, role: "judge", model: "gpt-teste", judgment: { verdict: "UPHELD", passes: 3, judgeType: "codigo", judgeTemperature: null } }));
    const w = Array.from({ length: 4 }, (_, i) => extra(5000 + i, `w${i}`, { name: `tarefa ${i}`, role: null, model: "claude-teste", papel: `w${i}` }));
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
async function abrir(page: Page, app: any, subs = 0) {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mock(page, subs);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await expect(node(page, "tree-main")).toBeVisible();
  await expect(page.getByTestId("node")).toHaveCount(8 + subs);
  await page.waitForTimeout(600);
}
const box = async (l: Locator) => (await l.boundingBox())!;
const nos = (page: Page) => page.getByTestId("node").all().then((a) => Promise.all(a.map(box)));
const dentro = (g: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
  b.x >= g.x - 0.5 && b.y >= g.y - 0.5 && b.x + b.width <= g.x + g.width + 0.5 && b.y + b.height <= g.y + g.height + 0.5;
const cruza = (a: any, b: any) => !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);

test("K-1: o cabeçalho tem até 120 px; linha 1 com título e abas; linha 2 com projeto, data, duração, contagens, total e ao vivo; sem o título da seção", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app);
  await expect(page.getByText("Arquitetura da execução")).toHaveCount(0);
  const c = page.getByTestId("run-cabecalho");
  const cb = await box(c);
  expect(cb.height).toBeLessThanOrEqual(120);
  const centro = async (l: Locator) => {
    const b = await box(l);
    return b.y + b.height / 2;
  };
  const linha1 = [await centro(c.getByTestId("cab-titulo")), await centro(c.getByRole("tablist"))];
  expect(Math.max(...linha1) - Math.min(...linha1)).toBeLessThanOrEqual(12);
  for (const t of ["cab-projeto", "cab-tempo", "cab-contagem", "cab-total"]) {
    const l = c.getByTestId(t);
    await expect(l, t).toBeVisible();
    const b = await box(l);
    expect(dentro(cb, b), `${t} dentro do cabeçalho`).toBe(true);
    expect(await centro(l), `${t} na linha 2`).toBeGreaterThan(Math.max(...linha1) + 8);
  }
  // F6b ao-vivo-titulo: o estado sobe para a linha do título (linha 1), dentro do cabeçalho
  const estado = c.locator(".ao-vivo");
  await expect(estado).toBeVisible();
  expect(dentro(cb, await box(estado)), "estado dentro do cabeçalho").toBe(true);
  expect(Math.abs((await centro(estado)) - Math.min(...linha1)), "estado na linha 1").toBeLessThanOrEqual(12);
  await expect(estado.locator(".ao-pilula")).toContainText("Ao vivo");
});

test("K-2: o topo da caixa do grafo fica em y ≤ 180 e a caixa vai até o fim da janela, com pelo menos 440 px", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app);
  const g = await box(page.getByTestId("graph"));
  expect(g.y).toBeLessThanOrEqual(180);
  expect(g.height).toBeGreaterThanOrEqual(440);
  expect(g.y + g.height).toBeLessThanOrEqual(720.5);
  expect(g.y + g.height).toBeGreaterThanOrEqual(715);
});

test("K-3: todos os nós ficam inteiros dentro da caixa e da janela, sem rolar, sem se cruzar e com texto de 12 px ou mais", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app);
  const g = await box(page.getByTestId("graph"));
  const janela = { x: 0, y: 0, width: 1280, height: 720 };
  const todos = await nos(page);
  expect(todos).toHaveLength(8);
  for (const b of todos) {
    expect(dentro(g, b), "dentro da caixa").toBe(true);
    expect(dentro(janela, b), "dentro da janela").toBe(true);
  }
  for (const [i, a] of todos.entries()) for (const b of todos.slice(i + 1)) expect(cruza(a, b)).toBe(false);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const menor = await page.getByTestId("graph").evaluate((el) => Math.min(...[...el.querySelectorAll<HTMLElement>(".react-flow__viewport *")].filter((e) => [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize))) * new DOMMatrix(getComputedStyle(el.querySelector<HTMLElement>(".react-flow__viewport")!).transform).a);
  expect(menor).toBeGreaterThanOrEqual(11.95);
});

test("K-4: zoom e centralizar ficam no canto superior esquerdo da caixa, a legenda no inferior esquerdo, e nenhum cobre um nó", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app);
  const g = await box(page.getByTestId("graph"));
  const barra = page.getByTestId("graph-controls");
  for (const nome of ["Aproximar", "Afastar", "Centralizar tudo", "Ir ao SUPERVISOR"]) await expect(barra.getByRole("button", { name: nome, exact: true })).toBeVisible();
  const b = await box(barra);
  const l = await box(page.getByTestId("graph-legend"));
  expect(dentro(g, b) && dentro(g, l)).toBe(true);
  expect(b.x - g.x).toBeLessThanOrEqual(24);
  expect(b.y - g.y).toBeLessThanOrEqual(24);
  expect(l.x - g.x).toBeLessThanOrEqual(24);
  expect(g.y + g.height - (l.y + l.height)).toBeLessThanOrEqual(24);
  for (const n of await nos(page)) {
    expect(cruza(b, n), "controles sobre nó").toBe(false);
    expect(cruza(l, n), "legenda sobre nó").toBe(false);
  }
});

test("K-5: a nota 'é ≈, não é cobrança' vira dica no custo (title e texto acessível) e sai de cima do grafo", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app);
  const c = page.getByTestId("run-cabecalho");
  await expect(c.getByTestId("cab-total")).toHaveAttribute("title", /não é cobrança/);
  // o outro .sr-only do cabeçalho é a fala do "Ao vivo"
  await expect(c.locator('.sr-only:not([role="status"])')).toContainText("não é cobrança");
  await expect(page.getByTestId("graph")).not.toContainText("não é cobrança");
  await expect(page.locator("main > .card, .zona-centro > .muted")).toHaveCount(0);
});

test("K-6: com sub-workers a abertura fica centrada no supervisor, com os juízes e o supervisor inteiros na caixa", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 3);
  const g = await box(page.getByTestId("graph"));
  const boss = await box(node(page, "tree-main"));
  expect(dentro(g, boss)).toBe(true);
  expect(Math.abs(boss.x + boss.width / 2 - (g.x + g.width / 2))).toBeLessThan(6);
  for (const id of ["j0", "j1", "j2"]) expect(dentro(g, await box(node(page, id))), id).toBe(true);
  const menor = await page.getByTestId("graph").evaluate((el) => new DOMMatrix(getComputedStyle(el.querySelector<HTMLElement>(".react-flow__viewport")!).transform).a);
  expect(menor * 17.5).toBeGreaterThanOrEqual(11.95);
});
