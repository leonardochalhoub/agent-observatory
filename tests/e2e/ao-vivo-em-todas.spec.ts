// Ao vivo em todas as telas (folha ao-vivo-em-todas): a pílula em Traces, na página de um trace, em FinOps e em Desempenho; a forma inteira no Dashboard; a pausa única; a barra do celular; a lista de Traces com carregando e falha.
// Relógio falso do Playwright (page.clock): nenhum teste espera tempo real. Dados inventados (Loja Aurora, bot-aurora).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page, Route } from "@playwright/test";
import { expect, REPO, test } from "./app";
import { abre } from "./desenho-cena";

// os textos da barra do desenho (pt, es, en) saem da tabela de traduções, como o app os mostra
const arquitetura = JSON.parse(readFileSync(join(REPO, "src/i18n/arquitetura.json"), "utf8")) as Record<string, string[]>;

// 12:00:00 de Brasília, 2 de janeiro de 2027 (as datas trazem o ano)
const RELOGIO = new Date("2027-01-02T15:00:00.000Z");
// hora dos números que a rota diz em x-dados-de: 14:59:00Z é 11:59:00 de Brasília; 15:00:00Z é 12:00:00
const H1 = "2027-01-02T14:59:00.000Z";
const H2 = "2027-01-02T15:00:00.000Z";

const pilula = (page: Page) => page.locator(".ao-pilula");
const painel = (page: Page) => page.locator(".ao-painel");
// animações CSS andando agora (transição de botão não conta)
const andando = (page: Page) => page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation && a.playState === "running").length);
const rolaPagina = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);

type Pedidos = { n: number; urls: string[]; de: (rota: string) => number };

// EventSource falso (o teste manda os avisos com `manda`); pedidos a /api/ contados; relógio em 12:00 de Brasília
async function prepara(page: Page): Promise<Pedidos> {
  await page.addInitScript(() => {
    const w = window as any;
    w.__fontes = [];
    w.__vis = "visible";
    Object.defineProperty(document, "visibilityState", { get: () => w.__vis });
    w.EventSource = class extends EventTarget {
      constructor() {
        super();
        w.__fontes.push(this);
      }
      close() {}
    };
  });
  const pedidos: Pedidos = { n: 0, urls: [], de: (rota) => pedidos.urls.filter((u) => u.includes(rota)).length };
  await page.route("**/api/**", async (route) => {
    pedidos.n++;
    pedidos.urls.push(route.request().url());
    await route.continue();
  });
  await page.clock.install({ time: RELOGIO });
  return pedidos;
}

// um aviso com ts próprio (o repetido é descartado) e um runId (lista vazia não avisa ninguém)
let avisos = 0;
const manda = (page: Page) =>
  page.evaluate((ts) => (window as any).__fontes.at(-1)?.dispatchEvent(Object.assign(new Event("change"), { data: JSON.stringify({ ts, runIds: [1] }) })), `aviso-${++avisos}`);

// resposta real do servidor, com a hora dos números (x-dados-de); conta o pedido, porque o route.fetch não passa pelo contador
const com = (pedidos: Pedidos, hora: () => string) => async (route: Route) => {
  pedidos.n++;
  pedidos.urls.push(route.request().url());
  const r = await route.fetch();
  await route.fulfill({ response: r, headers: { ...r.headers(), "x-dados-de": hora() } });
};

test.describe("ao vivo em todas as telas", () => {
  // AT-1 [R-1, R-2, A-1]: o Dashboard tem a forma inteira na linha do quadro; um aviso troca o dado sem recarregar; 1272 × 649 não rola
  test("AT-1 Dashboard: a forma inteira na linha do quadro; um aviso troca o dado sem recarregar e a hora acompanha; 1272 × 649 não rola", async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: 1272, height: 649 });
    const pedidos = await prepara(page);
    let hora = H1;
    await page.route(/\/api\/quadro\?/, com(pedidos, () => hora));
    await page.goto(app.url("/"));
    await expect(page.locator("[data-testid=faixa] .ao-pilula")).toBeVisible();
    await expect(page.locator("[data-testid=faixa] .ao-hora")).toHaveText("11:59:00");
    await expect(page.locator("[data-testid=faixa] .ao-pilula .ao-pref")).toHaveText(/dados de/);
    expect(await rolaPagina(page), "o Dashboard não rola").toBeLessThanOrEqual(0);
    await page.evaluate(() => ((window as any).__mesma = true));
    const antes = pedidos.de("/api/quadro");
    hora = H2;
    await manda(page);
    await page.clock.runFor(2_200);
    await expect(page.locator("[data-testid=faixa] .ao-hora")).toHaveText("12:00:00");
    expect(pedidos.de("/api/quadro")).toBeGreaterThan(antes);
    expect(await page.evaluate(() => (window as any).__mesma), "sem recarregar").toBe(true);
  });

  // AT-2 [R-1, R-2]: a pílula da lista de Traces fica no alto, antes dos filtros; um aviso refaz a lista e a hora acompanha
  test("AT-2 Traces: a pílula fica no alto da lista, antes dos filtros; um aviso refaz a lista sem recarregar e a hora acompanha", async ({ page, start }) => {
    const app = await start();
    const pedidos = await prepara(page);
    let hora = H1;
    await page.route(/\/api\/traces\?/, com(pedidos, () => hora));
    await page.goto(app.url("/traces"));
    await expect(page.locator("[data-testid=faixa] .ao-pilula")).toBeVisible();
    const pilulaAqui = await page.locator("[data-testid=faixa] .ao-pilula").boundingBox();
    const filtros = await page.locator(".traces-filtros").boundingBox();
    expect(pilulaAqui!.y, "a pílula antes dos filtros").toBeLessThan(filtros!.y);
    await expect(page.locator("[data-testid=faixa] .ao-hora")).toHaveText("11:59:00");
    await page.evaluate(() => ((window as any).__mesma = true));
    const antes = pedidos.de("/api/traces?");
    hora = H2;
    await manda(page);
    // a lista de Traces se atualiza no mínimo de 15 s (ver o contrato): com 15,5 s de relógio o aviso já sobe
    await page.clock.runFor(15_500);
    await expect(page.locator("[data-testid=faixa] .ao-hora")).toHaveText("12:00:00");
    expect(pedidos.de("/api/traces?")).toBeGreaterThan(antes);
    expect(await page.evaluate(() => (window as any).__mesma), "sem recarregar").toBe(true);
  });

  // AT-3 [R-16]: enquanto a primeira resposta não chega, o aviso de carregando; com a resposta falhando, o de falha com "Tentar de novo"; nunca "0 de 0"
  test("AT-3 Traces: enquanto a primeira resposta não chega, o aviso de carregando; falhando, o de falha com Tentar de novo; nunca 0 de 0", async ({ page, start }) => {
    const app = await start();
    await prepara(page);
    let solta = () => {};
    const presa = new Promise<void>((r) => (solta = r));
    await page.route(/\/api\/traces\?/, async (route) => {
      await presa;
      await route.continue();
    });
    await page.goto(app.url("/traces"));
    await expect(page.getByText("Carregando", { exact: true })).toBeVisible();
    await expect(page.getByTestId("traces-contador")).toHaveText("");
    solta();
    await expect(page.getByText("Carregando", { exact: true })).toHaveCount(0);
    await page.unroute(/\/api\/traces\?/);
    await page.route(/\/api\/traces\?/, (route) => route.fulfill({ status: 500, body: "falhou" }));
    await page.reload();
    await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
    await expect(page.getByTestId("traces-contador")).toHaveText("");
    await expect(page.getByText(/0 de 0/)).toHaveCount(0);
  });

  // AT-4 [R-1, R-2, R-4]: a pílula da página de um trace fica na faixa; duas falhas dizem "Sem atualizar" com a última hora boa, sem deslocar o conteúdo
  test("AT-4 página de um trace: a pílula na faixa; duas falhas dizem Sem atualizar com a hora dos dados, sem deslocar o conteúdo", async ({ page, start }) => {
    const app = await start();
    await prepara(page);
    let falha = false;
    // trace sintético pela rota (como em trace-cabecalho.spec.ts): o id 9400 não existe no servidor de teste
    const trace = { id: 9400, name: "Worker sintético", papel: "worker", especialista: "agentspec:python:python-developer", project: "repo-a", tarefa: "Folha A", semProva: null, model: "claude-sonnet-5-5", effort: "low", temperature: "1,0 · padrão fixo da API", startedAt: "2026-12-13T12:00:00.000Z", endedAt: "2026-12-13T12:01:30.000Z", durationMs: 90_000, tokens: 1_000, nanoUsd: 2_500_000_000, spans: 12, tools: 4, errors: 1, status: "done", tokensBy: { input: 100, output: 200, cacheWriteShort: 300, cacheWriteLong: 0, cacheRead: 400 }, turnos: 3, chamadas: 5, contextoMax: 123_456 };
    const detalhe = { trace, pai: null, filhos: [] };
    const passos = { recebeu: null, entregou: null, contexto: [], passos: [], total: 0, ferramentas: 0, erros: 0 };
    await page.route(/\/api\/traces\/9400$/, (route) => (falha ? route.fulfill({ status: 500, body: "falhou" }) : route.fulfill({ json: detalhe, headers: { "x-dados-de": H1 } })));
    await page.route(/\/api\/traces\/9400\/passos$/, (route) => (falha ? route.fulfill({ status: 500, body: "falhou" }) : route.fulfill({ json: passos, headers: { "x-dados-de": H1 } })));
    await page.goto(app.url("/traces/9400"));
    const nome = page.locator(".tno-topo h1");
    const na = page.locator("[data-testid=faixa] .ao-pilula");
    await expect(na).toBeVisible();
    const titulo = await nome.boundingBox();
    expect((await na.boundingBox())!.y, "na faixa, acima do nome").toBeLessThan(titulo!.y);
    await expect(page.locator("[data-testid=faixa] .ao-hora")).toHaveText("11:59:00");
    const antes = await nome.boundingBox();
    falha = true;
    // o pedido dela espera o minimo da tela (10 s); a primeira falha e a nova tentativa (2 s) dão duas falhas
    await manda(page);
    await page.clock.runFor(10_500);
    await page.clock.runFor(2_500);
    await expect(na).toHaveAttribute("data-estado", "parado");
    await expect(na.locator(".ao-rotulo")).toHaveText("Sem atualizar");
    await expect(page.locator("[data-testid=faixa] .ao-hora")).toHaveText("11:59:00");
    const depois = await nome.boundingBox();
    expect(depois!.y, "o título não sai do lugar").toBe(antes!.y);
    expect(depois!.x, "o título não sai do lugar").toBe(antes!.x);
    await expect(page.locator(".stale")).toHaveCount(0);
  });

  // AT-5 [R-1, R-2]: a pílula da FinOps fica no alto; um aviso refaz a carga em até 30 s, sem recarregar
  test("AT-5 FinOps: a pílula no alto; um aviso refaz a carga em até 30 s, sem recarregar, e a hora acompanha", async ({ page, start }) => {
    const app = await start();
    const pedidos = await prepara(page);
    let hora = H1;
    await page.route(/\/api\/finops\?/, com(pedidos, () => hora));
    await page.goto(app.url("/finops"));
    await expect(page.locator("[data-testid=faixa] .ao-pilula")).toBeVisible();
    await expect(page.locator("[data-testid=faixa] .ao-hora")).toHaveText("11:59:00");
    await page.evaluate(() => ((window as any).__mesma = true));
    const antes = pedidos.de("/api/finops?");
    hora = H2;
    await manda(page);
    await page.clock.runFor(30_500);
    await expect(page.locator("[data-testid=faixa] .ao-hora")).toHaveText("12:00:00");
    expect(pedidos.de("/api/finops?")).toBeGreaterThan(antes);
    expect(await page.evaluate(() => (window as any).__mesma), "sem recarregar").toBe(true);
  });

  // AT-6 [B-2]: a pílula do Desempenho fica no cabeçalho; o tempo escolhido abre marcado e vale depois de recarregar
  test("AT-6 Desempenho: a pílula no cabeçalho; o tempo escolhido abre marcado e vale depois de recarregar", async ({ page, start }) => {
    const app = await start();
    await prepara(page);
    await page.goto(app.url("/desempenho"));
    await expect(page.locator("[data-testid=faixa] .ao-pilula")).toBeVisible();
    await page.locator("[data-testid=faixa] .ao-vivo > button").click();
    await expect(painel(page)).toBeVisible();
    await page.getByRole("radio", { name: /^(✓ )?30 s$/ }).click();
    await page.reload();
    await page.locator("[data-testid=faixa] .ao-vivo > button").click();
    await expect(page.getByRole("radio", { name: /30 s/ })).toHaveAttribute("aria-checked", "true");
  });

  // AT-7 [R-9, B-5, R-7]: sem "Pausar movimento" no quadro nem na arquitetura; pausar pela pílula para dados e movimento, e zero pedidos em 10 s
  test("AT-7 pausa: sem Pausar movimento no quadro nem na arquitetura; a pílula pausa dados e movimento, com zero pedidos em 10 s", async ({ page, start }) => {
    const app = await start();
    const pedidos = await prepara(page);
    await page.goto(app.url("/"));
    await expect(page.locator("[data-testid=faixa] .ao-pilula")).toBeVisible();
    await expect(page.getByTestId("quadro-pausa")).toHaveCount(0);
    await expect(page.getByText("Pausar movimento")).toHaveCount(0);
    await page.locator("[data-testid=faixa] .ao-vivo > button").click();
    await page.locator(".ao-pausa").click();
    await expect(pilula(page)).toHaveAttribute("data-estado", "pausado");
    await expect(page.getByTestId("quadro")).toHaveAttribute("data-pausado", "");
    await expect.poll(() => andando(page)).toBe(0);
    await page.keyboard.press("Escape");
    const parado = pedidos.n;
    await manda(page);
    await page.clock.runFor(10_000);
    expect(pedidos.n, "pausada, nenhum pedido").toBe(parado);
    // a arquitetura: a barra do desenho não tem o botão de pausar do movimento
    await abre(page, app, 1272, 649);
    await expect(page.locator(".graph-bar").getByRole("button", { name: "Pausar movimento", exact: true })).toHaveCount(0);
  });

  // AT-8 [R-17, B-8, A-11]: a 390 e a 360, nos três idiomas: aproximar, afastar, Centralizar tudo e Mais numa linha, com 44 px; "Ir ao SUPERVISOR" só dentro de Mais
  for (const [largura, altura, idioma] of [
    [390, 844, "pt"],
    [360, 740, "pt"],
    [390, 844, "es"],
    [360, 740, "es"],
    [390, 844, "en"],
    [360, 740, "en"],
  ] as const) {
    test(`AT-8 ${largura} px, ${idioma}: a barra do desenho tem aproximar, afastar, Centralizar tudo e Mais numa linha, com 44 px; Ir ao SUPERVISOR fica dentro de Mais`, async ({ page, start }) => {
      const app = await start();
      await prepara(page);
      const nomeDe = (chave: string) => (idioma === "pt" ? chave : arquitetura[chave]![idioma === "es" ? 0 : 1]!);
      const mais = idioma === "pt" ? "Mais" : idioma === "es" ? "Más" : "More";
      await abre(page, app, largura, altura, idioma);
      const barra = page.locator(".graph-bar");
      const botao = (nome: string) => (nome === mais ? barra.locator(".barra-mais") : barra.getByRole("button", { name: nome, exact: true }));
      const linha = [nomeDe("Aproximar"), nomeDe("Afastar"), nomeDe("Centralizar tudo"), mais];
      const caixas = await Promise.all(linha.map(async (n) => (await botao(n).boundingBox())!));
      for (const c of caixas) {
        expect(Math.min(c.width, c.height), "44 px").toBeGreaterThanOrEqual(44);
        expect(Math.abs(c.y - caixas[0]!.y), "uma linha").toBeLessThanOrEqual(1);
      }
      await expect(barra.getByRole("button", { name: nomeDe("Ir ao SUPERVISOR"), exact: true })).toBeHidden();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "sem rolagem lateral").toBe(true);
    });
  }

  // AT-9 [B-6, A-2]: com o sistema pedindo menos movimento, nenhuma animação roda e os dados seguem ao vivo (a pausa não começa sozinha)
  test("AT-9 movimento reduzido: nenhuma animação roda e os dados seguem ao vivo, sem pausa por causa do sistema", async ({ page, start }) => {
    const app = await start();
    await page.emulateMedia({ reducedMotion: "reduce" });
    const pedidos = await prepara(page);
    await page.goto(app.url("/"));
    await expect(page.locator("[data-testid=faixa] .ao-pilula")).toHaveAttribute("data-estado", "vivo");
    expect(await page.evaluate(() => document.documentElement.hasAttribute("data-pausado")), "a página não começa pausada").toBe(false);
    await expect.poll(() => andando(page)).toBe(0);
    const antes = pedidos.de("/api/quadro");
    await manda(page);
    await page.clock.runFor(2_200);
    // o pedido chega ao contador depois que o relógio falso anda
    await expect.poll(() => pedidos.de("/api/quadro"), "os dados seguem").toBeGreaterThan(antes);
  });

  // AT-10 [R-4, B-4]: falha no Dashboard: sem a faixa .stale; a pílula diz "Sem atualizar" com a última hora boa; o quadro não sai do lugar
  test("AT-10 falha no Dashboard: sem a faixa .stale; a pílula diz Sem atualizar; o quadro não sai do lugar", async ({ page, start }) => {
    const app = await start();
    await prepara(page);
    await page.goto(app.url("/"));
    await expect(page.locator("[data-testid=faixa] .ao-pilula")).toBeVisible();
    const antes = await page.getByTestId("quadro").boundingBox();
    await page.route(/\/api\/quadro\?/, (route) => route.fulfill({ status: 500, body: "falhou" }));
    await manda(page);
    await page.clock.runFor(2_200);
    await page.clock.runFor(2_200);
    await expect(page.locator("[data-testid=faixa] .ao-rotulo")).toHaveText("Sem atualizar");
    await expect(page.locator(".stale")).toHaveCount(0);
    const depois = await page.getByTestId("quadro").boundingBox();
    expect(depois!.y, "o quadro não sai do lugar").toBe(antes!.y);
  });

  // AT-11 [B-9, D16, F7]: a pílula nasce com 32 px e a largura final; quando a hora chega, a largura não muda; nunca diz "reconectando"
  test("AT-11 largura final: a pílula nasce com 32 px e a mesma largura quando a hora chega; nunca diz reconectando", async ({ page, start }) => {
    const app = await start();
    await prepara(page);
    let solta = () => {};
    const presa = new Promise<void>((r) => (solta = r));
    await page.route(/\/api\/traces\?/, async (route) => {
      await presa;
      await route.continue();
    });
    await page.goto(app.url("/traces"));
    const na = page.locator("[data-testid=faixa] .ao-pilula");
    await expect(na).toBeVisible();
    await page.clock.runFor(1_000);
    const primeira = (await na.boundingBox())!;
    expect(Math.round(primeira.height), "altura final").toBe(28); // tarefa 327: na faixa a pílula tem 28 px
    expect(await page.locator("body").innerText(), "nunca reconectando").not.toMatch(/reconectando/);
    solta();
    await expect(page.getByText("Carregando", { exact: true })).toHaveCount(0);
    await page.clock.runFor(1_000);
    const depois = (await na.boundingBox())!;
    expect(Math.abs(depois.width - primeira.width), "a largura não muda com a hora").toBeLessThanOrEqual(0.5);
    expect(Math.abs(depois.height - primeira.height)).toBeLessThanOrEqual(0.5);
  });
});
