// F6e grupo-como-lista: as linhas do grupo de juízes são linhas de lista (ícone do veredito, texto, hora, custo e chevron,
// alinhados à esquerda, sem fundo de botão, com hover e foco visíveis), não botões cinza com texto centralizado.
import type { Page } from "@playwright/test";
import { expect, node, test } from "./app";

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
}
const linhas = (page: Page) => page.getByTestId("grupo-linha");
const botao = (page: Page, i: number) => linhas(page).nth(i).locator("button");
async function comGrupo(page: Page, app: any) {
  await abrir(page, app, 8, 2);
  await page.getByTestId("node-group").filter({ hasText: /juízes/ }).click();
  await expect(linhas(page)).toHaveCount(8);
  await page.mouse.move(0, 0);
}
const TRANSPARENTE = /^(rgba\(0, 0, 0, 0\)|transparent)$/;

test("GL-1: toda linha do grupo tem texto à esquerda, fundo transparente em repouso e altura de 44 px ou menos", async ({ page, start }) => {
  const app = await start();
  await comGrupo(page, app);
  const m = await linhas(page).evaluateAll((es) => es.map((li) => {
    const b = li.querySelector("button")!;
    const cs = getComputedStyle(b);
    return { align: cs.textAlign, fundo: cs.backgroundColor, altura: Math.round(li.getBoundingClientRect().height), alturaBotao: Math.round(b.getBoundingClientRect().height) };
  }));
  expect(m.length).toBe(8);
  for (const x of m) {
    expect(["left", "start"], `text-align ${x.align}`).toContain(x.align);
    expect(x.fundo, "fundo em repouso").toMatch(TRANSPARENTE);
    expect(x.altura, `altura da linha ${x.altura}`).toBeLessThanOrEqual(44);
    expect(x.alturaBotao, `altura do botão ${x.alturaBotao}`).toBeLessThanOrEqual(44);
  }
});

test("GL-2: cada linha tem ícone do veredito, hora, custo e chevron, e o ícone confere com o veredito", async ({ page, start }) => {
  const app = await start();
  await comGrupo(page, app);
  for (let i = 0; i < 8; i++) {
    const l = linhas(page).nth(i);
    await expect(l.getByTestId("grupo-icone"), `ícone ${i}`).toHaveText(i < 2 ? "✕" : "✓");
    await expect(l.getByTestId("grupo-hora"), `hora ${i}`).toHaveText(/\d\d:\d\d/);
    await expect(l.getByTestId("grupo-custo"), `custo ${i}`).toHaveText(/US\$\s*1,00/);
    await expect(l.getByTestId("grupo-chevron"), `chevron ${i}`).toBeVisible();
    await expect(l.getByTestId("grupo-chevron")).toHaveAttribute("aria-hidden", "true");
  }
});

test("GL-3: Enter numa linha abre o detalhe do juiz, e o nome acessível da linha traz o veredito", async ({ page, start }) => {
  const app = await start();
  await comGrupo(page, app);
  await expect(page.getByRole("button", { name: /REFUTED/ })).toHaveCount(2);
  await expect(page.getByRole("button", { name: /UPHELD/ })).toHaveCount(6);
  await botao(page, 3).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("agent-card")).toBeVisible();
  await expect(page.getByTestId("detail-voltar-grupo")).toBeVisible();
});

test("GL-4: o hover e o foco do teclado deixam a linha visível (fundo no hover, anel de 2 px no foco)", async ({ page, start }) => {
  const app = await start();
  await comGrupo(page, app);
  const caixa = (await linhas(page).nth(2).boundingBox())!;
  await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  const fundoHover = await botao(page, 2).evaluate((b) => getComputedStyle(b).backgroundColor);
  expect(fundoHover, "fundo no hover").not.toMatch(TRANSPARENTE);
  await page.mouse.move(0, 0);
  await page.keyboard.press("Tab"); // a última entrada passa a ser o teclado: o foco por script mostra :focus-visible
  await botao(page, 4).focus();
  const anel = await botao(page, 4).evaluate((b) => { const cs = getComputedStyle(b); return cs.outlineStyle === "none" ? 0 : parseFloat(cs.outlineWidth); });
  expect(anel, "anel de foco").toBeGreaterThanOrEqual(2);
});
