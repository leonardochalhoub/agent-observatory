// F58 desempenho-causas: o desenho aprovado da visão Causas, medido no navegador. F73 aprendeu-causas: o DOM novo; o trilho e as Lições são da folha 2.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { cena, VAZIA } from "./desempenho-causas-cena";
import { RESPOSTA } from "./desempenho-tela-cena";

test.describe.configure({ timeout: 90_000 });
expect.configure({ timeout: 15_000 });

const css = (page: Page, sel: string, p: string) => page.locator(sel).first().evaluate((e, k) => getComputedStyle(e).getPropertyValue(k), p);
const caixa = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!;
const sobra = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const VAGA = '[data-causa="vaga"]';

test("DC-A1: a 1248, Causas como na amostra, o vazio e a tabela de Tarefas", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page);
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/desempenho?visao=causas"));
  await expect(page.locator(VAGA)).toHaveCount(1);

  // cabeçalho em 12/16, 500; linha de 45 com a linha de baixo de 1 px; nome em 14/18, 600; frase em 12
  expect(await css(page, ".dc-cab", "font-size")).toBe("12px");
  expect(await css(page, ".dc-cab", "font-weight")).toBe("500");
  expect(Math.abs((await caixa(page, `${VAGA} .dc-linha`)).height - 45)).toBeLessThanOrEqual(2);
  expect(await css(page, `${VAGA} .dc-linha`, "border-bottom-width")).toBe("1px");
  expect(await css(page, `${VAGA} .dc-nome b`, "font-weight")).toBe("600");
  expect(await css(page, `${VAGA} .dc-nome b`, "font-size")).toBe("14px");
  expect(await css(page, `${VAGA} .dc-nome small`, "font-size")).toBe("12px");
  expect(await css(page, `${VAGA} .dc-custou b`, "font-weight")).toBe("600");
  expect((await caixa(page, `${VAGA} .dc-seta svg`)).width).toBe(18);

  await page.locator(`${VAGA} .dc-nome`).click();
  expect(await css(page, VAGA, "background-color")).toBe("rgb(244, 244, 245)");
  expect((await caixa(page, ".dc-lista")).width).toBeGreaterThan(600);
  expect(await css(page, ".dc-lista li i", "border-bottom-style")).toBe("dotted");

  // a caixa tem a mesma borda na visão de Tarefas
  const borda = await css(page, ".desempenho-caixa", "border-top-color");
  expect(borda).toBe("rgb(113, 113, 122)");
  await page.getByTestId("visao-tarefas").click();
  await expect(page.locator(".dc-causas")).toHaveCount(0);
  expect(await css(page, ".desempenho-caixa", "border-top-color")).toBe(borda);

  // sem causa: o vazio de hoje, em 40 de topo e centrado
  await page.getByTestId("visao-causas").click();
  c.corpo = VAZIA;
  await page.reload();
  const v = ".desempenho-caixa .desempenho-vazio";
  await expect(page.locator(v)).toBeVisible();
  expect(await css(page, v, "padding-top")).toBe("40px");
  expect(await css(page, v, "text-align")).toBe("center");
  expect(await css(page, `${v} b`, "display")).toBe("block");

  // Tarefas: cabeçalho numa base só, causa, lição, rodapé e linha aberta (a lista de tarefas não muda)
  await page.unrouteAll();
  await cena(page, RESPOSTA);
  await page.goto(app.url("/desempenho?visao=tarefas"));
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

test("DC-A2: a 984 e 390, Causas com as medidas do anexo D, e nada rola para o lado", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  for (const width of [984, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(app.url("/desempenho?visao=causas"));
    await expect(page.locator(VAGA)).toHaveCount(1);
    await expect(page.locator(`${VAGA} .dc-custou`)).toBeVisible();
    await expect(page.locator(`${VAGA} .dc-lic`)).toBeVisible();
    await page.locator(`${VAGA} .dc-nome`).click();
    expect((await caixa(page, ".dc-lista")).width).toBeGreaterThan(width === 390 ? 300 : 600);
    expect(await sobra(page)).toBe(0);
    if (width === 390) {
      expect(await page.locator(".dc-cab").isVisible()).toBe(false);
      expect((await caixa(page, ".desempenho-caixa")).width).toBeGreaterThan(340);
    }
  }
});
