// F5c arestas-legenda: nenhum texto nas arestas; uma legenda única com a amostra de cada traço, dentro da caixa do grafo.
import type { Page } from "@playwright/test";
import { expect, openRun, test, type App } from "./app";

const ROTULO: Record<string, string> = { spawn: "delegou", handoff: "passou a tarefa", participated: "participou", evaluation: "avaliação" };

/** acrescenta um juiz ligado por "evaluation" ao supervisor da execução */
const comAvaliacao = (page: Page, app: App) =>
  page.route(`**/api/runs/${app.runId("tree-main")}/tree`, async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const j = { ...boss, id: 9100, externalId: "jx", name: "avaliador", role: "judge", model: "gpt-teste", hasChildren: false, subtreeRuns: [9100], judgment: { verdict: "UPHELD", passes: 3, judgeType: "codigo", judgeTemperature: null } };
    await route.fulfill({ json: { ...tree, nodes: [...tree.nodes, j], edges: [...tree.edges, { from: 9100, to: tree.root, kind: "evaluation" }] } });
  });
const itens = (page: Page) => page.getByTestId("legenda-item");
const kinds = (page: Page) => itens(page).evaluateAll((ls) => ls.map((l) => l.getAttribute("data-kind")));
const traco = (page: Page) => itens(page).evaluateAll((ls) => ls.map((l) => getComputedStyle(l.querySelector("line")!).strokeDasharray));

test("R-1: nenhuma aresta tem texto, nem 'delegou' nem 'avalia'", async ({ page, start }) => {
  const app = await start();
  await comAvaliacao(page, app);
  await openRun(page, app, "tree-main");
  await expect(page.getByTestId("edge")).not.toHaveCount(0);
  const textos = await page.locator(".react-flow__edge, .react-flow__edgelabel-renderer").evaluateAll((es) => es.map((e) => (e.textContent ?? "").trim()).filter(Boolean));
  expect(textos).toEqual([]);
  await expect(page.getByText(/Linha cheia: delegou/)).toHaveCount(0);
});

test("R-2: o tipo da ligação vai no aria-label da aresta", async ({ page, start }) => {
  const app = await start();
  await comAvaliacao(page, app);
  await openRun(page, app, "tree-main");
  const pares = await page.getByTestId("edge").evaluateAll((es) => es.map((e) => `${e.getAttribute("data-kind")}=${e.getAttribute("aria-label")}`));
  expect(pares.length).toBeGreaterThan(0);
  for (const p of pares) {
    const [kind, label] = p.split("=");
    expect(label, p).toBe(ROTULO[kind!]);
  }
  expect(pares).toContain("evaluation=avaliação");
});

test("R-3: a legenda lista só os tipos presentes, cada um com um stroke-dasharray diferente", async ({ page, start }) => {
  const app = await start();
  await comAvaliacao(page, app);
  await openRun(page, app, "tree-main");
  expect(await kinds(page)).toEqual(["spawn", "retorno", "evaluation"]);
  const tracos = await traco(page);
  expect(new Set(tracos).size).toBe(tracos.length);
  // handoff e participação só quando a execução os tem
  await openRun(page, app, "tree-bot-a");
  expect(await kinds(page)).toEqual(["spawn", "retorno", "handoff"]);
  await openRun(page, app, "codex-exec");
  expect(await kinds(page)).toEqual(["participated"]);
});

test("R-4: a amostra da legenda é o traço da aresta", async ({ page, start }) => {
  const app = await start();
  await comAvaliacao(page, app);
  await openRun(page, app, "tree-main");
  const legenda = Object.fromEntries(await itens(page).evaluateAll((ls) => ls.map((l) => [l.getAttribute("data-kind"), getComputedStyle(l.querySelector("line")!).strokeDasharray])));
  const arestas = await page.getByTestId("edge").evaluateAll((es) => es.map((e) => [e.getAttribute("data-kind"), [...e.querySelectorAll("path.react-flow__edge-path")].map((p) => getComputedStyle(p).strokeDasharray)] as const));
  for (const [kind, tracos] of arestas) {
    if (kind === "spawn") expect(tracos).toEqual([legenda.spawn, legenda.retorno]);
    else expect(tracos, kind!).toEqual([legenda[kind!]]);
  }
});

for (const w of [1440, 390])
  test(`R-5 a ${w} px: a legenda fica dentro da caixa, no canto inferior esquerdo, sem cruzar nenhum nó`, async ({ page, start }) => {
    const app: App = await start();
    await page.setViewportSize({ width: w, height: 900 });
    await comAvaliacao(page, app);
    await openRun(page, app, "tree-main");
    const legenda = (await page.getByTestId("graph-legend").boundingBox())!;
    const g = (await page.getByTestId("graph").boundingBox())!;
    expect(legenda.x).toBeGreaterThanOrEqual(g.x);
    expect(legenda.x + legenda.width).toBeLessThanOrEqual(g.x + g.width + 1);
    expect(legenda.y + legenda.height).toBeLessThanOrEqual(g.y + g.height + 1);
    expect(legenda.x - g.x).toBeLessThan(40);
    expect(g.y + g.height - (legenda.y + legenda.height)).toBeLessThan(40);
    // o nó é recortado pela área do React Flow (.grafo-area, a caixa menos a legenda): o que passa dela não é pintado
    const a = (await page.locator(".grafo-area").boundingBox())!;
    for (const n of await page.locator(".react-flow__node").all()) {
      const r = (await n.boundingBox())!;
      const [x, y] = [Math.max(r.x, a.x), Math.max(r.y, a.y)];
      const b = { x, y, width: Math.min(r.x + r.width, a.x + a.width) - x, height: Math.min(r.y + r.height, a.y + a.height) - y };
      if (b.width <= 0 || b.height <= 0) continue;
      expect(legenda.x < b.x + b.width && b.x < legenda.x + legenda.width && legenda.y < b.y + b.height && b.y < legenda.y + legenda.height, `nó ${await n.getAttribute("data-id")}`).toBe(false);
    }
  });
