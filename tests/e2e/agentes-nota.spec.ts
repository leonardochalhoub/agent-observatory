// agentes-nota: nomes dos rankings sem corte (AN-1), começo a 390 com legenda fora da altura e busca "Buscar" (AN-2), "Ver todos" só com duas ou mais linhas escondidas (AN-3) e contraste da nota no tema claro (AN-4). Nomes e papéis inventados.
import type { Browser, Page } from "@playwright/test";
import type { LinhaDoAgente } from "../../src/server/agentes";
import { expect, test } from "./app";
import { MUITOS } from "../fixtures/agentes-desenho";

const RANKINGS = (page: Page) => page.getByRole("region", { name: "Rankings" });
const NOME_LONGO = "claude-best-practices-specialist";
const PAPEIS: LinhaDoAgente["papel"][] = ["supervisor", "worker", "sub-worker", "agente", "juiz"];
const SECOES = ["Papéis mais chamados", "Supervisores por especialidade", "Workers por especialidade"];

/** Os 30 agentes do fixture, com o worker de mais chamadas (o primeiro do ranking de workers) renomeado para um nome longo. */
function comNomeLongo(): LinhaDoAgente[] {
  return MUITOS.map((l, i) => (i === 0 ? { ...l, especialidade: NOME_LONGO } : l));
}

/** Os agentes chamados ganham papéis em rodízio entre os `n` primeiros: o ranking de papéis tem `n` itens. */
function comPapeis(n: number): LinhaDoAgente[] {
  return MUITOS.map((l, i) => (l.chamadas === 0 ? l : { ...l, papel: PAPEIS[i % n]! }));
}

async function mocka(page: Page, linhas: LinhaDoAgente[] = MUITOS) {
  await page.route("**/api/agentes**", (r) => r.fulfill({ json: { rows: linhas, catalogoLido: true } }));
}

async function abre(
  browser: Browser,
  start: () => Promise<{ url: (p: string) => string }>,
  largura: number,
  altura: number,
  linhas: LinhaDoAgente[] = MUITOS,
  colorScheme?: "light" | "dark",
) {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, colorScheme });
  const page = await ctx.newPage();
  await mocka(page, linhas);
  await page.goto(app.url("/agentes"));
  return { page, ctx };
}

/** Nomes de agente visíveis nos rankings: quantos são e quais estouram a caixa (o que a reticência cortaria). */
const nomes = (page: Page) =>
  RANKINGS(page).locator(".ranking .nome-cel .agente-nome").evaluateAll((els) => {
    const visiveis = els.filter((e) => e.checkVisibility());
    return { visiveis: visiveis.length, cortados: visiveis.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent) };
  });

/** A caixa (tabela e "Ver todos") do ranking de papéis. */
const caixaDePapeis = (page: Page) =>
  RANKINGS(page).locator(".ranking-caixa").filter({ has: page.getByRole("table", { name: "Papéis mais chamados" }) });

/**
 * Razão de contraste WCAG entre o texto do elemento e o fundo que o usuário vê: as cores de fundo de cada ancestral,
 * somadas sobre o branco do documento. Roda no navegador (locator.evaluate).
 */
function contrasteDoTexto(el: Element) {
  // o canvas converte qualquer formato de cor CSS (rgb, hex, oklch) em RGBA de 0 a 255, com alfa de 0 a 1
  const cor = (css: string): number[] => {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return [r!, g!, b!, a! / 255];
  };
  const sobre = (cima: number[], baixo: number[]) => [0, 1, 2].map((i) => cima[i]! * cima[3]! + baixo[i]! * (1 - cima[3]!));
  const camadas: number[][] = [];
  for (let e: Element | null = el; e; e = e.parentElement) {
    const c = cor(getComputedStyle(e).backgroundColor);
    if (c[3]! > 0) camadas.push(c);
  }
  let fundo = [255, 255, 255];
  for (const c of camadas.reverse()) fundo = sobre(c, fundo);
  const texto = sobre(cor(getComputedStyle(el).color), fundo);
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const luz = (rgb: number[]) => 0.2126 * lin(rgb[0]!) + 0.7152 * lin(rgb[1]!) + 0.0722 * lin(rgb[2]!);
  const [clara, escura] = [luz(texto), luz(fundo)].sort((x, y) => y - x) as [number, number];
  return { razao: (clara + 0.05) / (escura + 0.05), texto: texto.map(Math.round).join(","), fundo: fundo.map(Math.round).join(",") };
}

test("AN-1 (nomes): em 1272, 984 e 390 nenhum nome de agente é cortado; a coluna de posição tem até 56 px no desktop", async ({ browser, start }) => {
  for (const [largura, altura] of [[1272, 649], [984, 662]] as const) {
    const { page, ctx } = await abre(browser, start, largura, altura, comNomeLongo());
    await expect(RANKINGS(page).getByRole("table")).toHaveCount(3); // espera a conta chegar antes de medir
    await expect(RANKINGS(page).getByText(NOME_LONGO, { exact: true })).toBeVisible();
    const posicoes = await RANKINGS(page).locator(".ranking .pos").evaluateAll((es) => es.map((e) => e.getBoundingClientRect().width));
    expect(posicoes.length, `${largura}: colunas de posição`).toBeGreaterThan(0);
    expect(Math.max(...posicoes), `${largura}: coluna de posição`).toBeLessThanOrEqual(56);
    const r = await nomes(page);
    expect(r.visiveis, `${largura}: nomes visíveis`).toBeGreaterThan(0);
    expect(r.cortados, `${largura}: nomes cortados`).toEqual([]);
    await ctx.close();
  }

  // 390: um ranking por vez; cada um, escolhido pelo botão, sem nome cortado (o último clique é o de workers)
  const { page, ctx } = await abre(browser, start, 390, 844, comNomeLongo());
  for (const secao of SECOES) {
    await RANKINGS(page).getByRole("button", { name: secao, exact: true }).click();
    await expect(RANKINGS(page).getByRole("table", { name: secao })).toBeVisible();
    const r = await nomes(page);
    expect(r.visiveis, `390: ${secao}`).toBeGreaterThan(0);
    expect(r.cortados, `390: ${secao}`).toEqual([]);
  }
  await expect(RANKINGS(page).getByText(NOME_LONGO, { exact: true })).toBeVisible();
  await ctx.close();
});

test("AN-2 (390): o primeiro cartão aparece até 600 px do topo; legenda e nota fora dos rankings sem altura visível; busca com placeholder Buscar", async ({ browser, start }) => {
  const { page, ctx } = await abre(browser, start, 390, 844);
  const cartao = page.locator(".cartao-agente").first();
  await expect(cartao).toBeVisible();
  expect((await cartao.boundingBox())!.y).toBeLessThanOrEqual(600);

  // a legenda de cada tabela e a nota "Fora dos rankings" ficam no DOM (a legenda dá o nome acessível), sem altura visível
  for (const seletor of ["caption", ".ranking-fora"]) {
    const alturas = await RANKINGS(page).locator(seletor).evaluateAll((es) => es.map((e) => e.getBoundingClientRect().height));
    expect(alturas.length, seletor).toBeGreaterThan(0);
    for (const h of alturas) expect(h, seletor).toBeLessThanOrEqual(1);
  }
  await expect(RANKINGS(page).getByRole("table", { name: "Papéis mais chamados" })).toBeVisible();

  // a busca tem placeholder "Buscar" e o rótulo "Buscar" continua valendo para o campo
  await expect(page.getByRole("searchbox")).toHaveAttribute("placeholder", "Buscar");
  await expect(page.getByLabel("Buscar", { exact: true })).toBeVisible();
  await ctx.close();
});

test("AN-3 (390): com quatro papéis não há Ver todos e as quatro linhas aparecem; com cinco (duas escondidas) o botão continua", async ({ browser, start }) => {
  // quatro papéis: cabeçalho e quatro linhas (5), sem botão
  const quatro = await abre(browser, start, 390, 844, comPapeis(4));
  await expect(RANKINGS(quatro.page).getByRole("table", { name: "Papéis mais chamados" }).getByRole("row")).toHaveCount(5);
  await expect(caixaDePapeis(quatro.page).getByRole("button", { name: /Ver todos/ })).toHaveCount(0);
  await quatro.ctx.close();

  // cinco papéis: três linhas e o botão; ao abrir, as cinco (cabeçalho e cinco = 6)
  const cinco = await abre(browser, start, 390, 844, comPapeis(5));
  await expect(caixaDePapeis(cinco.page).getByRole("button", { name: /Ver todos/ })).toBeVisible();
  await caixaDePapeis(cinco.page).getByRole("button", { name: /Ver todos/ }).click();
  await expect(RANKINGS(cinco.page).getByRole("table", { name: "Papéis mais chamados" }).getByRole("row")).toHaveCount(6);
  await cinco.ctx.close();
});

test("AN-4 (tema claro): o texto de .sem-botao tem contraste de pelo menos 4,5 sobre o fundo que o usuário vê", async ({ browser, start }) => {
  const { page, ctx } = await abre(browser, start, 1272, 649, MUITOS, "light");
  const botao = page.locator(".sem-botao");
  await expect(botao).toBeVisible();
  expect(await page.evaluate(() => matchMedia("(prefers-color-scheme: light)").matches)).toBe(true);
  const r = await botao.evaluate(contrasteDoTexto);
  expect(r.razao, `texto ${r.texto} sobre fundo ${r.fundo}`).toBeGreaterThanOrEqual(4.5);
  await ctx.close();
});
