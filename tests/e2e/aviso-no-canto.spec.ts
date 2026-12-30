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

const SEM_PRECO = { custo: { nanoUsd: 5_000_000_000, antes: 0, semPreco: 640, modelosSemPreco: ["claude-sonnet-5-6"] } };
const COMBOS = [["pt", "light"], ["pt", "dark"], ["en", "light"], ["en", "dark"], ["es", "light"], ["es", "dark"]] as const;

/** Celular 390 × 844 no idioma e no tema pedidos, com um custo sem preço (o aviso aparece). */
async function abreCelular(browser: Browser, app: App, idioma: "pt" | "en" | "es", tema: "light" | "dark") {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: tema, hasTouch: true, isMobile: true });
  await ctx.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
  const page = await ctx.newPage();
  await cena(page, { dashboard: (p) => dashboardFalso(p, SEM_PRECO) });
  await page.goto(app.url("/"));
  await pronta(page);
  return { page, ctx };
}

test("AC-3: no celular (390) o aviso entra no fluxo, 10 px abaixo da barra do período e 8 px acima dos indicadores, com a largura deles; o x tem 44 px, nos seis casos", async ({ browser, start }) => {
  const app = await start();
  for (const [idioma, tema] of COMBOS) {
    const onde = `${idioma} ${tema}`;
    const { page, ctx } = await abreCelular(browser, app, idioma, tema);
    const b = await caixa(cartao(page));
    const periodo = await caixa(page.locator(".dashboard-cab").first());
    const indicadores = await caixa(page.getByTestId("indicadores"));
    expect(await cartao(page).evaluate((e) => getComputedStyle(e).position), onde).toBe("static");
    expect(Math.abs(b.x - indicadores.x), `${onde}: alinhado aos indicadores`).toBeLessThanOrEqual(1);
    expect(Math.abs(b.width - indicadores.width), `${onde}: mesma largura dos indicadores`).toBeLessThanOrEqual(1);
    expect(Math.abs(b.y - (periodo.y + periodo.height) - 10), `${onde}: 10 px abaixo da barra do período`).toBeLessThanOrEqual(1);
    expect(Math.abs(indicadores.y - (b.y + b.height) - 8), `${onde}: 8 px acima dos indicadores`).toBeLessThanOrEqual(1);
    const x = await caixa(cartao(page).locator(".aviso-canto-x"));
    expect(x.width, onde).toBeGreaterThanOrEqual(44);
    expect(x.height, onde).toBeGreaterThanOrEqual(44);
    await ctx.close();
  }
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

test("AC-7: no celular (390), com o ⓘ do custo aberto, o aviso não cobre o painel, e um toque na primeira linha do painel chega ao painel, nos seis casos", async ({ browser, start }) => {
  const app = await start();
  for (const [idioma, tema] of COMBOS) {
    const onde = `${idioma} ${tema}`;
    const { page, ctx } = await abreCelular(browser, app, idioma, tema);
    await page.locator("[data-testid=indicador-custo] .indicador-info").click();
    const painel = page.locator(".indicador-meta").first();
    await expect(painel, onde).toBeVisible();
    const p = await caixa(painel);
    expect(sobrepoe(await caixa(cartao(page)), p), `${onde}: o aviso cobre o painel do ⓘ`).toBe(false);
    const chegaAoPainel = await page.evaluate(
      ([x, y]: [number, number]) => !!document.elementFromPoint(x, y)?.closest(".indicador-meta"),
      [p.x + p.width / 2, p.y + 40] as [number, number],
    );
    expect(chegaAoPainel, `${onde}: o toque na primeira linha do painel não chega ao painel`).toBe(true);
    await ctx.close();
  }
});

test("AC-8: no celular (390), ao rolar em 0, 150 e 300 px nenhum texto nem controle fica sob o aviso, nos seis casos", async ({ browser, start }) => {
  const app = await start();
  for (const [idioma, tema] of COMBOS) {
    const { page, ctx } = await abreCelular(browser, app, idioma, tema);
    for (const y of [0, 150, 300]) {
      const onde = `${idioma} ${tema} a ${y} px`;
      await page.evaluate((s: number) => window.scrollTo(0, s), y);
      await expect.poll(() => page.evaluate(() => window.scrollY), { message: `${onde}: rolagem` }).toBe(y);
      const sob = await page.evaluate(() => {
        const aviso = document.querySelector<HTMLElement>("[data-testid='aviso-canto']");
        if (!aviso) return ["sem aviso"];
        const r = aviso.getBoundingClientRect();
        return Array.from(document.querySelectorAll<HTMLElement>("body *"))
          .filter((el) => el.childElementCount === 0 && !aviso.contains(el))
          .filter((el) => {
            const b = el.getBoundingClientRect();
            return b.width > 0 && b.height > 0 && r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom;
          })
          .map((el) => (el.textContent ?? el.tagName).trim().slice(0, 50));
      });
      expect(sob, `${onde}: sob o aviso`).toEqual([]);
    }
    await ctx.close();
  }
});

test("AC-9: no celular (390) a frase e os controles do aviso cabem, com 44 px de altura, e a página não rola para o lado, nos seis casos", async ({ browser, start }) => {
  const app = await start();
  for (const [idioma, tema] of COMBOS) {
    const onde = `${idioma} ${tema}`;
    const { page, ctx } = await abreCelular(browser, app, idioma, tema);
    const frase = await page.getByTestId("aviso-frase").first().evaluate((e) => e.scrollWidth <= e.clientWidth);
    expect(frase, `${onde}: frase cortada`).toBe(true);
    for (const controle of await cartao(page).locator("button, a").all()) {
      const b = await caixa(controle);
      expect(b.x, onde).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, onde).toBeLessThanOrEqual(390);
      expect(b.height, `${onde}: controle com menos de 44 px`).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${onde}: rola para o lado`).toBe(true);
    await ctx.close();
  }
});
