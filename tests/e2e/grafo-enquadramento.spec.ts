// F4b enquadramento: sem cabeçalho repetido, controles fora dos nós e abertura sem cortar nó na borda.
import type { Page } from "@playwright/test";
import { expect, node, test, type App } from "./app";

// mock grande sintético: 8 juízes, 53 workers, 3 sub-workers e textos longos
const grande = (page: Page) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const extra = (id: number, over: object) => ({ ...boss, id, externalId: `x${id}`, hasChildren: false, judgment: null, papel: `p${id}`, ...over });
    const judges = Array.from({ length: 8 }, (_, i) =>
      extra(9000 + i, { name: "judge", role: "judge", model: "gpt-teste", judgment: { verdict: "REFUTED", passes: null, judgeType: null, judgeTemperature: null } }));
    const workers = Array.from({ length: 53 }, (_, i) => extra(5000 + i, { name: `tarefa ${i} com um texto bem longo que precisa quebrar dentro do cartão\nsegunda linha`, role: null }));
    const subs = Array.from({ length: 3 }, (_, i) => extra(7000 + i, { name: `sub ${i}`, role: null }));
    await route.fulfill({
      json: {
        ...tree,
        nodes: [boss, ...judges, ...workers, ...subs],
        edges: [
          ...judges.map((j) => ({ from: j.id, to: tree.root, kind: "participated" })),
          ...workers.map((w) => ({ from: tree.root, to: w.id, kind: "spawn" })),
          ...subs.map((s) => ({ from: 5000, to: s.id, kind: "spawn" })),
        ],
      },
    });
  });

async function abrir(page: Page, app: App, w: number, h: number) {
  await page.setViewportSize({ width: w, height: h });
  await grande(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await page.getByRole("button", { name: "Ir ao supervisor", exact: true }).click();
  await expect(page.getByTestId("node")).toHaveCount(65);
}
const box = async (l: ReturnType<Page["getByTestId"]>) => (await l.boundingBox())!;

test("Q-1: o total fica só no cabeçalho; as linhas antigas acima da caixa saíram", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 1440, 900);
  for (const id of ["graph-header", "graph-total", "graph-judges"]) await expect(page.getByTestId(id)).toHaveCount(0);
  await expect(page.getByTestId("cab-total")).toContainText("Equivalente em API");
  await expect(page.locator("main")).not.toContainText("Total (com juízes)");
  await expect(page.locator("main")).not.toContainText("Equivalente em API dos juízes");
});

for (const [w, h] of [[1920, 1080], [1440, 900]] as const) {
  test(`Q-2 ${w}x${h}: zoom, centralizar e "Ir ao supervisor" ficam na tira do topo da caixa, sem cobrir nó`, async ({ page, start }) => {
    const app = await start();
    await abrir(page, app, w, h);
    const barra = page.getByTestId("graph-controls");
    for (const nome of ["Aproximar", "Afastar", "Centralizar tudo", "Ir ao supervisor"]) await expect(barra.getByRole("button", { name: nome, exact: true })).toBeVisible();
    const b = await box(barra);
    const g = await box(page.getByTestId("graph"));
    // F5d: dentro da caixa, no canto superior esquerdo, e nunca sobre um nó
    expect(b.x >= g.x && b.y >= g.y && b.x + b.width <= g.x + g.width && b.y + b.height <= g.y + g.height).toBe(true);
    for (const n of await page.getByTestId("node").all()) {
      const r = await box(n);
      expect(b.x + b.width <= r.x || r.x + r.width <= b.x || b.y + b.height <= r.y || r.y + r.height <= b.y).toBe(true);
    }
  });

  test(`Q-3 ${w}x${h}: abre com juízes, supervisor e 1ª fileira de workers inteiros, sem cortar nó na borda`, async ({ page, start }) => {
    const app = await start();
    await abrir(page, app, w, h);
    const graph = page.getByTestId("graph");
    await graph.scrollIntoViewIfNeeded();
    const medir = async () => {
      const g = await box(graph);
      const todos = await Promise.all((await page.getByTestId("node").all()).map(async (n) => ({ id: (await n.getAttribute("data-external-id"))!, b: await box(n) })));
      const dentro = (b: any) => b.x >= g.x && b.x + b.width <= g.x + g.width && b.y >= g.y && b.y + b.height <= g.y + g.height;
      // nó que aparece na horizontal aparece inteiro nela
      const cortados = todos.filter(({ b }) => b.x < g.x + g.width && b.x + b.width > g.x && (b.x < g.x || b.x + b.width > g.x + g.width)).map((n) => n.id);
      const linha = (prefixo: string) => {
        const l = todos.filter((n) => n.id.startsWith(prefixo));
        const y = Math.min(...l.map((n) => n.b.y));
        return l.filter((n) => Math.abs(n.b.y - y) < 2);
      };
      const fora = [...todos.filter((n) => n.id === "tree-main" || n.id.startsWith("x9")), ...linha("x5")].filter((n) => !dentro(n.b)).map((n) => n.id);
      return { cortados, fora, largura: todos.find((n) => n.id === "tree-main")!.b.width };
    };
    await expect.poll(async () => { const m = await medir(); return [m.cortados, m.fora]; }).toEqual([[], []]);
    expect((await medir()).largura).toBeGreaterThanOrEqual(104);
    await page.getByRole("button", { name: "Ir ao supervisor", exact: true }).click();
    await expect.poll(async () => (await medir()).fora).toEqual([]);
    await expect(node(page, "tree-main")).toBeVisible();
  });
}
