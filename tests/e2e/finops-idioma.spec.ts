// F79 parte 1 (finops-idioma): o FinOps inteiro em espanhol e inglês, com números, papéis em maiúsculas e o modelo em negrito.
// Dados inventados: projeto "Filtros", tarefa "Arrumar A e B", factory "Aurora". Nada real.
import type { Page } from "@playwright/test";
import { expect, openFinops, setRange, test } from "./app";
import { confereTela } from "./idioma-tela";

const NOME = { pt: "Português (Brasil)", es: "Español (España)", en: "English (United States)" } as const;
const OPS = [
  { id: 1, agente: "agente-1", titulo: "Arrumar A e B", quando: "2026-12-10T15:00:00.000Z", factory: "aurora", projeto: "Filtros", papel: "worker", modelos: ["claude-haiku-5-5"], cobranca: "api", tokens: 1000, nanoUsd: 600e9, missing: 0, calls: 2 },
  { id: 2, agente: "agente-2", titulo: "Revisar SQL", quando: "2026-12-10T14:59:00.000Z", factory: "basalto", projeto: "Filtros", papel: "supervisor", modelos: ["claude-sonnet-5-6"], cobranca: "api", tokens: 2000, nanoUsd: 300e9, missing: 0, calls: 3 },
];

// factories inventadas: a "aurora" das operações e mais duas, com Sem factory no fim (como em finops-tres-cartoes)
const FABRICAS: [string, string, number][] = [["aurora", "Aurora", 600], ["basalto", "Basalto", 300]];

/** Troca a lista de operações (o pedido `more=operacoes`) e as factories do cartão (`byFactory`); o resto é o do servidor da prova. */
async function com(page: Page, ops = OPS) {
  await page.route(/\/api\/finops\?/, async (route) => {
    if (new URL(route.request().url()).searchParams.get("more") === "operacoes") return route.fulfill({ json: { rows: ops } }).catch(() => {});
    const body = await (await route.fetch()).json();
    const m = (usd: number) => ({ ...body.total, calls: 10, agents: 2, missing: 0, nanoUsd: usd * 1e9 });
    body.byFactory = [...FABRICAS.map(([key, nome, usd]) => ({ key, nome, metric: m(usd) })), { key: "sem-factory", nome: "Sem factory", metric: m(300) }];
    return route.fulfill({ json: body }).catch(() => {});
  });
}

/** Abre o que vem fechado (mais números e avisos) para a varredura ver tudo. */
async function abertoTudo(page: Page) {
  await expect(page.getByTestId("finops-total")).toBeVisible();
  for (const id of ["finops-mais-numeros", "finops-avisos"]) {
    const fechado = page.locator(`details[data-testid="${id}"]:not([open])`);
    if (await fechado.count()) await fechado.locator("> summary").click();
  }
}

test("FI-1: as telas do FinOps mudam por inteiro em espanhol e inglês; o que é dado sai igual nos três", async ({ browser, start }) => {
  const app = await start();
  await confereTela(browser, app.url("/finops"), {
    prepara: (page) => com(page),
    pronta: abertoTudo,
    escopo: "main.finops",
    // dado que sai igual nos três: operação (título, projeto, modelo), nomes nas barras, nas tabelas e nas opções de projeto e factory,
    // modelo e projeto na linha de custo; o papel e a cobrança das opções não entram (são texto do site)
    operacao: [
      '[data-testid="finops-operacoes"] :is(th.operacao a, td.projeto, td.modelo)',
      "li:not(.barras-outros):not(.barras-fixa) .barras-nome",
      // na tabela de factory a última linha é "Sem factory", texto do site
      "main.finops table tbody tr:not(:last-child) th[scope=\"row\"]",
      '[data-testid="cost-state-row"] td:nth-child(-n+3)',
      '[data-testid="finops-project"] option:not([value=""])',
      '.operacoes-factory option:not([value=""]):not([value="sem-factory"])',
      '[data-testid="finops-operacoes"] .operacoes-campo:not(.operacoes-ordem) select option:not([value=""]):not([value="worker"]):not([value="supervisor"]):not([value="sub-worker"]):not([value="executor"]):not([value="juiz"]):not([value="agente"]):not([value="api"]):not([value="subscription"]):not([value="unknown"])',
    ].join(", "),
    inteiros: "main.finops h1, main.finops h2, main.finops h3, main.finops .muted, main.finops th",
    // o que é igual ao português por natureza: nomes de empresa e de produto, e o número curto ("300 mil" em pt e es)
    iguais: /^(Anthropic|OpenAI|Claude|Codex)$|^[\d.,]+ mil$/,
  });
});

test("FI-2: trocar a bandeira com filtro, período e lista rolada não desfaz nada e não pede o FinOps de novo", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  // filtro, período e a lista de operações rolada, antes da troca
  const resposta = page.waitForResponse((r) => {
    const url = new URL(r.url());
    return url.pathname === "/api/finops" && url.searchParams.get("period") === "intervalo" && !url.searchParams.has("more");
  });
  await setRange(page, "2026-12-01", "2026-12-03");
  expect((await resposta).ok()).toBe(true);
  const periodo = page.getByTestId("periodo-intervalo");
  await expect(periodo).toHaveAttribute("aria-pressed", "true");
  const urlDoRecorte = page.url();
  const factory = page.getByTestId("finops-operacoes").getByRole("combobox", { name: "Factory" });
  await factory.selectOption({ label: "Aurora" });
  // a rolagem da página é a que a pessoa sente: rola um pouco, sem depender de qual caixa rola por dentro
  await page.evaluate(() => window.scrollTo(0, 120));
  const pedidos: string[] = [];
  page.on("request", (r) => { if (/\/api\/finops\?/.test(r.url())) pedidos.push(r.url()); });
  const rolada = await page.evaluate(() => scrollY);
  // o clique do Playwright rola a página até o botão: o evento direto no elemento não mexe na rolagem

  await page.getByRole("radio", { name: NOME.es, exact: true }).dispatchEvent("click");
  await expect(page.locator("html")).toHaveAttribute("lang", "es-ES");

  // A-2: o período e o filtro seguem; a rolagem da página fica onde estava (tolerância de 2 px)
  await expect(page).toHaveURL(urlDoRecorte);
  await expect(periodo).toHaveAttribute("aria-pressed", "true");
  expect(new URL(urlDoRecorte).searchParams.get("de")).toBe("2026-12-01");
  expect(new URL(urlDoRecorte).searchParams.get("ate")).toBe("2026-12-03");
  await expect(factory).toHaveValue("aurora");
  expect(await page.evaluate(() => scrollY), "rolagem da página").toBeGreaterThanOrEqual(rolada - 2);
  // colisão: nenhum pedido novo a /api/finops por causa da troca de idioma
  expect(pedidos, "pedidos novos a /api/finops").toEqual([]);
});

test("FI-3: projeto 'Filtros' e tarefa 'Arrumar A e B' saem iguais nos três idiomas", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  for (const idioma of ["pt", "es", "en"] as const) {
    await page.getByRole("radio", { name: NOME[idioma], exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", idioma === "pt" ? "pt-BR" : idioma === "es" ? "es-ES" : "en-US");
    const linha = page.getByTestId("finops-operacoes").locator("tbody tr").first();
    await expect(linha.locator("th.operacao a"), idioma).toHaveText("Arrumar A e B");
    await expect(linha.locator("td.projeto"), idioma).toHaveText("Filtros");
  }
});

test("FI-4: os papéis saem em maiúsculas nos três idiomas (WORKER, SUPERVISOR)", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  for (const idioma of ["pt", "es", "en"] as const) {
    await page.getByRole("radio", { name: NOME[idioma], exact: true }).click();
    // as opções de todos os filtros da lista de operações: o nome do papel é uma delas
    const opcoes = await page.getByTestId("finops-operacoes").locator("option").allTextContents();
    // maiúsculas: WORKER e SUPERVISOR aparecem como texto, nunca "Worker" nem "worker"
    expect(opcoes, idioma).toEqual(expect.arrayContaining(["WORKER", "SUPERVISOR"]));
    expect(opcoes.filter((o) => /worker|supervisor/i.test(o) && o !== o.toUpperCase()), idioma).toEqual([]);
  }
});

test("FI-5: o nome do modelo sai em negrito (peso 600 ou mais) nos três idiomas", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  for (const idioma of ["pt", "es", "en"] as const) {
    await page.getByRole("radio", { name: NOME[idioma], exact: true }).click();
    const peso = await page.getByTestId("finops-operacoes").locator("td.modelo strong").first().evaluate((e) => Number(getComputedStyle(e).fontWeight));
    // 600 é o peso pedido: o negrito do navegador (700) também passa
    expect(peso, idioma).toBeGreaterThanOrEqual(600);
  }
});
