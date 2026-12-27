// F26 listas-no-recorte: Tarefas, Execuções e Traces mostram só o que é da factory, da tarefa ou da execução do endereço, e dizem isso numa pílula.
// As respostas são sintéticas, com a forma do contrato, menos no LR-6, que usa o servidor de verdade.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, respostaDeLista, test } from "./app";

const TITULO = "Canteiro novo com um título comprido o bastante para não caber numa pílula ao lado dos filtros";
const FACTORY = { tipo: "factory", nome: "Factory Horta do Bairro", href: "/factories/horta" };
const TAREFA = { tipo: "tarefa", nome: TITULO, href: "/tarefas/10" };
const EXECUCAO = { tipo: "execucao", nome: "de 21/12 às 21:10", href: "/?run=2" };
const PASSOS: Record<string, unknown[]> = { "factory=horta": [FACTORY], "tarefa=10": [FACTORY, TAREFA], "run=2": [FACTORY, TAREFA, EXECUCAO] };
const QUANTAS: Record<string, { execucoes: number; traces: number }> = { "factory=horta": { execucoes: 5, traces: 33 }, "tarefa=10": { execucoes: 2, traces: 12 }, "run=2": { execucoes: 1, traces: 4 } };
const TOTAL = { tokens: { input: 1, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 1 }, nanoUsd: 1, missing: 0, calls: 1, startedAt: null, endedAt: null, durationMs: 1, agents: 1 };
// o filtro de factory é no navegador (Tarefas): cada linha leva o campo `factory`; 10 e 11 são da Horta, 12 é da Padaria
const tarefas = [10, 11, 12].map((numero) => ({
  numero, titulo: numero === 10 ? TITULO : `Tarefa ${numero}`, resumo: null, estado: "done", bot: "bot-a", criadaEm: "2026-12-01T10:00:00Z", atualizadaEm: "2026-12-01T10:00:00Z", despachos: [], execucoes: [], total: TOTAL,
  marcos: { pedida: "2026-12-01T10:00:00Z", comecou: null, esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: null, cancelada: null },
  factory: numero === 12 ? "padaria" : "horta",
}));
const traces = Array.from({ length: 40 }, (_, i) => ({
  id: 9100 + i, name: `Regador ${i}`, papel: "worker", especialista: null, project: "horta", model: "claude-haiku-5-5", effort: "high", temperature: "1,0 · padrão fixo da API",
  startedAt: new Date(Date.UTC(2026, 11, 1, 12) - i * 3_600_000).toISOString(), endedAt: null, durationMs: 1000, tokens: 1000, nanoUsd: 1_000_000, spans: 5, tools: 2, errors: 0, status: "done",
}));

type Cena = { pedidos: { tarefas: string[]; runs: string[]; traces: string[] }; vazio: boolean; caminho: Promise<unknown> };
/** Troca as quatro rotas. `vazio` esvazia as listas; `caminho` segura a resposta do caminho até resolver. */
async function cena(page: Page, muda: Partial<Cena> = {}): Promise<Cena> {
  const c: Cena = { pedidos: { tarefas: [], runs: [], traces: [] }, vazio: false, caminho: Promise.resolve(), ...muda };
  const recorte = (p: URLSearchParams) => ["run", "tarefa", "factory"].filter((k) => p.has(k) && !/\D/.test(k === "factory" ? "" : p.get(k)!)).map((k) => `${k}=${p.get(k)}`)[0];
  await page.route("**/api/caminho?*", async (r) => {
    await c.caminho;
    const aba = { href: "/x", n: 1, por: "x" };
    await r.fulfill({ json: { passos: PASSOS[new URL(r.request().url()).search.slice(1)] ?? [], abas: { tarefas: aba, execucoes: aba, traces: aba } } });
  });
  await page.route("**/api/tarefas*", (r) => {
    const p = new URL(r.request().url());
    c.pedidos.tarefas.push(p.search);
    return r.fulfill({ json: { tarefas: c.vazio ? [] : tarefas } });
  });
  await page.route("**/api/runs*", async (r) => {
    const url = r.request().url();
    const p = new URL(url);
    c.pedidos.runs.push(p.search);
    const body = await (await r.fetch({ url: url.split("?")[0] })).json();
    const seed = body.runs.find((x: any) => !x.child && x.kind === "main");
    const n = c.vazio ? 0 : (QUANTAS[recorte(p.searchParams) ?? ""]?.execucoes ?? 8);
    const lista = respostaDeLista(url, body, Array.from({ length: n }, (_, i) => ({ ...seed, id: 5000 + i, externalId: `t${i}`, label: `Rega ${i}`, taskId: null, workers: 0 })));
    await r.fulfill({ json: recorte(p.searchParams) ? { ...lista, all: lista.count } : lista });
  });
  await page.route("**/api/traces*", (r) => {
    const p = new URL(r.request().url());
    c.pedidos.traces.push(p.search);
    const q = p.searchParams.get("q");
    const dele = c.vazio ? [] : traces.slice(0, QUANTAS[recorte(p.searchParams) ?? ""]?.traces ?? 40).filter((t) => !q || t.name.includes(q));
    const de = Number(p.searchParams.get("offset") ?? 0);
    return r.fulfill({ json: { total: 40, count: dele.length, rows: dele.slice(de, de + 30), stats: { traces: dele.length, spans: 0, tokens: 0, nanoUsd: 0, durationMs: 0, tools: 0, errors: 0 }, opcoes: { tarefas: ["Regador novo"], projetos: ["horta"], modelos: [] } } });
  });
  return c;
}
const pilula = (page: Page) => page.getByTestId("recorte");
const faixa = (page: Page) => page.getByRole("navigation", { name: "Caminho" });
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test("LR-1: cada lista pede só o que é do endereço, e o contador diz de quê", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page);
  for (const [rota, lista, contador, texto] of [
    // NL: a aba Tarefas filtra no navegador; o pedido sai sem factory= e o contador perde "desta factory"
    ["/tarefas?factory=horta&periodo=6meses", "tarefas", "tarefa-count", "2 de 2 tarefas"],
    ["/execucoes?factory=horta", "runs", "run-count", "5 execuções desta factory"],
    ["/execucoes?tarefa=10", "runs", "run-count", "2 execuções desta tarefa"],
    ["/traces?factory=horta", "traces", "traces-contador", "30 de 33 traces"],
    ["/traces?tarefa=10", "traces", "traces-contador", "12 de 12 traces"],
    ["/traces?run=2", "traces", "traces-contador", "4 de 4 traces"],
  ] as const) {
    c.pedidos[lista].length = 0;
    await page.goto(app.url(rota));
    await expect(page.getByTestId(contador), rota).toHaveText(texto);
    const pedidos = c.pedidos[lista].map((s) => new URLSearchParams(s));
    const [chave, valor] = rota.split("?")[1]!.split("=") as [string, string];
    expect(pedidos.length, rota).toBeGreaterThan(0);
    // Tarefas não pede factory= (filtra no navegador): o pedido vem sem ela
    // o pedido `limit=1` é só a conta das linhas da faixa (contrato execucoes-e-traces): não é a lista, então não entra aqui
    for (const p of pedidos.filter((q) => q.get("limit") === null)) expect(p.get(chave), rota).toBe(lista === "tarefas" ? null : valor);
  }
  // sem recorte, tudo como antes: nem pílula nem parâmetro
  for (const [rota, texto] of [["/tarefas?periodo=6meses", "3 de 3 tarefas"], ["/execucoes", "8 execuções"], ["/traces", "30 de 40 traces"]] as const) {
    await page.goto(app.url(rota));
    await expect(page.getByText(texto, { exact: true })).toBeVisible();
    await expect(pilula(page), rota).toHaveCount(0);
  }
});

test("LR-2: a pílula nasce com o endereço e ganha o nome quando o caminho responde", async ({ page, start }) => {
  const app = await start();
  let solta = () => {};
  const c = await cena(page, { caminho: new Promise<void>((r) => (solta = r)) });
  await page.goto(app.url("/execucoes?tarefa=10"));
  await expect(pilula(page)).toHaveText("Recorte: Tarefa 10×");
  await expect(page.getByTestId("run-count")).toHaveText("2 execuções desta tarefa");
  solta();
  await expect(pilula(page)).toHaveText(`Recorte: Tarefa «${TITULO}»×`);
  await expect(pilula(page).getByTitle(`Recorte: Tarefa «${TITULO}»`)).toBeVisible();
  c.caminho = Promise.resolve();
  // a pílula da factory saiu da barra (anexo C da tarefa 243): a execução continua com a sua
  await page.goto(app.url("/traces?run=2"));
  await expect(pilula(page)).toHaveText("Recorte: Execução 2 de 21/12 às 21h10×");
  await page.goto(app.url("/tarefas?factory=horta"));
  await expect(pilula(page)).toHaveCount(0);
});

test("LR-3: o × volta um nível: da execução para a tarefa, da tarefa para a factory, da factory para tudo", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces?run=2"));
  await page.getByRole("link", { name: "Tirar o recorte de execução" }).click();
  await expect(page).toHaveURL(/\/traces\?tarefa=10$/);
  await expect(page.getByTestId("traces-contador")).toHaveText("12 de 12 traces");
  await page.getByRole("link", { name: "Tirar o recorte de tarefa" }).click();
  await expect(page).toHaveURL(/\/traces\?factory=horta$/);
  // a pílula da factory saiu (anexo C): a factory sai pela setinha da faixa, com "Todas as factories"
  await expect(pilula(page)).toHaveCount(0);
  await page.getByRole("button", { name: /, trocar de factory$/ }).click();
  await page.getByRole("option", { name: /^Todas as factories/ }).click();
  await expect(page).toHaveURL(/\/traces$/);
  await expect(page.getByTestId("traces-contador")).toHaveText("30 de 40 traces");
  await expect(pilula(page)).toHaveCount(0);
  await expect(faixa(page)).toHaveCount(0);
});

test("LR-4: nos Traces, os filtros se somam ao recorte, e limpar os filtros não tira o recorte", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page);
  await page.goto(app.url("/traces?tarefa=10"));
  await expect(page.getByTestId("traces-contador")).toHaveText("12 de 12 traces");
  // dentro de uma tarefa o filtro de folha some: os dois usam o mesmo parâmetro
  await expect(page.getByLabel("Tarefa", { exact: true })).toHaveCount(0);
  await page.getByLabel("Buscar").fill("Regador 7");
  await expect(page.getByTestId("traces-contador")).toHaveText("1 de 1 trace");
  await expect(page).toHaveURL(/\/traces\?tarefa=10&q=Regador\+7$/);
  expect(new URLSearchParams(c.pedidos.traces.at(-1)).get("tarefa")).toBe("10");
  await expect(page.getByTestId("trace-pilula")).toHaveText(["Busca: Regador 7"]);
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page).toHaveURL(/\/traces\?tarefa=10$/);
  await expect(page.getByTestId("traces-contador")).toHaveText("12 de 12 traces");
  await expect(pilula(page)).toBeVisible();
  // na factory, o filtro de folha convive com o recorte e continua no endereço
  await page.goto(app.url("/traces?factory=horta"));
  await page.getByLabel("Tarefa", { exact: true }).selectOption("Regador novo");
  await expect(page).toHaveURL(/\/traces\?factory=horta&tarefa=Regador\+novo$/);
  await expect(page.getByTestId("trace-pilula")).toHaveText(["Tarefa: Regador novo"]);
  await expect(pilula(page)).toHaveCount(0); // a factory sai pela faixa, sem pílula (anexo C, como em LR-3)
  await page.reload();
  await expect(page.getByTestId("trace-pilula")).toHaveText(["Tarefa: Regador novo"]);
  await expect(pilula(page)).toHaveCount(0); // a factory sai pela faixa, sem pílula (anexo C, como em LR-3)
});

test("LR-5: nas Execuções, escolher a tarefa troca a lista, a faixa e o endereço sem recarregar", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page);
  await page.goto(app.url("/execucoes?factory=horta"));
  // dentro da factory, as opções são as tarefas dela
  await expect(page.getByLabel("Tarefa", { exact: true }).locator("option")).toHaveText(["Todas as tarefas", TITULO, "Tarefa 11", "Tarefa 12"]);
  expect(c.pedidos.tarefas.every((s) => s === "?factory=horta")).toBe(true);
  await page.evaluate(() => ((window as any).mesmaPagina = true));
  await page.getByLabel("Tarefa", { exact: true }).selectOption("10");
  await expect(page).toHaveURL(/\/execucoes\?tarefa=10$/);
  await expect(page.getByTestId("run-count")).toHaveText("2 execuções desta tarefa");
  await expect(faixa(page).getByRole("listitem")).toHaveText(["Factory Horta do Bairro", `Tarefa ${TITULO}`, "Execuções"]);
  await page.getByLabel("Tarefa", { exact: true }).selectOption("");
  await expect(page).toHaveURL(/\/execucoes$/);
  await expect(page.getByTestId("run-count")).toHaveText("8 execuções");
  await expect(faixa(page)).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).mesmaPagina)).toBe(true);
});

test("LR-6: com o servidor de verdade, a lista aberta pela aba tem o número que a aba prometeu", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("sup-main")}`));
  const aba = (nome: string) => page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: nome });
  const numero = async (nome: string) => Number((await aba(nome).locator(".aba-n").textContent())!.replace(/\D/g, ""));
  const n = { Tarefas: await numero("Tarefas"), Execuções: await numero("Execuções"), Traces: await numero("Traces") };
  expect(n.Traces).toBeGreaterThan(1);
  await aba("Traces").click();
  await expect(page.getByTestId("traces-contador")).toHaveText(`${Math.min(30, n.Traces)} de ${n.Traces} traces`);
  await expect(pilula(page)).toHaveText(/^Recorte: Execução \d+ (das|de) .+×$/);
  await page.goto(app.url(`/?run=${app.runId("sup-main")}`));
  await expect(aba("Execuções").locator(".aba-n")).toHaveCount(1); // a aba só leva o recorte depois que o caminho chega
  await aba("Execuções").click();
  await expect(page.getByTestId("run-count")).toHaveText(new RegExp(`^${n.Execuções} execuç(ão|ões) desta factory$`));
  await expect(pilula(page)).toHaveCount(0); // a factory sai pela faixa, sem pílula (anexo C, como em LR-3)
  await aba("Tarefas").click();
  await expect(page.getByTestId("tarefa-count")).toHaveText(new RegExp(`^${n.Tarefas} tarefas?$`)); // a contagem da aba Tarefas não diz "desta factory" (como em LR-1)
});

test("LR-7: recorte sem nada diz isso, e busca sem resultado culpa o filtro", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page, { vazio: true });
  for (const [rota, texto] of [["/tarefas?factory=horta", /A factory «.+» ainda não tem tarefas\./], ["/execucoes?factory=horta", /A factory «.+» ainda não tem execuções\./], ["/execucoes?tarefa=10", "Nenhuma execução para esta tarefa."], ["/traces?run=2", "Nenhum trace neste recorte ainda."]] as const) {
    await page.goto(app.url(rota));
    await expect(page.getByText(texto), rota).toBeVisible();
    await expect(page.getByRole("button", { name: "Limpar filtros" }), rota).toHaveCount(0);
  }
  await page.goto(app.url("/execucoes?tarefa=10"));
  await page.getByLabel("Buscar").fill("nada disso");
  await expect(page.getByText("Nenhuma execução neste filtro")).toBeVisible();
  c.vazio = false;
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page.getByTestId("run-count")).toHaveText("2 execuções desta tarefa");
});

test("LR-8: na janela do dono, na menor e no celular a pílula cabe, o × tem alvo de toque e não há falha de acessibilidade", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, altura, tema, alvo] of [[1248, 790, "dark", 32], [984, 662, "light", 32], [390, 800, "dark", 44]] as const) {
    const page = await (await browser.newContext({ colorScheme: tema, viewport: { width: largura, height: altura } })).newPage();
    await cena(page);
    // Tarefas não tem pílula (a factory é da faixa, NL-10 do numero-na-lista): a lista de pílulas é execução e traces
    for (const rota of ["/execucoes?tarefa=10", "/traces?tarefa=10"]) {
      const onde = `${rota} ${largura}`;
      await page.goto(app.url(rota));
      await expect(pilula(page), onde).toHaveText(/^Recorte: (Factory Horta|Tarefa «Canteiro)/);
      const x = (await page.getByRole("link", { name: /^Tirar o recorte de/ }).boundingBox())!;
      expect(Math.min(x.width, x.height), onde).toBeGreaterThanOrEqual(alvo);
      expect(x.x + x.width, onde).toBeLessThanOrEqual(largura);
      expect(await semRolagem(page), onde).toBe(true);
      const { violations } = await new AxeBuilder({ page }).include('[data-testid="recorte"]').analyze();
      expect(violations.map((v) => v.id), onde).toEqual([]);
    }
    await page.context().close();
  }
});

test("LR-9: em tela larga, a lista ao lado da execução aberta não é recortada por ela, e o filtro dela não troca o endereço", async ({ browser, start }) => {
  const app = await start();
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 800 } })).newPage();
  const c = await cena(page);
  await page.goto(app.url("/?run=2"));
  const lado = page.getByRole("complementary", { name: "Execuções" });
  await expect(lado.getByTestId("run-count")).toHaveText("8 execuções");
  await expect(faixa(page).getByRole("listitem")).toHaveCount(3);
  await lado.getByLabel("Tarefa", { exact: true }).selectOption("10");
  await expect(lado.getByTestId("run-count")).toHaveText("2 execuções desta tarefa");
  await expect(page).toHaveURL(/\/\?run=2$/);
  await expect(faixa(page).getByRole("listitem")).toHaveCount(3);
  // quem pede com run= é só o cabeçalho da execução (por id), nunca a lista
  expect(c.pedidos.runs.filter((s) => /[?&]run=/.test(s))).toEqual([]);
  await page.context().close();
});
