// F4c face-enxuta: face com título, papel, modelo·esforço, estado e custo; mais de 4 irmãos do mesmo papel viram grupo; texto >= 12 px na abertura.
import type { Page } from "@playwright/test";
import { expect, node, test, type App } from "./app";

const LONGO = "Revisão de um texto comprido sem atalho ".repeat(3);
const mock = (page: Page, juizes: number, workers: number) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const um = { ...boss.own, nanoUsd: 1_000_000_000, missing: 0 };
    const extra = (id: number, ext: string, over: object) => ({ ...boss, id, externalId: ext, hasChildren: false, judgment: null, own: um, subtree: um, subtreeRuns: [id], ...over });
    const j = Array.from({ length: juizes }, (_, i) =>
      extra(9000 + i, `j${i}`, { name: `${LONGO}${i}`, role: "judge", model: "gpt-teste", judgment: { verdict: i < 2 ? "REFUTED" : "UPHELD", passes: 3, judgeType: "codigo", judgeTemperature: null } }));
    const w = Array.from({ length: workers }, (_, i) => extra(5000 + i, `w${i}`, { name: `tarefa ${LONGO}${i}`, role: null, model: "claude-teste" }));
    await route.fulfill({
      json: {
        ...tree,
        nodes: [{ ...boss, hasChildren: true }, ...j, ...w],
        edges: [...j.map((n) => ({ from: n.id, to: tree.root, kind: "participated" })), ...w.map((n) => ({ from: tree.root, to: n.id, kind: "spawn" }))],
      },
    });
  });

async function abrir(page: Page, app: App, juizes: number, workers: number) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mock(page, juizes, workers);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await expect(node(page, "tree-main")).toBeVisible();
}
const grupo = (page: Page, texto: RegExp) => page.getByTestId("node-group").filter({ hasText: texto });
const caixa = async (l: ReturnType<Page["getByTestId"]>) => (await l.boundingBox())!;

test("F-1: a face mostra título, papel, modelo · esforço, estado e custo, e mais nada", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 1, 2);
  for (const id of ["tree-main", "w0", "j0"]) {
    const no = node(page, id);
    await expect(no).not.toContainText(/temperatura|contexto|especialista|veredito|passes|duração|início|tipo:|ligação/i);
    await expect(no.getByTestId("node-own-usd")).toContainText("US$");
  }
  await expect(node(page, "w0")).toContainText(/claude-teste · \S/);
  await expect(node(page, "w0")).toContainText(/conclu|andamento|ocioso|falhou|desconhecido/);
});

test("F-2: o que saiu da face do juiz continua no cartão do agente", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 1, 1);
  await node(page, "j0").hover();
  const card = page.getByTestId("agent-card");
  for (const t of ["contexto máximo", "veredito", "REFUTED", "passes", "3", "tipo", "codigo", "início", "duração"]) await expect(card).toContainText(t);
});

