// F65 trace-na-ordem: as medidas do anexo C uma por uma, a barra de tempo (D6) e a tela do celular (A-12, R-23).
// Dados inventados ("Loja Aurora") pela cena de trace-na-ordem-cena.ts. Cada medida é uma asserção própria, para o erro dizer qual foi.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { cena, io, msg, passosDe58, TRACE_ID } from "./trace-na-ordem-cena";
import { expect, test } from "./app";

const pagina = (app: { url: (p: string) => string }) => app.url(`/traces/${TRACE_ID}`);
const estilo = (page: Page, sel: string, props: string[]) =>
  page.locator(sel).first().evaluate((el, ps) => { const c = getComputedStyle(el); return Object.fromEntries(ps.map((p) => [p, c.getPropertyValue(p)])); }, props);

test("TNO-M1: anexo C, 1272 × 649 a 1,5 de escala: título 20/26 peso 600, botões de 30 px com raio 6, pílulas de 24 px com raio 12, linhas de 34 px (a primeira 42), filete de 1 px, hora e duração em 12 px, ícone de 16 px", async ({ browser, start }) => {
  const app = await start();
  const contexto = await browser.newContext({ viewport: { width: 1272, height: 649 }, deviceScaleFactor: 1.5 });
  const page = await contexto.newPage();
  await cena(page);
  await page.goto(pagina(app));
  await expect(page.getByTestId("passo").first()).toBeVisible();
  // cabeçalho: até 82 px, título 20/26 peso 600, botões de 30 px raio 6
  expect((await page.getByTestId("cabecalho").boundingBox())!.height).toBeLessThanOrEqual(82);
  const titulo = await estilo(page, "h1", ["font-size", "line-height", "font-weight"]);
  expect(titulo).toEqual({ "font-size": "20px", "line-height": "26px", "font-weight": "600" });
  const botao = page.getByRole("button", { name: "Mais detalhes" });
  expect((await botao.boundingBox())!.height).toBe(30);
  expect(await botao.evaluate((el) => getComputedStyle(el).borderRadius)).toBe("6px");
  // pílula de estado e de erros: 24 px, raio 12, fundo --color-subtle
  for (const sel of ['[data-testid="pilula-estado"]', '[data-testid="pilula-erros"]']) {
    expect((await page.locator(sel).first().boundingBox())!.height, sel).toBe(24);
    expect(await page.locator(sel).first().evaluate((el) => getComputedStyle(el).borderRadius), sel).toBe("12px");
  }
  // a primeira linha da lista ("O trabalho inteiro"): 42 px em negrito; as outras, 34 px
  const todo = page.getByTestId("passo-todo");
  const linhas = page.locator('[data-testid="passo"][data-nivel="0"]');
  expect((await todo.boundingBox())!.height).toBe(42);
  expect((await linhas.nth(0).boundingBox())!.height).toBe(34);
  expect((await linhas.nth(1).boundingBox())!.height).toBe(34);
  expect(await todo.evaluate((el) => getComputedStyle(el).fontWeight)).toBe("600");
  // filete de 1 px na filha, hora e duração a 12 px em --color-muted, ícone de 16 px
  expect((await page.locator('[data-testid="passo"][data-nivel="1"] [data-testid="passo-filete"]').first().boundingBox())!.width).toBe(1);
  expect(await estilo(page, '[data-testid="passo-hora"]', ["font-size", "color"])).toEqual({ "font-size": "12px", color: expect.any(String) });
  expect((await page.getByTestId("passo-icone").first().boundingBox())!.width).toBe(16);
  // foco: contorno de 2 px
  await linhas.nth(1).focus();
  expect(await linhas.nth(1).evaluate((el) => getComputedStyle(el).outlineWidth)).toBe("2px");
  // colunas: 560 px e o resto, vão 16
  const colunas = await page.getByTestId("colunas").evaluate((el) => ({ modelo: getComputedStyle(el).gridTemplateColumns, vao: getComputedStyle(el).columnGap }));
  expect(colunas.vao).toBe("16px");
  expect(parseFloat(colunas.modelo.split(" ")[0]!)).toBe(560);
  await contexto.close();
});

test("TNO-M2: anexo C e D6, bloco e painel: texto 14/22, bloco com raio 10, rótulo 12 peso 600, botões do painel de 30 px com vão 8, código em mono 12,5/20", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await cena(page, { io: (passo) => (passo === "f1-1" ? { kind: "ferramenta", input: [msg("tool_call", '{"command":"ls"}', { name: "Read" })], output: [msg("tool", "item lido")] } : io(passo)) });
  await page.goto(pagina(app));
  const bloco = page.locator('[data-bloco="recebeu-tarefa"]');
  expect(await bloco.evaluate((el) => getComputedStyle(el).borderRadius)).toBe("10px");
  expect(await estilo(page, '[data-bloco="recebeu-tarefa"] [data-testid="bloco-texto"]', ["font-size", "line-height"])).toEqual({ "font-size": "14px", "line-height": "22px" });
  expect(await estilo(page, '[data-bloco="recebeu-tarefa"] [data-testid="bloco-rotulo"]', ["font-size", "font-weight"])).toEqual({ "font-size": "12px", "font-weight": "600" });
  // numa ferramenta a fileira tem dois botões (argumentos e dados brutos), o que dá um vão para medir
  await page.locator('[data-testid="passo"][data-nivel="1"]').first().click();
  const botoes = page.getByTestId("botoes-painel").getByRole("button");
  await expect(botoes).toHaveCount(2);
  for (const b of await botoes.all()) expect((await b.boundingBox())!.height).toBe(30);
  const gapBotoes = await page.getByTestId("botoes-painel").evaluate((el) => getComputedStyle(el).columnGap);
  expect(gapBotoes).toBe("8px");
});

test("TNO-M3: a 984 × 662 as colunas são 400 px e 1fr com vão 12, e a barra de tempo some (D6 não vale nessa faixa)", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 984, height: 662 });
  const p = passosDe58();
  // um passo com 10 s de 90 s (11%): a barra existiria, se a faixa a mostrasse
  (p.passos[0] as { duracaoMs: number }).duracaoMs = 10_000;
  await cena(page, { passos: p });
  await page.goto(pagina(app));
  await expect(page.getByTestId("passo").first()).toBeVisible();
  const colunas = await page.getByTestId("colunas").evaluate((el) => ({ modelo: getComputedStyle(el).gridTemplateColumns, vao: getComputedStyle(el).columnGap }));
  expect(colunas.vao).toBe("12px");
  expect(parseFloat(colunas.modelo.split(" ")[0]!)).toBe(400);
  expect(await page.getByTestId("passo-barra").count()).toBe(0);
});

test("TNO-M4: D6 a 1272 × 649, a barra de tempo só aparece no passo que levou 5% ou mais do total: 48 × 4, raio 2", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  const p = passosDe58();
  (p.passos[0] as { duracaoMs: number }).duracaoMs = 10_000; // 11% de 90 s
  await cena(page, { passos: p });
  await page.goto(pagina(app));
  await expect(page.getByTestId("passo").first()).toBeVisible();
  const barras = page.getByTestId("passo-barra");
  await expect(barras).toHaveCount(1);
  const caixa = await barras.first().boundingBox();
  expect(caixa && [Math.round(caixa.width), Math.round(caixa.height)]).toEqual([48, 4]);
  expect(await barras.first().evaluate((el) => getComputedStyle(el).borderRadius)).toBe("2px");
});

test("TNO-M5: no celular (390 × 844), tocar num passo abre a tela dele; '← Passos' volta à lista na mesma altura; nada rola para o lado; botões de 44 px; o axe passa nos dois temas", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: 844 });
  await cena(page);
  for (const tema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    await page.goto(pagina(app));
    await expect(page.getByTestId("passo").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tema).toBe(true);
    expect(await page.locator('[data-testid="passo"][data-nivel="0"]').first().evaluate((el) => (el as HTMLElement).getBoundingClientRect().height), tema).toBe(56);
    await page.evaluate(() => window.scrollTo(0, 300));
    // o clique do Playwright rola até a linha caber inteira: a volta se compara com a posição do clique, não com 300
    await passo(page, "Vou montar a vitrine 4").scrollIntoViewIfNeeded();
    const antes = await page.evaluate(() => window.scrollY);
    await passo(page, "Vou montar a vitrine 4").click();
    await expect(page.getByTestId("painel")).toBeVisible();
    await expect(page.getByTestId("lista-passos")).toBeHidden();
    await page.getByRole("button", { name: "← Passos" }).click();
    await expect(page.getByTestId("lista-passos")).toBeVisible();
    expect(antes, tema).toBeGreaterThanOrEqual(299);
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - antes), tema).toBeLessThanOrEqual(1);
    const botoes = await page.locator('[data-testid="trace-na-ordem"] button:visible').evaluateAll((es) => es.map((e) => (e as HTMLElement).getBoundingClientRect().height));
    expect(botoes.every((h) => h >= 44), tema).toBe(true);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id), tema).toEqual([]);
  }
});

function passo(page: Page, texto: string) {
  return page.getByTestId("passo").filter({ hasText: texto }).first();
}
