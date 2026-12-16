// F4c arvore-390-ordem: supervisor primeiro; juízes e workers em grupos recolhíveis; sub-workers recuados.
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";

const mock = (page: Page, juizes: number) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const extra = (id: number, ext: string, over: object) => ({ ...boss, id, externalId: ext, hasChildren: false, judgment: null, ...over });
    const j = Array.from({ length: juizes }, (_, i) =>
      extra(9000 + i, `j${i}`, { name: `juiz ${i}`, role: "judge", judgment: { verdict: "UPHELD", passes: 1, judgeType: "codigo", judgeTemperature: null } }));
    const w = Array.from({ length: 3 }, (_, i) => extra(5000 + i, `w${i}`, { name: `tarefa ${i} com um texto bem comprido para quebrar a linha`, role: null }));
    const s = extra(7000, "s0", { name: "sub", role: null });
    await route.fulfill({
      json: {
        ...tree,
        nodes: [boss, ...j, ...w, s],
        edges: [...j.map((n) => ({ from: n.id, to: tree.root, kind: "participated" })), ...w.map((n) => ({ from: tree.root, to: n.id, kind: "spawn" })), { from: 5000, to: 7000, kind: "spawn" }],
      },
    });
  });

async function abrir(page: Page, app: App, juizes: number) {
  await page.setViewportSize({ width: 390, height: 844 });
  await mock(page, juizes);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await expect(page.getByTestId("tree-item").first()).toBeAttached();
}
const grupo = (page: Page, nome: string) => page.getByTestId("graph-tree").locator("details").filter({ has: page.locator("summary", { hasText: nome }) });

test("O-1: a árvore começa no supervisor, depois 'Juízes (8)' e 'Workers (4)'", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 8);
  await expect(page.getByTestId("tree-item").first()).toHaveAttribute("data-tree-id", "tree-main");
  await expect(page.getByTestId("graph-tree").locator("summary")).toHaveText(["Juízes (8)", "Workers (4)"]);
  await expect(grupo(page, "Juízes (8)").getByTestId("tree-item")).toHaveCount(8);
  await expect(grupo(page, "Workers (4)").getByTestId("tree-item")).toHaveCount(4);
});

test("O-2: os grupos abrem expandidos, recolhem com um toque e o sub-worker fica recuado sob o worker", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 8);
  const x = async (id: string) => (await page.locator(`[data-tree-id="${id}"] [data-testid="tree-nome"]`).boundingBox())!.x;
  expect(await x("w0")).toBeGreaterThan(await x("tree-main"));
  expect(await x("s0")).toBeGreaterThan(await x("w0"));
  await page.locator("summary", { hasText: "Juízes (8)" }).click();
  await expect(page.locator('[data-tree-id="j0"]')).toBeHidden();
  await expect(page.locator('[data-tree-id="w0"]')).toBeVisible();
});

test("O-3: sem juízes não há grupo de juízes", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 0);
  await expect(page.getByTestId("graph-tree").locator("summary")).toHaveText(["Workers (4)"]);
});
