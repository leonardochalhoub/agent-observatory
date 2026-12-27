// F74 listas-em-tres: as listas de Tarefas e de Execuções nos três idiomas (LI-1 a LI-5), e a lista de Tarefas ao vivo.
// Dados sintéticos pelas rotas mockadas; nada real (o repositório é público).
import type { Page } from "@playwright/test";
import { expect, respostaDeLista, test } from "./app";
import { abreTelaEm, confereTela } from "./idioma-tela";
import type { Idioma } from "./idiomas";

const HORA = 3_600_000;
const AGORA = Date.parse("2026-12-22T18:00:00.000Z");
const iso = (ms: number) => new Date(ms).toISOString();
const total = (nanoUsd: number | null, tokens: number, durationMs: number, calls = 3) => ({
  tokens: { input: tokens, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: tokens }, nanoUsd, missing: 0, calls, startedAt: null, endedAt: null, durationMs, agents: calls,
});
const ESTADOS = ["done", "in_progress", "planned", "waiting", "needs_you"] as const;

/** Tarefa sintética: título e bot são o conteúdo de operação (não traduzido); o estado vem da lista ESTADOS. */
const MARCOS = { pedida: null, comecou: null, esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: null, cancelada: null };
function tarefa(numero: number, inicio: number, over: Record<string, unknown> = {}) {
  const execucoes = [numero * 10, numero * 10 + 1, numero * 10 + 2];
  return {
    marcos: MARCOS, numero, titulo: `Tarefa sintética ${numero}`, resumo: `Resumo sintético ${numero}`, estado: ESTADOS[numero % ESTADOS.length], bot: numero % 2 ? "bot-a" : "bot-b", criadaEm: iso(inicio), atualizadaEm: iso(inicio),
    despachos: [{ ref: `ctx_${numero}a`, latest: null, titulo: `Despacho ${numero}`, estado: "completed", inicio: iso(inicio), fim: iso(inicio + HORA / 2), execucoes, semSessao: false }],
    execucoes, total: total(6_980_000_000, 32_100_000, 49 * 60_000), ...over,
  };
}
const cartoes = (page: Page) => page.getByTestId("tarefa-cartao");
/** Cena LI-1: 1.234 tarefas, o contador com separador de milhar (1.234 em português e espanhol, 1,234 em inglês). */
// a primeira tarefa se chama "Esperando", o mesmo texto do painel: título é o que alguém escreveu e não se traduz (colisão)
const CENA_MIL = Array.from({ length: 1234 }, (_, i) => tarefa(i + 1, AGORA - i * HORA, i === 0 ? { titulo: "Esperando" } : {}));

/** Mock de /api/tarefas com a lista dada; `versao` muda a resposta a cada pedido (LI-5). */
async function mockTarefas(page: Page, lista: () => unknown[]) {
  await page.route("**/api/tarefas", (route) => route.fulfill({ json: { tarefas: lista() } }));
}

/** Execução sintética com o molde da lista real (o seed sai do próprio servidor, como em execucoes-lista). */
async function mockRuns(page: Page, monta: (seed: any) => { runs: any[]; grupos?: any[]; antigos?: any[] }) {
  await page.route("**/api/runs*", async (route) => {
    const url = route.request().url();
    const body = await (await route.fetch({ url: url.split("?")[0] })).json();
    const seed = body.runs.find((r: any) => !r.child && r.kind === "main");
    const { runs, grupos = [], antigos = [] } = monta(seed);
    await route.fulfill({ json: { ...respostaDeLista(url, body, runs), grupos, antigos } }).catch(() => {});
  });
}

/** Cena LI-2: um supervisor com dois workers e duas execuções de fonte Claude (sem juiz e sem execução solta, por isso o subtítulo não muda de palavra). */
const cenaExecucoes = (seed: any) => ({
  runs: [
    { ...seed, id: seed.id, externalId: "li-0", label: "Execução 00", repo: "painel", role: "supervisor", workers: 2, judges: 0, over200k: 0, solto: null, model: "claude-sonnet-5-5", startedAt: iso(AGORA), status: "done", nanoUsd: 1_234_560_000_000, missing: 0 },
    { ...seed, id: seed.id + 1000, externalId: "li-1", label: "Execução 01", repo: "painel", role: null, workers: 0, judges: 0, over200k: 0, solto: null, model: "claude-sonnet-5-5", startedAt: iso(AGORA - HORA), status: "running", nanoUsd: null, missing: 0 },
    { ...seed, id: seed.id + 2000, externalId: "li-2", label: "Execução 02", repo: "painel", role: null, workers: 0, judges: 0, over200k: 0, solto: null, model: "claude-sonnet-5-5", startedAt: iso(AGORA - 2 * HORA), status: "failed", nanoUsd: 50_000_000, missing: 0 },
  ],
});

/** Grupos da LI-4: soltos de depois do registro (um grupo) e de antes (um grupo), com os motivos do servidor. */
const soltoDe = (seed: any, i: number, motivo: string, dia: string) => ({ ...seed, id: seed.id + 3000 + i * 1000, externalId: `s${i}`, label: `Executor solto ${i}`, repo: "painel", role: null, workers: 0, judges: 0, over200k: 0, solto: motivo, model: "claude-sonnet-5-5", startedAt: iso(Date.parse(`${dia}T12:00:00Z`) - i * 60_000), status: "done", nanoUsd: 1_000_000, missing: 0 });
const cenaGrupos = (seed: any) => ({
  runs: [{ ...seed, id: seed.id + 7000, externalId: "sup", label: "Supervisor real", repo: "painel", role: "supervisor", workers: 2, judges: 0, over200k: 0, solto: null, model: "claude-sonnet-5-5", startedAt: iso(AGORA), status: "done", nanoUsd: 1_000_000, missing: 0 }],
  grupos: [{ key: "painel|2026-12-20", repo: "painel", dia: "2026-12-20", startedAt: iso(Date.parse("2026-12-20T12:00:00Z")), motivos: [{ motivo: "pai desconhecido", n: 2 }], runs: [soltoDe(seed, 0, "pai desconhecido", "2026-12-20"), soltoDe(seed, 1, "pai desconhecido", "2026-12-20")] }],
  antigos: [{ key: "painel|2026-12-19", repo: "painel", dia: "2026-12-19", startedAt: iso(Date.parse("2026-12-19T12:00:00Z")), motivos: [{ motivo: "lançado por script, antes do registro de nascimento", n: 3 }], runs: [2, 3, 4].map((i) => soltoDe(seed, i, "lançado por script, antes do registro de nascimento", "2026-12-19")) }],
});

test("LI-1: a lista de Tarefas, com 1.234 tarefas, sai inteira em espanhol e em inglês, sem cortar nada a 1248, 984 e 390 px", async ({ browser, start }) => {
  const app = await start();
  await confereTela(browser, app.url("/tarefas"), {
    prepara: (p) => mockTarefas(p, () => CENA_MIL),
    pronta: (p) => expect(cartoes(p).first()).toBeVisible(),
    escopo: "main",
    // título e bot são o que a pessoa escreveu ou o que o painel lê do Orca; a opção de bot é o nome do bot
    operacao: '[data-testid="tarefa-titulo"], #filtro-bot option:not([value=""])',
    // os rótulos dos filtros não entram: abaixo de 600 px ficam só para o leitor de tela (1 px, sr-only, de propósito)
    inteiros: '[data-testid="tarefa-estado"], [data-testid="tarefa-count"], [data-testid="tarefa-numeros"] a',
    // o bot, a data e o tempo da meta são iguais em espanhol (a data é dd/mm/aaaa nos dois idiomas; em inglês ela muda)
    iguais: /^bot-[ab] · \d\d\/\d\d\/\d{4}( a \d\d\/\d\d\/\d{4})? · \d+ min \d\d s$/,
  });
});

test("LI-2: a lista de Execuções sai inteira em espanhol e em inglês, sem cortar nada a 1248, 984 e 390 px", async ({ browser, start }) => {
  const app = await start();
  await confereTela(browser, app.url("/execucoes"), {
    prepara: (p) => mockRuns(p, cenaExecucoes),
    pronta: (p) => expect(p.getByTestId("run-item").first()).toBeVisible(),
    escopo: "main",
    // nome da execução, projeto e papel (sem juiz nem execução solta na cena: esses textos mudam com o idioma) e a tarefa escolhida
    operacao: '[data-testid="run-nome"], [data-testid="run-projeto"], #filtro-tarefa option:not([value=""])',
    inteiros: '[data-testid="run-count"], [data-testid="run-selos"] > *, [data-testid="run-data"]',
    // a palavra WORKERS, com ou sem o número, é igual em espanhol (o selo e o título dele)
    iguais: /^(\d+ )?WORKERS$/,
  });
});

test("LI-3: trocar o idioma troca os textos e mais nada: filtro, ordem, quantidade à vista e rolagem ficam como estavam", async ({ page, start }) => {
  // 60 tarefas em andamento: com filtro, o contador é "60 tarefas" e a opção 25 aparece (opções 10, 25, 50 e Tudo (60))
  const app = await start();
  await mockTarefas(page, () => Array.from({ length: 60 }, (_, i) => tarefa(i + 1, AGORA - i * HORA, { estado: "in_progress" })));
  await page.goto(app.url("/tarefas"));
  await page.getByLabel("Estado").selectOption({ label: "Em andamento" });
  await page.getByRole("group", { name: "Quantas tarefas mostrar" }).getByRole("button", { name: "25", exact: true }).click();
  await expect(cartoes(page)).toHaveCount(25);
  // 400 px de rolagem: a página tem 25 cartões de 64 px, então rola de sobra
  await page.evaluate(() => window.scrollTo(0, 400));
  const rolagem = await page.evaluate(() => window.scrollY);
  expect(rolagem).toBeGreaterThan(0);

  // a 1280 (largura padrão) o botão de idioma some e os radios ficam à vista no trilho
  // clique sem rolar: o clique do Playwright levaria a página ao topo, onde fica o trilho, e a rolagem não seria da troca
  await page.getByRole("radio", { name: "Español (España)", exact: true }).dispatchEvent("click");
  await expect(page.locator("html")).toHaveAttribute("lang", "es-ES");
  await expect(page.getByTestId("tarefa-count")).toContainText("tareas");
  await expect(page.getByLabel("Estado")).toHaveValue("in_progress");
  await expect(cartoes(page)).toHaveCount(25);
  await expect(page.getByRole("group", { name: "Cuántas tareas mostrar" }).getByRole("button", { name: "25", exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => window.scrollY), "a rolagem não muda com a troca").toBeCloseTo(rolagem, 0);
});

test("LI-4: as frases de papel, de grupo sem SUPERVISOR, de motivo e do filtro de estado saem exatas nos três idiomas, com o modelo em negrito", async ({ browser, start }) => {
  const app = await start();
  // frases da tabela de listas: o número sai dos dados (2 WORKERS no grupo, 3 WORKERS no grupo de antes), o dia 20/12 e 21/12/2026
  const FRASES: Record<Idioma, { papel: string; grupo: string; motivo: string; antigos: string; filtro: [string, string] }> = {
    pt: { papel: "SUPERVISOR", grupo: "2 WORKERS sem SUPERVISOR · painel · 20/12", motivo: "2: não ficou registrado quem chamou", antigos: "De antes de 21/12/2026: 3 WORKERS sem SUPERVISOR conhecido", filtro: ["Esperando você", "Esperando"] },
    es: { papel: "SUPERVISOR", grupo: "2 WORKERS sin SUPERVISOR · painel · 20/12", motivo: "2: no quedó registrado quién lo llamó", antigos: "De antes del 21/12/2026: 3 WORKERS sin SUPERVISOR conocido", filtro: ["Esperando tu respuesta", "En espera"] },
    en: { papel: "SUPERVISOR", grupo: "2 WORKERS without a SUPERVISOR · painel · 12/20", motivo: "2: no record of who called it", antigos: "From before 12/21/2026: 3 WORKERS with no known SUPERVISOR", filtro: ["Waiting for you", "Waiting"] },
  };
  for (const i of ["pt", "es", "en"] as const) {
    const page = await abreTelaEm(browser, app.url("/execucoes"), i, {
      prepara: (p) => mockRuns(p, cenaGrupos),
      pronta: (p) => expect(p.getByTestId("run-grupo-titulo").first()).toBeVisible(),
    });
    const f = FRASES[i];
    await expect(page.getByTestId("run-grupo-titulo").first(), i).toHaveText(f.grupo);
    await page.getByTestId("run-grupo-titulo").first().click();
    await expect(page.getByTestId("run-grupo-motivo").first(), i).toContainText(f.motivo);
    const sup = page.getByTestId("run-item").filter({ hasText: "Supervisor real" });
    await expect(sup.getByTestId("run-projeto"), i).toContainText(f.papel);
    // o modelo é o único trecho em negrito do subtítulo
    await expect(sup.getByTestId("run-projeto").locator("strong"), i).toHaveText("Sonnet 5.5");
    await page.getByTestId("run-grupo-antigos-titulo").click();
    await expect(page.getByTestId("run-grupo-antigos-titulo"), i).toHaveText(f.antigos);
    await page.context().close();
  }
  // o filtro de estado de Tarefas usa as palavras do quadro (Esperando você e Esperando)
  for (const i of ["pt", "es", "en"] as const) {
    const page = await abreTelaEm(browser, app.url("/tarefas"), i, {
      prepara: (p) => mockTarefas(p, () => [tarefa(1, AGORA)]),
      pronta: (p) => expect(cartoes(p).first()).toBeVisible(),
    });
    const opcoes = page.locator("#filtro-estado option");
    await expect(opcoes.nth(3), i).toHaveText(FRASES[i].filtro[0]);
    await expect(opcoes.nth(4), i).toHaveText(FRASES[i].filtro[1]);
    await page.context().close();
  }
});

test("LI-5: a lista de Tarefas se atualiza sozinha, no máximo uma vez a cada 30 s, e guarda filtro, ordem e rolagem", async ({ browser, start }) => {
  const app = await start();
  const context = await browser.newContext({ colorScheme: "dark", viewport: { width: 1248, height: 790 } });
  const page = await context.newPage();
  // o relógio fica na mão do teste, como em aviso-calmo; nada de esperar 30 s de verdade
  await page.clock.install({ time: new Date(AGORA) });
  // EventSource falso, como em factories-periodo (FPE-2): o teste envia os avisos
  await page.addInitScript(() => {
    const w = window as any;
    w.__fontes = [];
    w.EventSource = class extends EventTarget { constructor() { super(); w.__fontes.push(this); } close() {} };
  });
  // 60 tarefas em andamento: a página rola (10 cartões à vista, mais o rodapé de quantas) e o contador muda de 60 para 61
  let versao = 60;
  let pedidos = 0;
  // 61 amostras de meia em meia hora cobrem 30 h, dentro das 39 h entre segunda 00h e terça 15h.
  await mockTarefas(page, () => (pedidos++, Array.from({ length: versao }, (_, i) => tarefa(i + 1, AGORA - i * HORA / 2, { estado: "in_progress" }))));
  await page.goto(app.url("/tarefas"));
  // a conexão falsa abre (a mesma conexão falsa dos outros casos)
  await expect.poll(() => page.evaluate(() => (window as any).__fontes.length)).toBeGreaterThan(0);
  await page.evaluate(() => { for (const f of (window as any).__fontes) f.dispatchEvent(new Event("open")); });
  await expect(cartoes(page)).toHaveCount(10);
  await page.getByLabel("Estado").selectOption({ label: "Em andamento" });
  await page.getByLabel("Ordem").selectOption({ label: "Mais recentes" });
  await page.evaluate(() => window.scrollTo(0, 300));
  const rolagem = await page.evaluate(() => window.scrollY);
  const base = pedidos;

  // dois avisos na mesma janela: o primeiro sobe na hora; o segundo vira um só pedido, no fim dos 30 s
  versao = 61;
  // o aviso repetido (mesmo texto do último) é descartado pela lista: cada aviso leva um ts diferente
  let avisos = 0;
  const aviso = () => page.evaluate((ts) => { for (const f of (window as any).__fontes) f.dispatchEvent(new MessageEvent("change", { data: JSON.stringify({ ts, runIds: [1] }) })); }, `aviso-${++avisos}`);
  await aviso();
  await aviso();
  await page.clock.runFor(100);
  await expect.poll(() => pedidos - base, "o primeiro aviso sobe na hora").toBe(1);
  await expect(page.getByTestId("tarefa-count")).toContainText("61 de 61 tarefas");
  // 30 s de janela: o aviso que esperou vira um pedido só
  await page.clock.runFor(30_000);
  await expect.poll(async () => { await page.clock.runFor(100); return pedidos - base; }, { message: "dois avisos na janela viram um pedido só", timeout: 10_000 }).toBe(2);
  // o aviso ao vivo diz de que horário são os números: conferido logo depois do segundo pedido (o relógio andando sem sinal conta como queda da conexão)
  await expect(page.locator(".ao-pilula")).toHaveText(/Ao vivo.*dados de \d{2}:\d{2}:\d{2}/);
  // depois de mais 60 s não sai pedido novo: continua um pedido só (o waitForTimeout deixa a rota responder; o relógio está parado)
  await page.clock.runFor(60_000);
  await page.waitForTimeout(300);
  expect(pedidos - base, "nenhum pedido a mais depois da janela").toBe(2);
  // filtro, ordem e rolagem continuam como estavam
  await expect(page.getByLabel("Estado")).toHaveValue("in_progress");
  await expect(page.getByLabel("Ordem")).toHaveValue("recentes");
  // a rolagem fica a mesma; até 2 px de folga, porque o contador e a lista mudam de tamanho (medido: 202 → 203 px)
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - rolagem), "a rolagem não muda com a atualização").toBeLessThanOrEqual(2);
  await context.close();
});
