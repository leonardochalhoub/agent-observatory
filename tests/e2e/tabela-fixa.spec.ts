// F5b tabela-fixa: cabeçalho e primeira coluna fixos, rolagem só dentro da tabela, números à direita, foco na linha, selo >200k em warn.
// Dados fictícios: a árvore da fixture com 40 agentes clonados, só para a tabela ter o que rolar.
import { expect, openRun, test } from "./app";
import type { Page } from "@playwright/test";

async function abre(page: Page, app: any, ate200k = false) {
  const id = app.runId("sup-main");
  await page.route(`**/api/runs/${id}/tree`, async (route) => {
    const body = await (await route.fetch()).json();
    const molde = body.nodes[body.nodes.length - 1];
    const extra = Array.from({ length: 40 }, (_, i) => ({ ...molde, id: 90_000 + i, maxContext: ate200k && i === 0 ? 250_000 : molde.maxContext }));
    await route.fulfill({ json: { ...body, nodes: [...body.nodes, ...extra] } });
  });
  await openRun(page, app, "sup-main");
  await page.getByTestId("tab-tabela").click();
  await expect(page.getByTestId("tabela-rolagem")).toBeVisible();
}

for (const largura of [1440, 390]) {
  test(`TF-1: a ${largura} px, ao rolar a tabela o cabeçalho e a primeira coluna ficam visíveis e a página não rola`, async ({ browser, start }) => {
    const app = await start();
    const context = await browser.newContext({ viewport: { width: largura, height: 800 } });
    const page = await context.newPage();
    await abre(page, app);
    const caixa = page.getByTestId("tabela-rolagem");
    const rolou = await caixa.evaluate((el) => {
      el.scrollTop = 400;
      el.scrollLeft = 300;
      return { top: el.scrollTop, left: el.scrollLeft };
    });
    expect(rolou.top, "rola na vertical dentro da tabela").toBeGreaterThan(0);
    expect(rolou.left, "rola na horizontal dentro da tabela").toBeGreaterThan(0);
    const m = await caixa.evaluate((el) => {
      const c = el.getBoundingClientRect();
      const th = el.querySelector("thead th")!.getBoundingClientRect();
      const col = el.querySelector("tbody tr td")!.getBoundingClientRect();
      return { topoTh: th.top - c.top, esqCol: col.left - c.left, scrollY: window.scrollY, scrollX: window.scrollX, largura: document.documentElement.scrollWidth, janela: window.innerWidth };
    });
    expect(Math.abs(m.topoTh), "cabeçalho colado no topo da tabela").toBeLessThanOrEqual(2);
    expect(Math.abs(m.esqCol), "primeira coluna colada à esquerda da tabela").toBeLessThanOrEqual(2);
    expect(m.scrollY).toBe(0);
    expect(m.scrollX).toBe(0);
    expect(m.largura).toBeLessThanOrEqual(m.janela);
    await context.close();
  });
}

test("TF-2: números alinhados à direita e tabulares; o selo >200k usa a cor warn e leva texto", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, true);
  for (const coluna of ["entrada", "saida", "total", "cacheEscrita", "cacheLeitura", "custo", "contexto", "duracao"]) {
    const css = await page.locator(`tbody td[data-coluna="${coluna}"]`).first().evaluate((el) => ({ a: getComputedStyle(el).textAlign, n: getComputedStyle(el).fontVariantNumeric }));
    expect(css.a, coluna).toMatch(/right|end/);
    expect(css.n, coluna).toContain("tabular-nums");
  }
  const selo = page.getByTestId("tabela-rolagem").getByText(">200k").first();
  await expect(selo).toBeVisible();
  const [cor, esperada] = await selo.evaluate((el) => {
    const p = document.createElement("i");
    p.style.color = "var(--color-warn)";
    document.body.append(p);
    const w = getComputedStyle(p).color;
    p.remove();
    return [getComputedStyle(el).color, w];
  });
  expect(cor).toBe(esperada);
});

test("TF-3: a linha em foco mostra anel de 2 px e Enter abre o detalhe", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const linha = page.locator("tbody tr").first();
  await linha.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(linha).toBeFocused();
  const anel = await linha.evaluate((el) => ({ w: getComputedStyle(el).outlineWidth, s: getComputedStyle(el).outlineStyle }));
  expect(anel.s).not.toBe("none");
  expect(parseFloat(anel.w)).toBeGreaterThanOrEqual(2);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("detail")).toBeVisible();
});
