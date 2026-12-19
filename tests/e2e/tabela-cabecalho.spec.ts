// F6d cabecalho-tabela: o cabeçalho da Tabela parece cabeçalho (sem borda nem fundo de botão, rótulo de 12 px muted, seta discreta),
// ordena por clique e Enter com aria-sort, e fica fixo ao rolar. Dados fictícios: a árvore da fixture com 25 agentes clonados.
import { expect, openRun, test } from "./app";
import { token } from "./telas";
import type { Page } from "@playwright/test";

async function abre(page: Page, app: any) {
  const id = app.runId("sup-main");
  await page.route(`**/api/runs/${id}/tree`, async (route) => {
    const body = await (await route.fetch()).json();
    const molde = body.nodes[body.nodes.length - 1];
    const extra = Array.from({ length: 25 }, (_, i) => ({ ...molde, id: 90_000 + i, own: { ...molde.own, tokens: { ...molde.own.tokens, total: 1000 + i * 37 } } }));
    await route.fulfill({ json: { ...body, nodes: [...body.nodes, ...extra] } });
  });
  await openRun(page, app, "sup-main");
  await page.getByTestId("tab-tabela").click();
  await expect(page.getByTestId("tabela-rolagem")).toBeVisible();
  await page.mouse.move(0, 0);
}

for (const tema of ["light", "dark"] as const) {
  test(`CH-1 (${tema}): nenhum th nem botão do cabeçalho tem borda; o botão não tem fundo próprio`, async ({ browser, start }) => {
    const app = await start();
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: tema });
    const page = await context.newPage();
    await abre(page, app);
    const bordas = await page.locator("thead th").evaluateAll((ths) =>
      ths.flatMap((th) => [th, th.querySelector("button")!].map((e) => {
        const c = getComputedStyle(e);
        return { quem: `${th.getAttribute("data-coluna")}:${e.tagName}`, w: ["Top", "Right", "Bottom", "Left"].map((l) => parseFloat((c as any)[`border${l}Width`])), bg: c.backgroundColor, thBg: getComputedStyle(th).backgroundColor };
      })));
    expect([...new Set(bordas.filter((b) => b.w.some((w) => w > 0)).map((b) => b.quem.split(":")[1]))], "elementos do cabeçalho com borda").toEqual([]);
    expect([...new Set(bordas.filter((b) => b.quem.endsWith("BUTTON") && b.bg !== "rgba(0, 0, 0, 0)" && b.bg !== b.thBg).map((b) => b.quem.split(":")[1]))], "botões com fundo diferente do th").toEqual([]);
    await context.close();
  });
}

test("CH-2: o rótulo do cabeçalho tem 12 px, cor muted e cabe numa linha", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const muted = await token(page, "--color-muted", "color");
  const m = await page.locator("thead th").evaluateAll((ths) => ths.map((th) => { const b = th.querySelector("button")!; const c = getComputedStyle(b); return { col: th.getAttribute("data-coluna"), fs: c.fontSize, cor: c.color, linhas: Math.round(b.getBoundingClientRect().height / parseFloat(c.lineHeight)) }; }));
  expect(m.filter((x) => x.fs !== "12px").map((x) => x.fs).slice(0, 1), "tamanho do rótulo").toEqual([]);
  expect(m.filter((x) => x.cor !== muted).map((x) => x.cor).slice(0, 1), "cor do rótulo").toEqual([]);
  expect(m.filter((x) => x.linhas > 1).map((x) => x.col), "rótulo em mais de uma linha").toEqual([]);
});

test("CH-3: clique e Enter trocam o aria-sort e a ordem das linhas; só a coluna ordenada tem seta", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const th = page.locator('thead th[data-coluna="total"]');
  const botao = th.getByRole("button");
  const totais = async () => (await page.locator('tbody td[data-coluna="total"]').allInnerTexts()).slice(0, 30).map((t) => Number(t.replace(/\D/g, "")));
  await expect(page.locator("thead .seta")).toHaveCount(0);
  await botao.click();
  await expect(th).toHaveAttribute("aria-sort", "ascending");
  await expect(th.locator(".seta")).toHaveCount(1);
  await expect(page.locator("thead .seta")).toHaveCount(1);
  const asc = await totais();
  expect(asc, "ascendente").toEqual([...asc].sort((a, b) => a - b));
  await botao.focus();
  await page.keyboard.press("Enter");
  await expect(th).toHaveAttribute("aria-sort", "descending");
  const desc = await totais();
  expect(desc, "descendente").toEqual([...desc].sort((a, b) => b - a));
  expect(desc[0]).not.toBe(asc[0]);
  await expect(page.locator('thead th:not([data-coluna="total"])').first()).toHaveAttribute("aria-sort", /none/);
});

test("CH-4: o botão em foco por teclado tem anel visível de 2 px; Espaço também ordena", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const botao = page.locator('thead th[data-coluna="nome"] button');
  await page.keyboard.press("Tab");
  await botao.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(botao).toBeFocused();
  const anel = await botao.evaluate((el) => ({ w: parseFloat(getComputedStyle(el).outlineWidth), s: getComputedStyle(el).outlineStyle }));
  expect(anel.s).not.toBe("none");
  expect(anel.w).toBeGreaterThanOrEqual(2);
  await page.keyboard.press("Space");
  await expect(page.locator('thead th[data-coluna="nome"]')).toHaveAttribute("aria-sort", "ascending");
});

test("CH-5: rolada a tabela, o cabeçalho continua visível no topo do contêiner", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const caixa = page.getByTestId("tabela-rolagem");
  await caixa.evaluate((el) => { el.scrollTop = 600; });
  const m = await caixa.evaluate((el) => ({ top: el.scrollTop, th: Math.abs(el.querySelector("thead th")!.getBoundingClientRect().top - el.getBoundingClientRect().top) }));
  expect(m.top, "a tabela rolou").toBeGreaterThan(0);
  expect(m.th, "cabeçalho colado no topo").toBeLessThanOrEqual(2);
});
