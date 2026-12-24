// F58 desempenho-causas: o desenho aprovado das visões Causas e Lições, medido no navegador.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { cena, VAZIA } from "./desempenho-causas-cena";
import { RESPOSTA } from "./desempenho-tela-cena";

test.describe.configure({ timeout: 90_000 });
expect.configure({ timeout: 15_000 });

const css = (page: Page, sel: string, p: string) => page.locator(sel).first().evaluate((e, k) => getComputedStyle(e).getPropertyValue(k), p);
const caixa = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!;
const sobra = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const VAGA = 'tr[data-causa="vaga"]';

test("DC-A1: a 1248, grupo, Causas, Lições e vazio como na amostra", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page);
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/desempenho?visao=causas"));
  await expect(page.locator(VAGA)).toHaveCount(1);

  expect((await caixa(page, ".dc-visoes")).height).toBe(36);
  expect(await css(page, ".dc-visoes", "border-radius")).toBe("18px");
  expect(await css(page, ".dc-visoes", "background-color")).toBe("rgb(255, 255, 255)");
  expect(await css(page, ".dc-visoes", "box-shadow")).toContain("inset");
  expect(await css(page, '.dc-visoes [aria-pressed="true"]', "background-color")).toBe("rgb(24, 24, 27)");
  const muted = await css(page, ".desempenho-caixa > header p", "color");
  expect(await css(page, '.dc-visoes [aria-pressed="false"] small', "color")).toBe(muted);

  const x = async (sel: string) => (await caixa(page, sel)).x;
  expect(Math.round((await x(`${VAGA} td.k-nome`)) - (await x(".desempenho-caixa")))).toBe(17);
  expect(await css(page, `${VAGA} td.k-nome`, "padding-left")).toBe("0px");
  expect(await css(page, VAGA, "border-bottom-width")).toBe("1px");
  expect(await css(page, `${VAGA} td.k-qtas`, "font-size")).toBe("14px");
  expect(await css(page, `${VAGA} .desempenho-tit`, "font-weight")).toBe("600");
  expect(await css(page, `${VAGA} .k-nome small`, "display")).toBe("block");
  expect(await css(page, `${VAGA} .k-nome small`, "font-size")).toBe("12px");
  expect(await css(page, `${VAGA} .desempenho-n`, "font-size")).toBe("12px");
  expect((await caixa(page, `${VAGA} .desempenho-abre svg`)).width).toBe(14);

  await page.locator(`${VAGA} .k-nome`).click();
  expect(await css(page, VAGA, "background-color")).toBe("rgb(244, 244, 245)");
  expect((await caixa(page, ".dc-lista")).width).toBeGreaterThan(600);
  expect(await css(page, ".dc-lista li i", "border-bottom-style")).toBe("dotted");

  // cartões e caixas com a mesma borda nas três visões
  const borda = await css(page, ".desempenho-caixa", "border-top-color");
  expect(borda).toBe("rgb(113, 113, 122)");
  expect(await css(page, ".desempenho-caixa > header", "padding")).toBe("14px 16px 10px");
  await page.getByTestId("visao-tarefas").click();
  await expect(page.locator(".dc-causas")).toHaveCount(0);
  for (const sel of [".desempenho-cartao", ".desempenho-caixa"]) expect(await css(page, sel, "border-top-color")).toBe(borda);
  expect(await css(page, ".desempenho-caixa > header", "padding")).toBe("14px 16px 10px");

  await page.getByTestId("visao-licoes").click();
  const L = ".dc-licoes tbody tr";
  await expect(page.locator(L)).toHaveCount(4);
  expect(await css(page, L, "display")).toBe("grid");
  expect(Math.abs((await x(`${L} td:nth-child(2)`)) - (await x(".dc-licoes th:nth-child(2)")))).toBeLessThan(1);
  expect(await css(page, `${L} .forte`, "font-weight")).toBe("600");
  expect(await css(page, ".dc-ad .dc-valor:last-child", "font-weight")).toBe("600");
  expect(await css(page, ".dc-ad .sem i", "outline-style")).toBe("dashed");

  c.corpo = VAZIA;
  await page.reload();
  const v = ".desempenho-caixa .desempenho-vazio";
  await expect(page.locator(v)).toBeVisible();
  expect(await css(page, v, "padding-top")).toBe("40px");
  expect(await css(page, v, "text-align")).toBe("center");
  expect(await css(page, `${v} b`, "display")).toBe("block");

  // Tarefas: cabeçalho numa base só, causa, lição, rodapé e linha aberta
  await page.unrouteAll();
  await cena(page, RESPOSTA);
  await page.goto(app.url("/desempenho"));
  await expect(page.locator("tr[data-tarefa]")).toHaveCount(12);
  const base = (sel: string) => page.locator(sel).first().evaluate((e) => {
    const texto = document.createRange();
    texto.selectNodeContents(document.createTreeWalker(e, NodeFilter.SHOW_TEXT).nextNode()!);
    return [...texto.getClientRects()].at(-1)!.bottom;
  });
  const th = ".desempenho-tabela th";
  const bases = await Promise.all([".c-t", ".c-e", ".c-p button", ".c-rr button", ".c-s button", ".c-te", ".c-b .desempenho-legenda"].map((s) => base(th + s)));
  expect(Math.max(...bases) - Math.min(...bases)).toBeLessThan(1.5);
  const tinta = await css(page, 'tr[data-tarefa="312"] .titulo', "color");
  expect(await css(page, `${th}.c-s button`, "color")).toBe(tinta);
  expect(await css(page, 'tr[data-tarefa="312"] .c-c', "font-size")).toBe("14px");
  expect(await css(page, 'tr[data-tarefa="312"] .c-c small', "font-size")).toBe("12px");
  expect(await css(page, 'tr[data-tarefa="312"] .desempenho-licao', "font-weight")).toBe("400");
  expect(await css(page, 'tr[data-tarefa="305"] .desempenho-licao', "font-weight")).toBe("600");

  const [pe, mais] = [await caixa(page, ".desempenho-pe"), await caixa(page, ".desempenho-todas")];
  expect(Math.abs(pe.y + pe.height / 2 - (mais.y + mais.height / 2))).toBeLessThan(8);
  expect(mais.x).toBeGreaterThan(pe.x + pe.width);

  await page.locator('tr[data-tarefa="312"] .c-t').click();
  const [rotulo, valor] = [await caixa(page, ".desempenho-ficha dt"), await caixa(page, ".desempenho-ficha dd")];
  expect(valor.x).toBeGreaterThanOrEqual(rotulo.x + rotulo.width);
  expect(Math.abs(valor.y - rotulo.y)).toBeLessThan(4);
  expect(await css(page, ".desempenho-ficha dl", "font-size")).toBe("13px");
  expect(await css(page, ".desempenho-soma", "border-top-width")).toBe("1px");
  expect(await css(page, ".desempenho-soma", "padding-top")).toBe("8px");
  expect(await css(page, ".desempenho-soma b", "color")).toBe(tinta);
});

test("DC-A2: a 984 e 390, grupo de 44, linhas na grade e sem rolagem lateral", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  for (const width of [984, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(app.url("/desempenho?visao=causas"));
    await expect(page.locator(VAGA)).toHaveCount(1);
    expect((await caixa(page, ".dc-visoes")).height).toBe(44);
    expect(await css(page, ".dc-visoes", "border-radius")).toBe("22px");
    await expect(page.locator(`${VAGA} .dc-junto`)).toBeVisible();
    await expect(page.locator(`${VAGA} .k-ex`)).toBeHidden();
    await page.locator(`${VAGA} .k-nome`).click();
    expect((await caixa(page, ".dc-lista")).width).toBeGreaterThan(width === 390 ? 300 : 600);
    expect(await sobra(page)).toBe(0);
    if (width === 390) {
      expect((await caixa(page, ".dc-visoes")).width).toBeGreaterThan(340);
      expect((await css(page, VAGA, "grid-template-columns")).split(" ")).toHaveLength(2);
    }
    await page.getByTestId("visao-licoes").click();
    await expect(page.locator(".dc-licoes tbody tr")).toHaveCount(4);
    expect((await css(page, ".dc-licoes tbody tr", "grid-template-columns")).split(" ")).toHaveLength(width === 390 ? 1 : 4);
    expect(await sobra(page)).toBe(0);
  }
});
