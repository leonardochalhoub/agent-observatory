// F4c face-enxuta: face com título, papel, modelo·esforço, estado e custo; mais de 4 irmãos do mesmo papel viram grupo; texto >= 12 px na abertura.
import type { Page } from "@playwright/test";
import { expect, node, recolher, test, type App } from "./app";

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
  await recolher(page); // F9a: o contêiner dos workers abre aberto; estes testes medem o grupo recolhido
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
  await expect(node(page, "w0")).toContainText(/Concluído|Em andamento|Ocioso|Com erro|Sem resultado|Criado|Esperando WORKER|Sem sinal/);
});

test("F-2: o que saiu da face do juiz continua no cartão do agente", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 1, 1);
  await node(page, "j0").click();
  const card = page.getByTestId("agent-card");
  for (const t of ["contexto máximo", "veredito", "REFUTED", "passes", "3", "tipo", "codigo", "início", "duração"]) await expect(card).toContainText(t);
});

test("F-3: 8 juízes viram um grupo acima do supervisor, com contagem, vereditos e custo somado; o clique abre a lista no painel", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 8, 2);
  const g = grupo(page, /JUÍZES/);
  await expect(g).toHaveCount(1);
  await expect(g).toContainText("8 JUÍZES · 6 aceitos · 2 refutados");
  await expect(g).toContainText("8,00");
  await expect(page.locator('[data-testid="node"][data-external-id^="j"]')).toHaveCount(0);
  const [gb, sb] = [await caixa(g), await caixa(node(page, "tree-main"))];
  expect(gb.y + gb.height).toBeLessThan(sb.y);
  await g.click();
  await expect(page.getByTestId("grupo-lista")).toBeVisible();
  await expect(page.getByTestId("grupo-linha")).toHaveCount(8);
  // o grupo não expande no grafo
  await expect(page.locator('[data-testid="node"][data-external-id^="j"]')).toHaveCount(0);
  await expect(g).toHaveCount(1);
});

test("F-4: o grupo abre a lista com Enter", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 2, 6);
  const g = grupo(page, /WORKERS/);
  await expect(g).toContainText("6 WORKERS");
  await expect(g).toContainText("6,00");
  await page.locator(".react-flow__node").filter({ has: g }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("grupo-linha")).toHaveCount(6);
});

test("F-5: até 4 irmãos não há grupo", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 4, 4);
  await expect(page.locator('[data-testid="node"][data-external-id^="j"]')).toHaveCount(4);
  await expect(page.getByTestId("node-group")).toHaveCount(0);
});

test.describe("toque", () => {
  test.use({ hasTouch: true });
  test("F-7: um toque abre a lista do grupo", async ({ page, start }) => {
    const app = await start();
    await abrir(page, app, 8, 2);
    await grupo(page, /JUÍZES/).tap();
    await expect(page.getByTestId("grupo-linha")).toHaveCount(8);
  });
});

test("F-6: na abertura com 8 juízes e 53 workers nenhum texto do grafo fica abaixo de 12 px na tela", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 8, 53);
  await expect(grupo(page, /WORKERS/)).toContainText("53 WORKERS");
  await expect
    .poll(() =>
      page.getByTestId("graph").evaluate((g) => {
        const zoom = new DOMMatrix(getComputedStyle(g.querySelector<HTMLElement>(".react-flow__viewport")!).transform).a;
        const ruins: string[] = [];
        for (const e of g.querySelectorAll<HTMLElement>(".react-flow__viewport *")) {
          if (e.closest(".sr-only, .react-flow__handle") || ![...e.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim())) continue;
          const px = parseFloat(getComputedStyle(e).fontSize) * zoom;
          if (px < 11.95) ruins.push(`${e.textContent!.trim().slice(0, 20)} ${px.toFixed(1)}`);
        }
        return ruins;
      }),
    )
    .toEqual([]);
});

test("F-8: na abertura a 1440x900 os sub-workers aparecem sem rolar quando cabem", async ({ page, start }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await expect(node(page, "agent-tree-neto")).toBeVisible();
  const g = (await page.getByTestId("graph").boundingBox())!;
  await expect.poll(async () => {
    const n = (await node(page, "agent-tree-neto").boundingBox())!;
    return n.y + n.height - (g.y + g.height);
  }).toBeLessThanOrEqual(1);
});
