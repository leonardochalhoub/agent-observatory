// T308 agentes-desenho: o começo da página /agentes medido em 1272 × 649, 984 × 662 e 390 × 844, com 30 agentes inventados (tests/fixtures/agentes-desenho.ts). Cada medida diz a conta ao lado.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { MUITOS } from "../fixtures/agentes-desenho";

const CONTA = { rows: MUITOS, catalogoLido: true };
const RANKINGS = (page: Page) => page.getByRole("region", { name: "Rankings" });
const LISTA = (page: Page) => page.getByRole("region", { name: "Lista de agentes" });

async function mocka(page: Page) {
  await page.route("**/api/agentes**", (r) => r.fulfill({ json: CONTA }));
}

async function abre(browser: import("@playwright/test").Browser, start: () => Promise<{ url: (p: string) => string }>, largura: number, altura: number) {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura } });
  const page = await ctx.newPage();
  await mocka(page);
  await page.goto(app.url("/agentes"));
  return { page, ctx };
}

test("D-1: 1272 × 649: os rankings ficam acima da lista, lado a lado, com cinco linhas e Ver todos; a primeira linha de agente cabe sem rolar (A-7)", async ({ browser, start }) => {
  const { page, ctx } = await abre(browser, start, 1272, 649);
  await expect(RANKINGS(page).getByRole("table")).toHaveCount(3);
  const rb = (await RANKINGS(page).boundingBox())!;
  const lb = (await LISTA(page).boundingBox())!;
  expect(rb.y).toBeLessThan(lb.y); // rankings acima da lista
  // três tabelas na mesma faixa de altura e em colunas diferentes
  const caixas = await RANKINGS(page).getByRole("table").evaluateAll((ts) => ts.map((t) => t.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y })));
  expect(new Set(caixas.map((c) => Math.round(c.y))).size).toBe(1);
  expect(new Set(caixas.map((c) => Math.round(c.x))).size).toBe(3);
  // workers: cabeçalho, cinco posicionados e a linha sem especialidade no fim (sete linhas)
  await expect(RANKINGS(page).getByRole("table", { name: "Workers por especialidade" }).getByRole("row")).toHaveCount(7);
  // "Ver todos" só onde há mais de cinco: supervisores (9) e workers (19)
  await expect(RANKINGS(page).getByRole("button", { name: /Ver todos/ })).toHaveCount(2);
  // começo: a primeira linha de agente inteira dentro da janela (conta: 649 de altura)
  const primeira = (await LISTA(page).getByRole("table").getByRole("row").nth(1).boundingBox())!;
  expect(primeira.y + primeira.height).toBeLessThanOrEqual(649);
  await ctx.close();
});

test("D-2: 984 × 662: três rankings lado a lado; a primeira linha de agente cabe sem rolar (A-7)", async ({ browser, start }) => {
  const { page, ctx } = await abre(browser, start, 984, 662);
  await expect(RANKINGS(page).getByRole("table")).toHaveCount(3); // espera a conta chegar antes de medir
  const caixas = await RANKINGS(page).getByRole("table").evaluateAll((ts) => ts.map((t) => t.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y })));
  expect(caixas).toHaveLength(3);
  expect(new Set(caixas.map((c) => Math.round(c.y))).size).toBe(1);
  const primeira = (await LISTA(page).getByRole("table").getByRole("row").nth(1).boundingBox())!;
  expect(primeira.y + primeira.height).toBeLessThanOrEqual(662);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await ctx.close();
});

test("D-3: 390 × 844: um ranking por vez, escolhido por botão, inteiro na tela com o campo de busca (B-8)", async ({ browser, start }) => {
  const { page, ctx } = await abre(browser, start, 390, 844);
  await expect(RANKINGS(page).getByRole("table", { name: "Papéis mais chamados" })).toBeVisible();
  await expect(RANKINGS(page).getByRole("table", { name: "Supervisores por especialidade" })).toBeHidden();
  await RANKINGS(page).getByRole("button", { name: "Supervisores por especialidade" }).click();
  await expect(RANKINGS(page).getByRole("table", { name: "Supervisores por especialidade" })).toBeVisible();
  await expect(RANKINGS(page).getByRole("table", { name: "Supervisores por especialidade" }).getByRole("row")).toHaveCount(4); // cabeçalho e três
  // o ranking escolhido cabe inteiro e o campo de busca fica visível; o primeiro cartão fica fora (pendência declarada ao dono)
  const tabela = (await RANKINGS(page).getByRole("table", { name: "Supervisores por especialidade" }).boundingBox())!;
  expect(tabela.y + tabela.height).toBeLessThanOrEqual(844);
  const busca = (await page.locator(".agentes-busca input[type=\"search\"]").boundingBox())!;
  expect(busca.y + busca.height).toBeLessThanOrEqual(844);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await ctx.close();
});

test("D-4: a lista abre recolhida em quatro linhas; Ver a lista inteira (30) mostra todas; digitar na busca a abre (B-2)", async ({ browser, start }) => {
  const { page, ctx } = await abre(browser, start, 1272, 649);
  await expect(LISTA(page).locator("tbody tr")).toHaveCount(4);
  await LISTA(page).getByRole("button", { name: "Ver a lista inteira (30)" }).click();
  await expect(LISTA(page).locator("tbody tr")).toHaveCount(31); // 30 agentes e a linha sem especialidade
  await page.getByRole("button", { name: "Recolher", exact: true }).click();
  await expect(LISTA(page).locator("tbody tr")).toHaveCount(4);
  await page.getByRole("searchbox").fill("especialidade-07");
  await expect(LISTA(page).getByRole("button", { name: /Ver a lista inteira/ })).toBeHidden();
  await ctx.close();
});

test("D-5: na lista, modelos e temperaturas sem número; modelo com nome legível; no detalhe, a unidade é chamada de modelo (B-3, B-5)", async ({ browser, start }) => {
  const { page, ctx } = await abre(browser, start, 1272, 649);
  // a coluna Modelos da primeira linha: nenhum dígito (o número de chamadas de modelo sai no detalhe)
  const modelos = LISTA(page).locator("tbody tr").first().locator("td").nth(3);
  await expect(modelos).toContainText("Haiku 5.5");
  // o nome do modelo tem números ("Haiku 5.5"): tira os nomes e confere que sobra só texto
  expect((await modelos.innerText()).replace(/(Haiku|Sonnet|Opus) \d\.\d/g, "")).not.toMatch(/\d/);
  // a linha com dois modelos mostra os dois, nome legível, sem "+N" (a fixture tem no máximo dois)
  await expect(LISTA(page).getByText("Sonnet 5.6").first()).toBeVisible();
  await expect(LISTA(page).getByText(/claude-/)).toHaveCount(0);
  await LISTA(page).getByRole("button", { name: "especialidade-01" }).click();
  await expect(page.getByRole("dialog")).toContainText(/chamadas de modelo/);
  await ctx.close();
});

test("D-6: a linha é enxuta: tokens abreviados numa linha, rótulo entrada · saída · cache no cabeçalho, equivalente em API só no cabeçalho (B-4)", async ({ browser, start }) => {
  const { page, ctx } = await abre(browser, start, 1272, 649);
  const primeira = LISTA(page).locator("tbody tr").first();
  // conta: 1.110 tokens (1.000 + 100 + 10) saem como "1,1 mil"
  await expect(primeira.locator("td").nth(1)).toContainText(/mil|mi|bi/);
  await expect(LISTA(page).getByText("equivalente em API", { exact: true })).toHaveCount(1);
  await expect(LISTA(page).getByText("entrada · saída · cache", { exact: true }).first()).toBeVisible();
  // dois andares por linha: a altura da linha cabe em 72 px
  const altura = (await primeira.boundingBox())!.height;
  expect(altura).toBeLessThanOrEqual(72);
  await ctx.close();
});

test("D-7: a faixa de período fica numa linha a 1272 e 984, e em no máximo duas a 390 (B-6)", async ({ browser, start }) => {
  for (const [largura, altura, linhas] of [
    [1272, 649, 1],
    [984, 662, 1],
    [390, 844, 2],
  ] as const) {
    const { page, ctx } = await abre(browser, start, largura, altura);
    const grupo = (await page.getByRole("group", { name: "Período" }).boundingBox())!;
    const de = (await page.getByLabel("De", { exact: true }).boundingBox())!;
    const ate = (await page.getByLabel("Até", { exact: true }).boundingBox())!;
    // linhas: ys ordenados; uma linha nova começa quando a diferença passa de 12 px
    const ys = [grupo.y, de.y, ate.y].sort((a, b) => a - b);
    const faixas = ys.reduce((n, y, i) => (i > 0 && y - ys[i - 1]! > 12 ? n + 1 : n), 1);
    expect(faixas).toBeLessThanOrEqual(linhas);
    await ctx.close();
  }
});

test("D-8: N execuções sem especialidade é botão: liga o filtro, mostra só essa linha, e desliga (B-7)", async ({ browser, start }) => {
  const { page, ctx } = await abre(browser, start, 1272, 649);
  const botao = page.getByRole("button", { name: "41 execuções sem especialidade" });
  await expect(botao).toHaveAttribute("aria-pressed", "false");
  await botao.click();
  await expect(botao).toHaveAttribute("aria-pressed", "true");
  await expect(LISTA(page).locator("tbody tr")).toHaveCount(1);
  await expect(LISTA(page).getByText("⚠ sem especialidade")).toBeVisible();
  await botao.click();
  await expect(LISTA(page).locator("tbody tr")).toHaveCount(4);
  await ctx.close();
});

test("D-9: 390 × 844: o 1º cartão aparece com o nome e as chamadas; datas dentro da tela; seletor e sentido numa linha (B-8)", async ({ browser, start }) => {
  const { page, ctx } = await abre(browser, start, 390, 844);
  const cartao = page.locator(".cartao-agente").first();
  await expect(cartao).toBeVisible();
  // conta: a janela tem 844; o nome e o número de chamadas do 1º cartão terminam antes disso
  for (const alvo of [cartao.locator(".cartao-topo"), cartao.locator(".cartao-campos dd").first()]) {
    const c = (await alvo.boundingBox())!;
    expect(c.y + c.height).toBeLessThanOrEqual(844);
  }
  // a faixa tem 16 px de margem: 390 − 16 = 374
  const ate = (await page.getByLabel("Até", { exact: true }).boundingBox())!;
  expect(ate.x + ate.width).toBeLessThanOrEqual(374);
  // três botões lado a lado (44 px, com folga até 60)
  expect((await page.locator(".rankings-seletor").boundingBox())!.height).toBeLessThanOrEqual(60);
  expect((await page.locator(".agentes-busca .sentido").boundingBox())!.height).toBeLessThanOrEqual(48);
  await ctx.close();
});
