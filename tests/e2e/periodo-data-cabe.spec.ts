// Item 243 (tarefa 243, folha periodo-data-cabe): a data "dados de …" ao lado do filtro de período no Dashboard cabe inteira.
// Janela 1272 × 649 (pt, es e en; claro e escuro): o texto não corta e não encosta no grupo Período. Janelas 1248 × 790 e 390 × 844: a linha não quebra.
// Dados inventados: /api/dashboard é a resposta falsa da cena (`cena`); a data do leitor é 22/12 19:00.
// Base (painel-v1): DC-1 cai em "scrollWidth > clientWidth" no pt (297 px contra 282) e no es (296 contra 222); o en cabe a 1272.
// Medidas do texto natural: pt 297 px, es 296 px, en 305 px. Solução medida na página de teste (não está em src): texto de até duas linhas a partir de 1100 px.
import type { Browser, Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { cena, dashboardFalso } from "./dashboard-cena";

type Lingua = "pt" | "es" | "en";
type Tema = "light" | "dark";
const IDIOMAS: Lingua[] = ["pt", "es", "en"];
const TEMAS: Tema[] = ["light", "dark"];

async function abre(browser: Browser, app: App, largura: number, altura: number, lingua: Lingua, tema: Tema) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, colorScheme: tema });
  await ctx.addCookies([{ name: "obs-idioma-escolhido", value: lingua, url: app.url("/") }]);
  const page = await ctx.newPage();
  await cena(page, { dashboard: (p: string) => dashboardFalso(p) });
  await page.goto(app.url("/"));
  await expect(page.getByTestId("indicador-execucoes").locator(".indicador-numero")).toHaveText(/\d/);
  return { page, ctx };
}

/** O texto do período e o grupo: largura e altura da caixa contra o conteúdo, a borda direita do texto e a esquerda do grupo, e a rolagem da página. */
const medidas = (page: Page) =>
  page.evaluate(() => {
    const texto = document.querySelector<HTMLElement>(".dashboard-periodo-texto")!;
    const grupo = document.querySelector<HTMLElement>('[data-testid=faixa] [role=group]')!.getBoundingClientRect();
    const caixa = texto.getBoundingClientRect();
    return {
      texto: texto.textContent ?? "",
      larguraCaixa: texto.clientWidth,
      larguraConteudo: texto.scrollWidth,
      alturaCaixa: texto.clientHeight,
      alturaConteudo: texto.scrollHeight,
      fimDoTexto: caixa.right,
      cobre: caixa.left < grupo.right && caixa.right > grupo.left && caixa.top < grupo.bottom && caixa.bottom > grupo.top,
      rolagem: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

test("DC-1: a 1272 × 649 a data do período cabe inteira, em pt, es e en, claro e escuro, e não encosta no grupo Período (B-1)", async ({ browser, start }) => {
  const app = await start();
  for (const lingua of IDIOMAS)
    for (const tema of TEMAS) {
      const { page, ctx } = await abre(browser, app, 1272, 649, lingua, tema);
      const m = await medidas(page);
      // pt: 297 px de texto em 282 px de caixa; es: 296 em 222 (antes da solução). A caixa mostra a linha inteira ou quebra em duas.
      expect(m.larguraConteudo, `${lingua} ${tema}: texto cortado na horizontal («${m.texto}», ${m.larguraConteudo} px em ${m.larguraCaixa} px)`).toBeLessThanOrEqual(m.larguraCaixa);
      expect(m.alturaConteudo, `${lingua} ${tema}: texto cortado na vertical («${m.texto}»)`).toBeLessThanOrEqual(m.alturaCaixa);
      expect(m.cobre, `${lingua} ${tema}: o texto encosta no grupo Período`).toBe(false);
      await ctx.close();
    }
});

test("DC-2: a 1248 × 790 os cinco botões seguem numa linha e o texto não encosta neles; a 390 × 844 a página não rola para o lado (B-2)", async ({ browser, start }) => {
  const app = await start();
  for (const lingua of IDIOMAS) {
    const { page, ctx } = await abre(browser, app, 1248, 790, lingua, "light");
    const m = await medidas(page);
    const topos = await page.getByRole("group", { name: /^(Período|Period)$/ }).getByRole("button").evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
    expect(topos, `${lingua} a 1248: os botões de período numa linha`).toBe(1);
    expect(m.cobre, `${lingua} a 1248: o texto encosta no grupo`).toBe(false);
    expect(m.rolagem, `${lingua} a 1248: a página rola para o lado`).toBeLessThanOrEqual(0);
    await ctx.close();
  }
  const { page, ctx } = await abre(browser, app, 390, 844, "pt", "dark");
  const celular = await medidas(page);
  expect(celular.rolagem, "a 390: a página rola para o lado").toBeLessThanOrEqual(0);
  expect(celular.larguraConteudo, `a 390: texto cortado («${celular.texto}»)`).toBeLessThanOrEqual(celular.larguraCaixa);
  await ctx.close();
});
