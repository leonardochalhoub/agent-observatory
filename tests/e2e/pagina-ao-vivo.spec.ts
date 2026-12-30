// Página da tarefa ao vivo (folha pagina-ao-vivo): R-1, R-2, R-4 a R-8, A-1 a A-5 e o lugar da pílula na página da tarefa.
// Relógio falso do Playwright: nenhum teste espera tempo real. Dados inventados (Loja Aurora); o repositório é público.
// Contas: a página busca no máximo a cada 10 s (o mínimo desta tela) e o tempo escolhido vale quando é maior.
// Por isso a espera depois de um aviso é PASSO_MIN_MS: 10 s do mínimo mais 10% de folga.
import { mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page, Route } from "@playwright/test";
import { gravaSpec, specTexto } from "../unit/spec-fixture";
import { type App, expect, test } from "./app";

// 12:00:00 de Brasília (15:00:00Z). A hora dos dados sai no cabeçalho x-dados-de, em UTC.
const RELOGIO = new Date("2027-01-02T15:00:00.000Z");
const H_BOA = "2027-01-02T14:59:50.000Z"; // 11:59:50: os dados que a página mostra no começo
const PASSO_MIN_MS = 11_000; // 10 s (mínimo da tela) + 10% de folga
const NOME_LONGO = "Loja Aurora de Cabeceiras Mercantis Internacionais do Vale do Sol Nascente";
const CAMINHO_LONGO = {
  passos: [
    { tipo: "factory", nome: NOME_LONGO, href: "/factories/loja-aurora-longa" },
    { tipo: "tarefa", nome: "Vitrine nova da Loja Aurora, com um título comprido o bastante para ocupar a linha da página", href: "/tarefas/77" },
  ],
  abas: { tarefas: { href: "/tarefas?factory=loja-aurora-longa", n: 13, por: "Loja Aurora" }, execucoes: { href: "/execucoes?tarefa=77", n: 2, por: "Vitrine" }, traces: { href: "/traces?tarefa=77", n: 1199, por: "Vitrine" } },
};
const TITULO = "Vitrine nova da Loja Aurora, com um título comprido o bastante para ocupar a linha da página";
const HORA = 3_600_000;
const AGORA = RELOGIO.getTime();
const iso = (ms: number) => new Date(ms).toISOString();

const metrica = (nanoUsd: number | null, calls: number, tokens: number, durationMs: number | null) => ({
  tokens: { input: tokens, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: tokens },
  nanoUsd, missing: 0, calls, startedAt: null, endedAt: null, durationMs, agents: calls,
});
const estado = (codigo: string, texto: string) => ({ codigo, texto, motivo: null, prova: "registro da Orca" });
const despacho = (n: number) => ({
  ref: `ctx_${n}b`, latest: null, titulo: `Etapa sintética ${n}`, estado: "working", inicio: iso(AGORA - (9 - n) * HORA), fim: null,
  execucoes: [] as number[], semSessao: false, supervisor: null, parado: false, total: metrica(1_250_000_000 * n, 3, 500_000, 300_000),
  ultimoEvento: null, estadoAgente: estado("andamento", "Em andamento"),
});
/** A tarefa 77 inventada: o nome do bot é o dado que muda nos testes (aparece na faixa das etiquetas). */
const corpo = (bot = "bot-aurora") => {
  const despachos = [despacho(1), despacho(2)];
  return {
    tarefa: {
      numero: 77, titulo: TITULO, resumo: "Resumo inventado da Loja Aurora.", estado: "in_progress", bot,
      criadaEm: iso(AGORA - 9 * HORA), atualizadaEm: iso(AGORA), despachos, execucoes: [] as number[], total: metrica(6_250_000_000, 9, 1_500_000, 900_000),
    },
    despachos,
  };
};
type Corpo = ReturnType<typeof corpo>;

/** O que a rota da tarefa responde: os dados, a hora deles, o status e se a resposta está presa até `solta`. */
type Cena = { dados: Corpo; hora: string; status: number; segura: boolean; presas: Route[]; pedidos: number };
const cena = (over: Partial<Cena> = {}): Cena => ({ dados: corpo(), hora: H_BOA, status: 200, segura: false, presas: [], pedidos: 0, ...over });

type Inicio = (o?: { env?: Record<string, string | undefined> }) => Promise<App>;

/** Rota de `/api/tarefas/<n>` (só essa URL; `/spec`, `/api/caminho` e as outras seguem para o servidor). */
async function rota(page: Page, numero: string, c: Cena) {
  await page.route(`**/api/tarefas/${numero}`, async (r) => {
    c.pedidos++;
    if (c.status !== 200) return r.fulfill({ status: c.status, json: { erro: "falha inventada" } });
    if (c.segura) return void c.presas.push(r);
    return r.fulfill({ json: c.dados, headers: { "x-dados-de": c.hora } });
  });
}

/** Libera as respostas presas com o que a cena tem agora. */
async function solta(c: Cena) {
  for (const r of c.presas.splice(0)) await r.fulfill({ json: c.dados, headers: { "x-dados-de": c.hora } });
}

/**
 * Abre a tarefa 77 com o relógio falso, um EventSource falso (o teste manda os avisos e vê se a conexão fechou) e a rota da cena.
 * `apis` guarda cada pedido ao servidor. O registro de specs é sempre uma pasta nova: nunca o da máquina.
 */
async function abre(page: Page, start: Inicio, opts: { caminho?: string; c?: Partial<Cena>; registro?: string; env?: Record<string, string> } = {}) {
  const registro = opts.registro ?? mkdtempSync(join(tmpdir(), "obs-spec-"));
  const app = await start({ env: { FACTORY_SPECS_DIR: registro, ...opts.env } });
  const c = cena(opts.c);
  await page.addInitScript(() => {
    const w = window as any;
    w.__fontes = [];
    w.__vis = "visible";
    Object.defineProperty(document, "visibilityState", { get: () => w.__vis });
    w.EventSource = class extends EventTarget {
      fechada = false;
      constructor() {
        super();
        w.__fontes.push(this);
      }
      close() {
        this.fechada = true;
      }
    };
  });
  await page.clock.install({ time: RELOGIO });
  const apis: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/")) apis.push(r.url());
  });
  // o resto da API (caminho, histórias) responde com a hora real do servidor de teste; a pílula mostra a mais antiga entre as buscas,
  // então toda resposta leva a hora da cena (a rota da tarefa, registrada depois, ganha desta)
  await page.route("**/api/**", async (r) => {
    // o teste pode acabar (e o servidor fechar) com um pedido no meio: aí o pedido só é largado
    try {
      const resposta = await r.fetch();
      await r.fulfill({ response: resposta, headers: { ...resposta.headers(), "x-dados-de": c.hora } });
    } catch {
      await r.abort().catch(() => {});
    }
  });
  await rota(page, "77", c);
  await page.goto(app.url(opts.caminho ?? "/tarefas/77"));
  return { app, c, apis, registro };
}

let avisos = 0;
/** Um aviso do servidor: a conexão ao vivo entrega e a página decide se busca. */
const manda = (page: Page) =>
  page.evaluate((ts) => (window as any).__fontes.at(-1)?.dispatchEvent(Object.assign(new Event("change"), { data: JSON.stringify({ ts, runIds: [1] }) })), `aviso-${++avisos}`);

const pilula = (page: Page) => page.locator(".ao-pilula");
const painel = (page: Page) => page.locator(".ao-painel");
/** Animações CSS rodando agora (transição de botão não conta). */
const andando = (page: Page) => page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation && a.playState === "running").length);
/** O tempo com o nome exato; o escolhido ganha "✓ " na frente, por isso a expressão aceita o prefixo. */
const tempo = (page: Page, nome: string) => painel(page).getByRole("radio", { name: new RegExp(`(^|✓ )${nome}$`) });

async function abrePainel(page: Page) {
  // clicar na pílula com o painel aberto o fecharia
  if (!(await painel(page).isVisible())) await page.locator(".ao-vivo > button").click();
  await expect(painel(page)).toBeVisible();
}

/** A faixa do topo: a caixa dela, a pílula, o nome da factory, a seta, o caminho (se há) e quanto a página rola. */
async function faixa(page: Page) {
  const pega = async (sel: string) => (await page.locator(sel).first().boundingBox())!;
  const caminhoEl = page.getByTestId("caminho");
  const caminho = (await caminhoEl.count()) > 0 ? await caminhoEl.boundingBox() : null;
  return {
    f: await pega('[data-testid="faixa"]'),
    p: await pega(".faixa > .ao-vivo"),
    botao: await pega(".faixa > .ao-vivo > button"),
    pil: await pega(".faixa > .ao-vivo .ao-pilula"),
    nome: await pega(".faixa-pilula .faixa-nome"),
    seta: await pega('[data-testid="faixa-seta"]'),
    caminho,
    rola: await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]),
  };
}
const semSobrepor = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
  a.x + a.width <= b.x + 0.5 || b.x + b.width <= a.x + 0.5 || a.y + a.height <= b.y + 0.5 || b.y + b.height <= a.y + 0.5;
const dentroDe = (a: { y: number; height: number }, b: { y: number; height: number }) => a.y >= b.y - 0.5 && a.y + a.height <= b.y + b.height + 0.5;
const seSobrepoem = (a: { y: number; height: number }, b: { y: number; height: number }) => a.y < b.y + b.height && b.y < a.y + a.height;

test.describe("página da tarefa ao vivo", () => {
  // PA-1 [R-1, A-1]: um dado que muda chega sem recarregar; a hora da pílula acompanha
  test("PA-1 [R-1, A-1] um aviso traz o dado novo sem recarregar, dentro do mínimo da tela, e a hora da pílula acompanha", async ({ page, start }) => {
    const { c } = await abre(page, start);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(TITULO);
    await expect(page.getByTestId("tarefa-faixa")).toContainText("bot-aurora");
    await page.evaluate(() => ((window as any).__mesma = true));
    c.dados = corpo("bot-nova");
    c.hora = "2027-01-02T15:00:00.000Z"; // 12:00:00
    await manda(page);
    await page.clock.runFor(PASSO_MIN_MS);
    await expect(page.getByTestId("tarefa-faixa")).toContainText("bot-nova");
    expect(await page.evaluate(() => (window as any).__mesma), "sem recarregar").toBe(true);
    await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
    await expect(page.locator(".ao-hora")).toHaveText("12:00:00");
  });

  // PA-2 [R-1]: sem aviso nenhum, a página busca sozinha, rodada após rodada (a base busca uma vez só, 10 s depois de abrir)
  test("PA-2 [R-1] sem aviso, a página busca sozinha a cada 10 s, rodada após rodada, e mostra o que mudou no servidor", async ({ page, start }) => {
    const { c } = await abre(page, start);
    await expect(page.getByTestId("tarefa-faixa")).toContainText("bot-aurora");
    c.dados = corpo("bot-sozinha");
    await page.clock.runFor(PASSO_MIN_MS);
    await expect(page.getByTestId("tarefa-faixa")).toContainText("bot-sozinha");
    c.dados = corpo("bot-de-novo");
    await page.clock.runFor(PASSO_MIN_MS);
    await expect(page.getByTestId("tarefa-faixa")).toContainText("bot-de-novo");
  });

  // PA-3 [R-2, R-3, A-1]: a pílula fica na faixa do topo, à direita do nome da factory; a 1272 e a 984 mostra a hora; a 390 vira sinal e seta, com o nome da factory legível (100 px); a faixa não cresce e a página não rola
  test("PA-3 [R-2, R-3, A-1] a pílula fica na faixa do topo, à direita do nome da factory; a 1272 e 984 mostra a hora; a 390 deixa o nome com 100 px; a faixa não cresce e a página não rola", async ({ page, start }) => {
    await page.setViewportSize({ width: 1272, height: 649 });
    await abre(page, start);
    await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
    await expect(page.locator(".ao-pilula")).toHaveCount(1);
    await expect(page.locator(".ao-sinal .anel-v")).toHaveCount(2); // R-3: dois anéis, como o "ao vivo" da TV
    await expect(page.locator(".ao-vivo > button")).toHaveAccessibleName(/^Ao vivo, dados de \d{2}:\d{2}:\d{2}\. Abrir a pausa e os tempos$/);
    for (const [w, h, altura] of [
      [1272, 649, 40.5], // 40 px: a altura fixa da faixa (factory-no-topo.css, min-width 900)
      [984, 662, 40.5],
      [390, 844, 48.5], // 48 px: o mínimo da faixa no celular, igual à base
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      const d = await faixa(page);
      expect(dentroDe(d.p, d.f), `${w}: a pílula dentro da faixa`).toBe(true);
      expect(d.p.x >= d.nome.x + d.nome.width, `${w}: à direita do nome da factory`).toBe(true);
      expect(d.f.height, `${w}: a faixa não cresce`).toBeLessThanOrEqual(altura);
      expect(d.p.x + d.p.width <= w && d.p.x >= 0, `${w}: dentro da janela`).toBe(true);
      expect(d.rola[0] <= 0 && d.rola[1] <= 0, `${w}: sem rolagem`).toBe(true);
      expect(semSobrepor(d.p, d.seta), `${w}: sem encostar na seta`).toBe(true);
      if (d.caminho) expect(semSobrepor(d.p, d.caminho), `${w}: sem encostar no caminho`).toBe(true);
      if (w >= 900) {
        // a pílula tem a altura do seletor de factory (28 px), com a mesma borda
        expect(d.pil.height <= 28.5, `${w}: pílula com 28 px (medido ${d.pil.height})`).toBe(true);
        // a hora aparece na pílula (a 1272 e a 984), igual à lista de Tarefas
        await expect(page.locator(".faixa > .ao-vivo .ao-hora"), `${w}: a hora aparece`).toHaveText(/^\d{2}:\d{2}:\d{2}$/);
        await expect(page.locator(".faixa > .ao-vivo .ao-hora"), `${w}: a hora aparece`).toBeVisible();
      } else {
        // a 390 a pílula é só o sinal e a seta, com 44 px de área de toque; o nome da factory fica com 100 px ou mais
        expect(d.botao.width >= 44 && d.botao.height >= 44, `${w}: área de toque de 44 px (medido ${d.botao.width}x${d.botao.height})`).toBe(true);
        expect(d.nome.width >= 100, `${w}: o nome da factory com 100 px ou mais (medido ${d.nome.width})`).toBe(true);
      }
    }
  });

  // PA-4 [R-4, A-3]: falha: a pílula diz "Sem atualizar" com a hora dos dados que mostra; o conteúdo não muda de lugar
  test("PA-4 [R-4, A-3] com a resposta falhando, o conteúdo fica no mesmo lugar e a pílula diz 'Sem atualizar' com a hora dos dados bons", async ({ page, start }) => {
    const { c } = await abre(page, start);
    await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
    const antes = { titulo: (await page.locator("h1").boundingBox())!, centro: (await page.locator(".tarefa-centro").boundingBox())! };
    c.status = 500;
    await manda(page);
    // 25 s: a primeira falha vem na busca de 10 s, a segunda em 2 s depois (duas falhas = "parado", data.ts); a hora dos dados (11:59:50) ainda tem menos de 60 s
    await page.clock.runFor(25_000);
    await expect(pilula(page)).toHaveAttribute("data-estado", "parado");
    await expect(page.locator(".ao-rotulo")).toHaveText("Sem atualizar");
    await expect(page.locator(".ao-hora")).toHaveText("11:59:50");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(TITULO);
    const depois = { titulo: (await page.locator("h1").boundingBox())!, centro: (await page.locator(".tarefa-centro").boundingBox())! };
    expect(Math.abs(depois.titulo.y - antes.titulo.y), "o título não sai do lugar").toBeLessThanOrEqual(0.5);
    expect(Math.abs(depois.centro.y - antes.centro.y), "o conteúdo não sai do lugar").toBeLessThanOrEqual(0);
    await expect(page.locator(".stale")).toHaveCount(0); // o aviso de antes fica só na pílula (R-4)
  });

  // PA-5 [R-5, A-4, D3]: pausada, a pílula diz a última foto e para o sinal; 10 s sem pedido nem animação; volta da aba, aviso e resposta presa não mexem
  test("PA-5 [R-5, A-4, D3] pausada, a pílula diz a última foto e o sinal para; 10 s sem pedido nem animação; volta da aba, aviso e resposta presa não mexem", async ({ page, start }) => {
    const { c, apis } = await abre(page, start);
    await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
    // ao vivo, os anéis andam: sem isto, "nada anda" passaria numa tela sem sinal
    await expect.poll(() => andando(page)).toBeGreaterThan(0);
    // o primeiro dado já está na tela: sem isto, sob carga a busca presa seria a primeira, e a pausa a descartaria
    await expect(page.getByTestId("tarefa-faixa")).toContainText("bot-aurora");
    // uma busca sai agora e fica presa; a pausa vem antes de ela chegar
    c.segura = true;
    c.dados = corpo("bot-antes-da-pausa");
    await manda(page);
    await page.clock.runFor(PASSO_MIN_MS);
    expect(c.presas.length, "a busca presa saiu").toBe(1);
    await abrePainel(page);
    await page.locator(".ao-pausa").click();
    await expect(pilula(page)).toHaveAttribute("data-estado", "pausado");
    await expect(page.locator(".ao-rotulo")).toHaveText("Pausado");
    await expect(pilula(page)).toContainText("última foto 11:59:50");
    await expect(page.locator(".ao-sinal .anel-v")).toHaveCount(0);
    await expect(page.locator(".ao-sinal svg.pausa")).toBeVisible();
    await expect(page.locator(".ao-pausa")).toHaveAccessibleDescription("Para os dados e o movimento da tela. Os agentes continuam trabalhando.");
    await expect.poll(() => andando(page)).toBe(0);
    // a resposta que saiu antes da pausa chega agora e não troca a tela
    await solta(c);
    await page.clock.runFor(1_000);
    await expect(page.getByTestId("tarefa-faixa")).toContainText("bot-aurora");
    await expect(page.getByTestId("tarefa-faixa")).not.toContainText("bot-antes-da-pausa");
    // 10 s pausada: nenhum pedido ao servidor e a conexão ao vivo fechada
    const pedidos = c.pedidos;
    const pedidosAoServidor = apis.length;
    await manda(page);
    await page.clock.runFor(10_000);
    expect(c.pedidos, "sem pedido da tarefa").toBe(pedidos);
    expect(apis.length, "sem pedido nenhum ao servidor").toBe(pedidosAoServidor);
    expect(await page.evaluate(() => (window as any).__fontes.at(-1).fechada), "a conexão ao vivo fechada").toBe(true);
    // volta da aba com a tela pausada: nada é pedido
    await page.evaluate(() => {
      (window as any).__vis = "hidden";
      document.dispatchEvent(new Event("visibilitychange"));
      (window as any).__vis = "visible";
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(2_000);
    expect(c.pedidos, "volta da aba não pede").toBe(pedidos);
    await expect.poll(() => andando(page)).toBe(0);
  });

  // PA-6 [R-6, R-7]: retomar pede na hora; recarregar volta ao vivo (a pausa não sobrevive)
  test("PA-6 [R-6, R-7] retomar pede os dados em até 1 s de relógio; recarregar a página volta ao vivo", async ({ page, start }) => {
    const { c } = await abre(page, start);
    await abrePainel(page);
    await page.locator(".ao-pausa").click();
    await expect(pilula(page)).toHaveAttribute("data-estado", "pausado");
    const antes = c.pedidos;
    await abrePainel(page);
    await page.locator(".ao-pausa").click(); // Retomar
    await page.clock.runFor(1_000);
    await expect.poll(() => c.pedidos).toBeGreaterThan(antes);
    await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
    await abrePainel(page);
    await page.locator(".ao-pausa").click();
    await expect(pilula(page)).toHaveAttribute("data-estado", "pausado");
    await page.reload();
    await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
  });

  // PA-7 [R-8, A-5]: seis tempos; 30 s vale nesta tela, na outra tarefa e depois de recarregar; a busca não sai antes de 27 s
  test("PA-7 [R-8, A-5] os seis tempos ao lado da pausa; 30 s vale na outra tarefa e depois de recarregar; a busca não sai antes de 27 s", async ({ page, start }) => {
    const { app } = await abre(page, start);
    const c78 = cena();
    await rota(page, "78", c78);
    await abrePainel(page);
    await expect(painel(page).getByRole("radio")).toHaveText(["2 s", "5 s", "15 s", "30 s", "1 min", "5 min"]);
    await expect(tempo(page, "2 s")).toHaveAttribute("aria-checked", "true");
    await tempo(page, "30 s").click();
    await expect(tempo(page, "30 s")).toHaveAttribute("aria-checked", "true");
    await page.goto(app.url("/tarefas/78"));
    await abrePainel(page);
    await expect(tempo(page, "30 s")).toHaveAttribute("aria-checked", "true");
    await page.reload();
    await abrePainel(page);
    await expect(tempo(page, "30 s")).toHaveAttribute("aria-checked", "true");
    // 100 s de relógio, lidos de 1 em 1 s: a contagem de pedidos da tarefa 78 sobe e cada intervalo entre dois pedidos é de ao menos 27 s
    let anterior = c78.pedidos;
    let ultimo = -1;
    const intervalos: number[] = [];
    for (let s = 0; s < 100; s++) {
      await page.clock.runFor(1_000);
      if (c78.pedidos > anterior) {
        if (ultimo >= 0) intervalos.push(s - ultimo);
        ultimo = s;
        anterior = c78.pedidos;
      }
    }
    // 27 s = 30 s menos 10%; a leitura de 1 s pode atrasar um passo, por isso 26
    expect(intervalos.length, "pelo menos dois intervalos em 100 s").toBeGreaterThanOrEqual(2);
    expect(Math.min(...intervalos), "nenhum intervalo menor que 27 s, com 1 s de leitura").toBeGreaterThanOrEqual(26);
  });

  // PA-8 [R-2, A-2]: enquanto a busca espera 3 s, a pílula mantém a hora e a largura; só o sinal gira
  test("PA-8 [R-2, A-2] enquanto a busca espera, a pílula mantém o texto e a largura de antes; só o sinal gira", async ({ page, start }) => {
    const { c } = await abre(page, start);
    await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
    // a primeira foto põe a hora na pílula (antes dela não há hora a manter): o "antes" é medido depois dela
    await manda(page);
    await expect(pilula(page)).toContainText("dados de");
    const antes = { texto: await pilula(page).innerText(), largura: (await pilula(page).boundingBox())!.width };
    c.segura = true;
    c.dados = corpo("bot-nova");
    await manda(page);
    await page.clock.runFor(PASSO_MIN_MS + 3_000);
    await expect(pilula(page)).toHaveAttribute("data-estado", "buscando");
    const durante = { texto: await pilula(page).innerText(), largura: (await pilula(page).boundingBox())!.width };
    expect(durante.texto, "o texto não troca").toBe(antes.texto);
    expect(Math.abs(durante.largura - antes.largura), "a largura não muda").toBeLessThanOrEqual(0.5);
    await expect(page.locator(".ao-sinal svg.arco")).toHaveCount(1);
    await solta(c);
  });

  // PA-9 [A-2]: com o computador pedindo menos movimento, o sinal não anima e nada na página anda
  test.describe("com menos movimento", () => {
    test.use({ reducedMotion: "reduce" });
    test("PA-9 [A-2] com o computador pedindo menos movimento, o sinal não anima e nada na página anda", async ({ page, start }) => {
      await abre(page, start);
      await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
      await expect(page.locator(".ao-sinal .anel-v").first()).toHaveCSS("animation-name", "none");
      await expect.poll(() => andando(page)).toBe(0);
    });
  });

  // PA-10 [R-1, cuidado da Spec]: a Spec mostra a versão nova sem voltar a "carregando"; a versão que a pessoa escolheu não é trocada
  test("PA-10 [R-1] a Spec mostra a versão nova sem voltar a 'carregando', e a versão que a pessoa escolheu não é trocada", async ({ page, start }) => {
    const registro = mkdtempSync(join(tmpdir(), "obs-spec-"));
    // a v1 com data de 23/12/2026 20:10 (hora de São Paulo), para o botão ter nome único
    const primeira = gravaSpec(registro, 77, 1, specTexto({ titulo: "Primeira vitrine", versao: 1 }));
    const data = new Date("2026-12-23T23:10:00Z");
    utimesSync(primeira, data, data);
    const { apis } = await abre(page, start, { caminho: "/tarefas/77?aba=spec", registro });
    const doc = page.getByTestId("spec-doc");
    await expect(doc).toContainText("Primeira vitrine");
    // a versão nova chega com um aviso: a Spec, sem a versão escolhida, mostra a nova
    gravaSpec(registro, 77, 2, specTexto({ titulo: "Segunda vitrine", versao: 2 }));
    await manda(page);
    await page.clock.runFor(PASSO_MIN_MS);
    await expect(doc).toContainText("Segunda vitrine");
    // a pessoa escolhe a versão de 23/12: mostra essa, e o pedido leva ?versao=1
    await page.getByRole("button", { name: "Versão de 23/12/2026 20:10", exact: true }).click();
    await expect(doc).toContainText("Primeira vitrine");
    // uma versão nova e um aviso: a escolha fica, sem "carregando" no meio
    gravaSpec(registro, 77, 3, specTexto({ titulo: "Terceira vitrine", versao: 3 }));
    await manda(page);
    await page.clock.runFor(PASSO_MIN_MS);
    await expect(doc).toContainText("Primeira vitrine");
    await expect(doc).not.toContainText("Terceira vitrine");
    await expect(page.locator('[data-tipo="carregando"]')).toHaveCount(0);
    expect(apis.filter((u) => u.includes("/spec")).at(-1), "o último pedido da Spec é a versão escolhida").toContain("versao=1");
  });

  // PA-11 [borda: tarefa que não existe]: 404 diz "Tarefa não encontrada" e não pede de novo
  test("PA-11 [borda] tarefa que não existe diz 'Tarefa não encontrada' e não pede de novo", async ({ page, start }) => {
    const { c } = await abre(page, start, { c: { status: 404 } });
    await expect(page.getByTestId("tarefa-nao-achada")).toBeVisible();
    const antes = c.pedidos;
    await page.clock.runFor(30_000);
    expect(c.pedidos, "sem nova tentativa em 30 s").toBe(antes);
  });

  // PA-12 [borda: falha na primeira carga]: sem nenhum dado, a tela diz "Tentar de novo"
  test("PA-12 [borda] sem nenhum dado e com a resposta falhando, a tela oferece 'Tentar de novo'", async ({ page, start }) => {
    await abre(page, start, { c: { status: 500 } });
    await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  });

  // PA-13 [real]: nome de factory comprido, com a faixa cheia (título e caminho) e a lista aberta: a pílula segue na faixa, a faixa não cresce
  test("PA-13 [real] com o nome de factory mais comprido, a lista aberta e o caminho, a pílula segue na faixa sem crescer a faixa nem rolar de lado", async ({ page, start }) => {
    const dir = mkdtempSync(join(tmpdir(), "obs-fabricas-"));
    const declaracao = join(dir, "factories.yaml");
    writeFileSync(declaracao, `- id: loja-aurora-longa\n  nome: "${NOME_LONGO}"\n  repos: [loja-aurora]\n`);
    await abre(page, start, { caminho: "/tarefas/77?factory=loja-aurora-longa", env: { OBS_FACTORIES: declaracao } });
    // o caminho longo (factory comprida › tarefa comprida): a rota entra depois da catch-all do abre(), e a página recarrega
    await page.route("**/api/caminho?*", (r) => r.fulfill({ json: CAMINHO_LONGO }));
    await page.reload();
    await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
    // o caminho não repete a factory que o seletor já mostra (só na página de uma tarefa)
    await expect(page.getByTestId("caminho")).not.toContainText(NOME_LONGO);
    await expect(page.getByTestId("caminho")).toContainText("Vitrine nova da Loja Aurora");
    for (const [w, h, altura] of [[1272, 649, 40.5], [984, 662, 40.5], [390, 844, 48.5]] as const) {
      await page.setViewportSize({ width: w, height: h });
      const d = await faixa(page);
      expect(dentroDe(d.p, d.f), `${w}: a pílula dentro da faixa`).toBe(true);
      expect(d.f.height, `${w}: a faixa não cresce com o nome comprido`).toBeLessThanOrEqual(altura);
      expect(d.rola[0] <= 0 && d.rola[1] <= 0, `${w}: sem rolagem`).toBe(true);
      expect(semSobrepor(d.p, d.seta), `${w}: sem encostar na seta`).toBe(true);
      if (d.caminho) expect(semSobrepor(d.p, d.caminho), `${w}: sem encostar no caminho`).toBe(true);
      // a lista aberta fica por cima da faixa e não muda a altura dela nem a pílula
      await page.getByTestId("faixa-seta").click();
      await expect(page.getByTestId("faixa-lista")).toBeVisible();
      const aberta = await faixa(page);
      expect(aberta.f.height, `${w}: a lista aberta não cresce a faixa`).toBeLessThanOrEqual(altura);
      expect(dentroDe(aberta.p, aberta.f), `${w}: a pílula segue na faixa com a lista aberta`).toBe(true);
      await page.keyboard.press("Escape");
    }
  });

  // no celular a faixa da página da tarefa fica numa linha só, mesmo com o nome de factory mais comprido
  test("FT-418: a 390 a faixa da tarefa fica numa linha, com até 48,5 px", async ({ page, start }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const dir = mkdtempSync(join(tmpdir(), "obs-fabricas-"));
    const declaracao = join(dir, "factories.yaml");
    writeFileSync(declaracao, `- id: loja-aurora-longa\n  nome: "${NOME_LONGO}"\n  repos: [loja-aurora]\n`);
    await abre(page, start, { caminho: "/tarefas/77?factory=loja-aurora-longa", env: { OBS_FACTORIES: declaracao } });
    await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
    const d = await faixa(page);
    expect(dentroDe(d.p, d.f), "a pílula dentro da faixa").toBe(true);
    expect(d.f.height, "a faixa não cresce").toBeLessThanOrEqual(48.5);
  });

  // PA-14 [R-2, R-3]: a 390 não mostra a hora na pílula; o painel aberto diz no topo o estado e a hora, vivo e pausado
  test("PA-14 [R-2, R-3] a 390, o painel aberto diz no topo 'Ao vivo · dados de HH:MM:SS' e, pausado, 'Pausado · dados de HH:MM:SS'", async ({ page, start }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await abre(page, start);
    await abrePainel(page);
    await expect(page.locator(".ao-resumo")).toHaveText(/^Ao vivo · dados de \d{2}:\d{2}:\d{2}$/);
    await page.locator(".ao-pausa").click();
    await expect(page.locator(".ao-resumo")).toHaveText(/^Pausado · dados de \d{2}:\d{2}:\d{2}$/);
  });
});
