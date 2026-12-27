// traces-idioma (parte 2 do SPEC_F79): a lista de Traces e a página de um trace em espanhol e em inglês, com o português como base.
// Dados sintéticos pelas rotas mockadas; nada real (o repositório é público). Tarefa "Arrumar A e B", projeto "Filtros", agentes "Aurora".
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { abreTelaEm, confereTela } from "./idioma-tela";
import type { Idioma } from "./idiomas";

const IDIOMAS: Idioma[] = ["pt", "es", "en"];
const TAREFA = "Arrumar A e B";
const MAIS: Record<Idioma, string> = { pt: "Mais detalhes", es: "Más detalles", en: "More details" };
const PILULA_TAREFA: Record<Idioma, string> = { pt: "Tarefa: Arrumar A e B", es: "Tarea: Arrumar A e B", en: "Task: Arrumar A e B" };
// o nome de JUIZ: a forma em português vem do servidor, e a tela só traduz o que começa com "JUIZ" (frases 197-traces)
const JUIZES_ESPERADOS: Record<Idioma, string[]> = {
  pt: ["JUIZ de código e SQL · Arrumar A e B", "JUIZ de fidelidade dos números · Arrumar A e B", "JUIZ (tipo não registrado) · Arrumar A e B", "JUIZ (tipo não registrado) · tarefa não identificada"],
  es: ["JUEZ de código y SQL · Arrumar A e B", "JUEZ de fidelidad de los números · Arrumar A e B", "JUEZ (tipo no registrado) · Arrumar A e B", "JUEZ (tipo no registrado) · tarea sin identificar"],
  en: ["Code and SQL JUDGE · Arrumar A e B", "Number accuracy JUDGE · Arrumar A e B", "JUDGE (type not recorded) · Arrumar A e B", "JUDGE (type not recorded) · task not identified"],
};

const base = {
  especialista: null, model: "claude-sonnet-5-5", effort: "low", temperature: "1,0 · padrão fixo da API", startedAt: "2026-12-13T12:00:00.000Z", endedAt: null,
  durationMs: 90_000, tokens: 1_234_567, nanoUsd: 2_500_000_000, spans: 10, tools: 4, errors: 0, status: "done",
};
const linha = (id: number, papel: string, name: string, over: Record<string, unknown> = {}) => ({ ...base, id, name, papel, project: "Filtros", tarefa: TAREFA, semProva: null, ...over });
// 6 traces: 6 × 1.234.567 tokens = 7.407.402; 6 × 2,5 bi nano-dólar = 15 bi; 6 × 90 s = 540 s; 6 × 4 ferramentas = 24
const STATS = { traces: 6, spans: 60, tokens: 7_407_402, nanoUsd: 15_000_000_000, durationMs: 540_000, tools: 24, errors: 0 };

// lista sem JUIZ: o nome de JUIZ é conferido à parte (TI-4), porque ele muda de idioma e a checagem de conteúdo exige o mesmo texto nos três
const LISTA = [
  linha(9501, "worker", "Worker Aurora", { especialista: "agentspec:python:python-developer" }),
  linha(9502, "supervisor", "Supervisor Aurora"),
  linha(9503, "agente", "Agente Aurora", { project: "Loja Aurora", tarefa: null }),
];
// na varredura toda linha tem tarefa: "sem tarefa" é reserva do site e muda de idioma, não é dado
const COM_TAREFA = LISTA.map((r) => ({ ...r, tarefa: r.tarefa ?? TAREFA }));
const JUIZES = [
  linha(9601, "juiz", "JUIZ de código e SQL · Arrumar A e B"),
  linha(9602, "juiz", "JUIZ de fidelidade dos números · Arrumar A e B"),
  linha(9603, "juiz", "JUIZ (tipo não registrado) · Arrumar A e B"),
  linha(9604, "juiz", "JUIZ (tipo não registrado) · tarefa não identificada", { tarefa: null, semProva: "pasta temporária sem folha registrada" }),
];
// 40 workers para haver rolagem (40 linhas de cerca de 50 px, bem mais que a janela de 790 px)
const MUITAS = Array.from({ length: 40 }, (_, i) => linha(9700 + i, "worker", `Worker Aurora ${i + 1}`));

const TRACE = {
  ...linha(9501, "worker", "Worker Aurora", { especialista: "agentspec:python:python-developer" }),
  tokensBy: { input: 100, output: 200, cacheWriteShort: 300, cacheWriteLong: 0, cacheRead: 400 }, turnos: 1, chamadas: 1, contextoMax: null,
};
const DETALHE = {
  trace: TRACE,
  pai: { id: 9502, name: "Supervisor Aurora", papel: "supervisor" },
  filhos: [{ id: 9503, name: "Sub Aurora", papel: "sub-worker" }],
};
const PASSOS = { recebeu: null, entregou: null, contexto: [], passos: [], total: 0, ferramentas: 0, erros: 0 };

async function mockLista(page: Page, rows: unknown[]) {
  await page.route("**/api/traces*", (route) => route.fulfill({ json: { total: rows.length, count: rows.length, rows, stats: { ...STATS, traces: rows.length } } }));
}
/** Muitas linhas, filtradas pelo `papel=` da URL, como a API faz: o filtro precisa chegar à lista. */
async function mockMuitas(page: Page) {
  await page.route("**/api/traces*", (route) => {
    const papel = new URL(route.request().url()).searchParams.get("papel");
    const rows = MUITAS.filter((r) => !papel || r.papel === papel);
    return route.fulfill({ json: { total: rows.length, count: rows.length, rows, stats: STATS } });
  });
}
async function cenaDetalhe(page: Page) {
  await page.route("**/api/traces/9501", (route) => route.fulfill({ json: DETALHE }));
  await page.route("**/api/traces/9501/passos", (route) => route.fulfill({ json: PASSOS }));
}

test("TI-1: a lista de Traces sai inteira em espanhol e em inglês, sem cortar nada a 1248, 984 e 390 px", async ({ browser, start }) => {
  const app = await start();
  await confereTela(browser, app.url("/traces"), {
    prepara: (p) => mockLista(p, COM_TAREFA),
    pronta: (p) => expect(p.getByTestId("trace-linha").first()).toBeVisible(),
    escopo: "main",
    // agente, tarefa e projeto são conteúdo de operação: iguais nos três idiomas
    operacao: '[data-testid="trace-tarefa"], [data-testid="trace-projeto"], a.trace-nome',
    // o papel e a temperatura não podem cortar nem quebrar em mais linhas; os rótulos dos cartões também
    inteiros: '[data-testid="trace-papel"], [data-testid="trace-temperatura"], .trace-stat-rotulo',
    // o modelo e o especialista são nomes técnicos, iguais em espanhol (o modelo leva o esforço "low")
    iguais: /^(Sonnet 5\.5( · low)?|· low|python-developer)$/,
  });
});

test("TI-2: a página de um trace sai inteira em espanhol e em inglês; o nome, o agente que chamou e o modelo não mudam", async ({ browser, start }) => {
  const app = await start();
  await confereTela(browser, app.url("/traces/9501"), {
    prepara: cenaDetalhe,
    pronta: (p) => expect(p.getByRole("heading", { level: 1 })).toContainText("Worker Aurora"),
    escopo: "main",
    operacao: 'h1, [data-testid="cabecalho"] a, h2 + ul a',
    // os botões de ação não cortam nem quebram em mais linhas
    inteiros: ".tno-btn",
    // "tokens" é igual nos três; "Supervisor Aurora" e "Sub Aurora" são nomes de agente (dado), que aparecem também no title
    iguais: /^(Sonnet 5\.5( · low)?|python-developer|claude-sonnet-5-5 · low|tokens|Supervisor Aurora|Sub Aurora)$/,
  });
});

test("TI-3: 'Arrumar A e B' sai igual nos três idiomas na lista, na pílula do filtro e em 'Mais detalhes'", async ({ browser, start }) => {
  const app = await start();
  for (const i of IDIOMAS) {
    const lista = await abreTelaEm(browser, app.url("/traces?tarefa=Arrumar+A+e+B"), i, {
      prepara: (p) => mockLista(p, LISTA),
      pronta: (p) => expect(p.getByTestId("trace-linha").first()).toBeVisible(),
    });
    await expect(lista.getByTestId("trace-linha").first().getByTestId("trace-tarefa"), `${i}: tarefa na lista`).toHaveText(TAREFA);
    await expect(lista.getByTestId("trace-pilula"), `${i}: pílula da tarefa`).toHaveText([PILULA_TAREFA[i]]);
    await lista.context().close();

    const detalhe = await abreTelaEm(browser, app.url("/traces/9501"), i, {
      prepara: cenaDetalhe,
      pronta: (p) => expect(p.getByRole("heading", { level: 1 })).toContainText("Worker Aurora"),
    });
    await detalhe.getByRole("button", { name: MAIS[i], exact: true }).click();
    await expect(detalhe.getByRole("region", { name: MAIS[i], exact: true }), `${i}: Mais detalhes`).toContainText(TAREFA);
    await detalhe.context().close();
  }
});

test("TI-4: os três nomes de JUIZ saem na língua do idioma, com o título da tarefa igual", async ({ browser, start }) => {
  const app = await start();
  for (const i of IDIOMAS) {
    const page = await abreTelaEm(browser, app.url("/traces"), i, {
      prepara: (p) => mockLista(p, JUIZES),
      pronta: (p) => expect(p.getByTestId("trace-linha").first()).toBeVisible(),
    });
    // 4 linhas: os três tipos de JUIZ com tarefa, e o tipo sem registro com a tarefa não identificada
    await expect(page.locator("a.trace-nome"), `${i}: nomes de JUIZ`).toHaveText(JUIZES_ESPERADOS[i]);
    await page.context().close();
  }
});

test("TI-5: trocar o idioma mantém o filtro de papel, a ordem da tabela, as linhas e a rolagem", async ({ page, start }) => {
  const app = await start();
  await mockMuitas(page);
  await page.goto(app.url("/traces?papel=worker"));
  await page.getByRole("columnheader", { name: "Tokens" }).getByRole("button").click();
  await expect(page).toHaveURL(/sort=tokens/);
  await expect(page.locator('th[aria-sort="descending"]')).toHaveCount(1);
  const nomes = await page.locator("a.trace-nome").allTextContents();
  // 40 linhas no mock: a lista mostra pelo menos 20 à vista antes da troca
  expect(nomes.length, "linhas à vista antes da troca").toBeGreaterThan(20);
  // 400 px de rolagem: 40 linhas de cerca de 50 px deixam sobra
  await page.evaluate(() => window.scrollTo(0, 400));
  const rolagem = await page.evaluate(() => window.scrollY);
  expect(rolagem).toBeGreaterThan(0);

  // o clique do Playwright levaria a página ao topo, onde fica o trilho de idiomas: o dispatchEvent troca sem rolar
  await page.getByRole("radio", { name: "Español (España)", exact: true }).dispatchEvent("click");
  await expect(page.locator("html")).toHaveAttribute("lang", "es-ES");
  await expect(page).toHaveURL(/papel=worker/);
  await expect(page).toHaveURL(/sort=tokens/);
  await expect(page.locator("#filtro-papel")).toHaveValue("worker");
  await expect(page.getByTestId("trace-pilula")).toHaveText(["Rol: WORKER"]);
  await expect(page.locator('th[aria-sort="descending"]'), "a ordem continua a mesma").toHaveCount(1);
  expect(await page.locator("a.trace-nome").allTextContents(), "as mesmas linhas, na mesma ordem").toEqual(nomes);
  expect(await page.evaluate(() => window.scrollY), "a rolagem não muda com a troca").toBeCloseTo(rolagem, 0);
});
