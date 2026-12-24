// F5c grupo-lista: o grupo não expande no grafo; clique, Enter ou toque abre a lista no painel de detalhe.
import type { Page } from "@playwright/test";
import { expect, node, recolher, test } from "./app";

// árvore sintética: `juizes` juízes (os dois primeiros REFUTED, o resto UPHELD) e `workers` workers, 1 US$ cada
const mock = (page: Page, juizes: number, workers: number) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const um = { ...boss.own, nanoUsd: 1_000_000_000, missing: 0, startedAt: "2026-12-14T12:05:07Z" };
    const extra = (id: number, ext: string, over: object) => ({ ...boss, id, externalId: ext, hasChildren: false, judgment: null, own: um, subtree: um, subtreeRuns: [id], ...over });
    const j = Array.from({ length: juizes }, (_, i) =>
      extra(9000 + i, `j${i}`, { name: `avaliador ${i}`, role: "judge", model: "gpt-teste", judgment: { verdict: i >= juizes - 2 ? "REFUTED" : "UPHELD", passes: 3, judgeType: "codigo", judgeTemperature: null } }));
    const w = Array.from({ length: workers }, (_, i) => extra(5000 + i, `w${i}`, { name: `tarefa ${i}`, role: null, model: "claude-teste" }));
    await route.fulfill({
      json: {
        ...tree,
        nodes: [{ ...boss, hasChildren: true }, ...j, ...w],
        edges: [...j.map((n) => ({ from: n.id, to: tree.root, kind: "participated" })), ...w.map((n) => ({ from: tree.root, to: n.id, kind: "spawn" }))],
      },
    });
  });
async function abrir(page: Page, app: any, juizes: number, workers: number, w = 1440) {
  await page.setViewportSize({ width: w, height: 900 });
  await mock(page, juizes, workers);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  if (w < 900) await page.getByRole("button", { name: "Abrir o grafo", exact: true }).click();
  await expect(node(page, "tree-main")).toBeVisible();
  await recolher(page); // F9a: o contêiner dos workers abre aberto; estes testes medem o grupo recolhido
}
const grupo = (page: Page, texto: RegExp) => page.getByTestId("node-group").filter({ hasText: texto });
const linhas = (page: Page) => page.getByTestId("grupo-linha");
/** transform do viewport e posição de cada nó */
const estado = (page: Page) =>
  page.getByTestId("graph").evaluate((g) => ({
    transform: getComputedStyle(g.querySelector<HTMLElement>(".react-flow__viewport")!).transform,
    nos: [...g.querySelectorAll<HTMLElement>(".react-flow__node")].map((n) => `${n.dataset.id}@${n.style.transform}`).sort(),
  }));

test("G-1: clicar no grupo de 8 juízes abre uma lista de 8 linhas no painel, REFUTED primeiro", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 8, 2);
  await expect(grupo(page, /juízes/)).toContainText("Ver os 8");
  await expect(grupo(page, /juízes/)).not.toContainText("Expandir");
  await grupo(page, /juízes/).click();
  await expect(page.getByTestId("grupo-lista")).toBeVisible();
  await expect(linhas(page)).toHaveCount(8);
  const textos = await linhas(page).allInnerTexts();
  expect(textos[0]).toContain("REFUTED");
  expect(textos[1]).toContain("REFUTED");
  expect(textos[2]).toContain("UPHELD");
  for (const t of textos) for (const parte of [/gpt-teste/, /\d\d:\d\d/, /US\$\s*1,00/]) expect(t).toMatch(parte);
  // a lista é a terceira zona: à direita do grafo
  const [g, d] = [(await page.getByTestId("graph").boundingBox())!, (await page.getByTestId("detail").boundingBox())!];
  expect(d.x).toBeGreaterThanOrEqual(g.x + g.width - 1);
});

test("G-2: abrir o grupo não muda o zoom nem a posição de nenhum nó, e o texto segue com 12 px ou mais", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 8, 6);
  await expect(page.getByTestId("node-group")).toHaveCount(2);
  const antes = await estado(page);
  await grupo(page, /juízes/).click();
  await expect(linhas(page)).toHaveCount(8);
  await page.waitForTimeout(500);
  expect(await estado(page)).toEqual(antes);
  const menor = await page.getByTestId("graph").evaluate((g) => Math.min(...[...g.querySelectorAll<HTMLElement>(".react-flow__viewport *")].filter((e) => [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize))) * new DOMMatrix(getComputedStyle(g.querySelector<HTMLElement>(".react-flow__viewport")!).transform).a);
  expect(menor).toBeGreaterThanOrEqual(11.95);
});

test("G-3: Esc fecha o painel e devolve o foco ao nó do grupo", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 8, 2);
  const no = page.locator(".react-flow__node").filter({ has: grupo(page, /juízes/) });
  await no.focus();
  await page.keyboard.press("Enter");
  await expect(linhas(page)).toHaveCount(8);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("detail")).toHaveCount(0);
  await expect(no).toBeFocused();
});

test("G-4: clicar numa linha abre o agente, com Voltar ao grupo que devolve a lista", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 2, 6);
  await grupo(page, /workers/).click();
  await expect(linhas(page)).toHaveCount(6);
  await page.locator('[data-testid="grupo-linha"][data-external-id="w3"] button').click();
  await expect(page.getByTestId("agent-card")).toBeVisible();
  await expect(page.getByTestId("detail")).toContainText("tarefa 3");
  await page.getByRole("button", { name: "Voltar ao grupo" }).click();
  await expect(linhas(page)).toHaveCount(6);
  await expect(page.getByTestId("agent-card")).toHaveCount(0);
});

test("G-4b: com um agente do grupo aberto, clicar no grupo de novo mostra a lista", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 2, 6);
  await grupo(page, /workers/).click();
  await page.locator('[data-testid="grupo-linha"][data-external-id="w1"] button').click();
  await expect(page.getByTestId("agent-card")).toBeVisible();
  await grupo(page, /workers/).click();
  await expect(linhas(page)).toHaveCount(6);
});

test("G-5: 35 workers: 30 linhas visíveis e 'Mais 5 itens' recolhido", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 2, 35);
  await grupo(page, /workers/).click();
  await expect(page.getByTestId("grupo-lista").getByTestId("grupo-linha")).toHaveCount(30);
  const mais = page.getByTestId("detail").locator("details").filter({ hasText: "Mais 5 itens" });
  await expect(mais).toHaveCount(1);
  expect(await mais.evaluate((d: HTMLDetailsElement) => d.open)).toBe(false);
  await expect(linhas(page)).toHaveCount(35);
});

test.describe("toque a 390 px", () => {
  test.use({ hasTouch: true });
  test("G-6: um toque no grupo abre a lista na folha inferior", async ({ page, start }) => {
    const app = await start();
    await abrir(page, app, 8, 2, 390);
    await page.getByRole("button", { name: "Mais", exact: true }).click();
    await page.getByRole("button", { name: "Centralizar tudo", exact: true }).click();
    await grupo(page, /juízes/).tap();
    const folha = page.getByRole("dialog");
    await expect(folha).toBeVisible();
    await expect(folha.getByTestId("grupo-linha")).toHaveCount(8);
  });
});

test("G-7: o ícone de cada linha acompanha o veredito (REFUTED ✕, UPHELD ✓) e a lista não tem marcadores", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 8, 2);
  await grupo(page, /juízes/).click();
  await expect(linhas(page)).toHaveCount(8);
  const pares = await linhas(page).evaluateAll((ls) => ls.map((l) => [l.querySelector('[data-testid="grupo-icone"]')?.textContent, l.textContent?.includes("REFUTED") ? "REFUTED" : "UPHELD"]));
  expect(pares).toEqual([["✕", "REFUTED"], ["✕", "REFUTED"], ...Array.from({ length: 6 }, () => ["✓", "UPHELD"])]);
  expect(await page.getByTestId("grupo-lista").evaluate((ul) => getComputedStyle(ul).listStyleType)).toBe("none");
});
