// F63 aviso-no-canto: o aviso vai para o canto, com x que fecha e fica fechado, e a lista de três avisos. Dados inventados.
import type { Browser, Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { AGORA, cena, dashboardFalso } from "./dashboard-cena";

const FECHAR = "Fechar aviso";
const cartao = (page: Page) => page.getByTestId("aviso-canto");
type Caixa = { x: number; y: number; width: number; height: number };
const caixa = async (loc: ReturnType<Page["getByTestId"]>): Promise<Caixa> => (await loc.boundingBox())!;
const sobrepoe = (a: Caixa, b: Caixa) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const pronta = (page: Page) => expect(page.getByTestId("indicador-execucoes").locator(".indicador-numero")).toHaveText(/\d/);

/** Os botões de período e os indicadores: nada do aviso pode cobrir. */
async function alvos(page: Page): Promise<Caixa[]> {
  // a faixa "Tempo dos agentes" (tempos-faixa) também: o aviso não pode cobrir nenhuma das três
  const itens = await page.locator(".periodo button, [data-testid^='indicador-'], [data-testid='tempos-faixa']").all();
  return Promise.all(itens.map(async (i) => (await i.boundingBox())!));
}

/** Abre o Dashboard numa janela com a resposta `muda` (leitura, custo...). Devolve a página e a cena para trocar a resposta. */
async function abre(browser: Browser, app: App, largura: number, altura: number, tema: "light" | "dark", muda: Record<string, unknown>, mobile = false) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, colorScheme: tema, hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage();
  const c = await cena(page, { dashboard: (p) => dashboardFalso(p, muda) });
  await page.goto(app.url("/"));
  await pronta(page);
  return { page, c, ctx };
}

const DOIS_ARQUIVOS = { leitura: { em: AGORA, orcaForaDesde: null, arquivosComErro: 2, arquivos: ["aa11bb22cc33", "dd44ee55ff66"] } };

test("AC-1: a 1272 × 649 o aviso tem 360 × 52 no canto de baixo à direita, acima do rodapé, sem tocar botão nem indicador, nos dois temas", async ({ browser, start }) => {
  const app = await start();
  for (const tema of ["dark", "light"] as const) {
    const { page, ctx } = await abre(browser, app, 1272, 649, tema, DOIS_ARQUIVOS);
    const b = await caixa(cartao(page));
    // a faixa do topo agora tem a factory, o período e o ao vivo: o aviso desce para o canto de baixo (tarefa 327)
    const rodape = await caixa(page.getByTestId("rodape"));
    expect(Math.abs(b.x + b.width - (1272 - 24)), tema).toBeLessThanOrEqual(8);
    expect(Math.abs(b.width - 360), tema).toBeLessThanOrEqual(1);
    expect(Math.abs(b.height - 52), tema).toBeLessThanOrEqual(1);
    expect(b.y + b.height, tema).toBeLessThanOrEqual(rodape.y);
    expect(b.y, tema).toBeGreaterThan(649 / 2);
    for (const botao of await page.locator(".periodo button").all()) expect(sobrepoe(b, await caixa(botao)), tema).toBe(false);
    for (const alvo of await alvos(page)) expect(sobrepoe(b, alvo), tema).toBe(false);
    await ctx.close();
  }
});

test("AC-2: a 984 × 662 o aviso fica dentro da janela e não cobre botão de período", async ({ browser, start }) => {
  const app = await start();
  const { page, ctx } = await abre(browser, app, 984, 662, "light", DOIS_ARQUIVOS);
  const b = await caixa(cartao(page));
  expect(b.x + b.width).toBeLessThanOrEqual(984);
  for (const botao of await page.locator(".periodo button").all()) expect(sobrepoe(b, await caixa(botao))).toBe(false);
  await ctx.close();
});

test("AC-3: no celular (390) o aviso fica logo abaixo da barra, com a largura da tela menos 16, e o x tem 44 px", async ({ browser, start }) => {
  const app = await start();
  const { page, ctx } = await abre(browser, app, 390, 844, "dark", DOIS_ARQUIVOS, true);
  const b = await caixa(cartao(page));
  const barra = await caixa(page.locator("header.top"));
  expect(Math.round(b.x)).toBe(8);
  expect(Math.round(b.width)).toBe(374);
  expect(b.y).toBeGreaterThanOrEqual(barra.y + barra.height);
  const x = await caixa(cartao(page).getByRole("button", { name: FECHAR }));
  expect(x.width).toBeGreaterThanOrEqual(44);
  expect(x.height).toBeGreaterThanOrEqual(44);
  await ctx.close();
});

test("AC-4: o x fecha, recarregar não traz de volta, e um arquivo com outra marca traz; sem localStorage, o x ainda fecha sem erro", async ({ browser, start }) => {
  const app = await start();
  const { page, c, ctx } = await abre(browser, app, 1272, 649, "light", DOIS_ARQUIVOS);
  await cartao(page).getByRole("button", { name: FECHAR }).click();
  await expect(cartao(page)).toHaveCount(0);
  await page.reload();
  await pronta(page);
  await expect(cartao(page)).toHaveCount(0);
  c.dashboard = (p) => dashboardFalso(p, { leitura: { em: AGORA, orcaForaDesde: null, arquivosComErro: 2, arquivos: ["aa11bb22cc33", "ee77ff88aa99"] } });
  await page.reload();
  await expect(cartao(page)).toHaveCount(1);
  await ctx.close();

  // sem localStorage: o x fecha na memória, e a página não acusa erro
  const sem = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  await sem.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("bloqueado"); } }));
  const p2 = await sem.newPage();
  const erros: string[] = [];
  p2.on("pageerror", (e) => erros.push(e.message));
  await cena(p2, { dashboard: (p) => dashboardFalso(p, DOIS_ARQUIVOS) });
  await p2.goto(app.url("/"));
  await pronta(p2);
  await cartao(p2).getByRole("button", { name: FECHAR }).click();
  await expect(cartao(p2)).toHaveCount(0);
  expect(erros).toEqual([]);
  await sem.close();
});

test("AC-5: o aviso é um status e não toma o foco", async ({ browser, start }) => {
  const app = await start();
  const { page, ctx } = await abre(browser, app, 1272, 649, "light", DOIS_ARQUIVOS);
  await expect(cartao(page)).toHaveAttribute("role", "status");
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");
  await ctx.close();
});

test("AC-6: com três avisos o cartão diz quantos são, e Ver detalhes abre a lista com as três frases e os links", async ({ browser, start }) => {
  const app = await start();
  const tres = {
    leitura: { em: AGORA, orcaForaDesde: "2026-12-22T21:35:00.000Z", arquivosComErro: 2, arquivos: ["aa11bb22cc33", "dd44ee55ff66"] },
    custo: { nanoUsd: 5_000_000_000, antes: 0, semPreco: 640, modelosSemPreco: ["claude-sonnet-5-6"] },
  };
  const { page, ctx } = await abre(browser, app, 1272, 649, "light", tres);
  await expect(cartao(page)).toContainText("3 avisos do painel");
  await cartao(page).getByRole("button", { name: "Ver detalhes" }).click();
  const lista = page.getByTestId("aviso-canto-lista");
  await expect(lista.getByTestId("aviso-frase")).toHaveText([
    "⚠ O painel não lê o Orca desde 22/12 18:35", "⚠ 2 arquivos não foram lidos", "⚠ 640 chamadas com custo não calculado",
  ]);
  await expect(lista.getByRole("link", { name: "Ver detalhes" })).toHaveCount(3);
  await ctx.close();
});
