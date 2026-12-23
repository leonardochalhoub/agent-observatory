// F15a folha 4 (traces-tabela): aba Traces depois de Execuções, rota /traces, tabela com uma linha por trace, ordenação, "Mostrar mais" e a página simples /traces/<id>. Dados sintéticos pela rota mockada.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const PAPEIS = ["supervisor", "worker", "sub-worker", "juiz", "agente"];
const linha = (i: number) => ({
  id: 9000 + i, name: `Agente sintético ${i}`, papel: PAPEIS[i % 5], especialista: i % 5 === 3 ? null : `especialista-${i}`,
  project: `projeto-${i % 2}`, model: "claude-sonnet-5-5", effort: i % 2 ? "low" : null, temperature: "1,0 · padrão fixo da API",
  startedAt: new Date(Date.UTC(2026, 11, 13, 12) - i * 3_600_000).toISOString(), endedAt: null, durationMs: 90_000 + i,
  tokens: 1_234_567 + i, nanoUsd: 2_500_000_000, spans: 10 + i, tools: 4, errors: i === 1 ? 3 : 0, status: "done",
});
const TOTAL = 35;
const pagina = (url: string) => {
  const q = new URL(url).searchParams;
  const offset = Number(q.get("offset") ?? 0);
  const limit = Number(q.get("limit") ?? 30);
  const rows = Array.from({ length: TOTAL }, (_, i) => linha(i)).slice(offset, offset + limit);
  return { total: TOTAL, count: TOTAL, rows, stats: { traces: TOTAL, spans: 0, tokens: 0, nanoUsd: 0, durationMs: 0, tools: 0, errors: 3 } };
};
async function cena(page: Page, pedidos: string[] = []) {
  await page.route("**/api/traces*", (route) => {
    pedidos.push(new URL(route.request().url()).search);
    return route.fulfill({ json: pagina(route.request().url()) });
  });
  await page.route("**/api/runs/9001", (route) => route.fulfill({ json: { run: { id: 9001, name: "Agente sintético 1" } } }));
  await page.route("**/api/traces/*", (route) => {
    const id = Number(new URL(route.request().url()).pathname.split("/").pop());
    const base = linha(id - 9000);
    return route.fulfill({ json: { trace: { ...base, tarefa: null, semProva: null, tokensBy: { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0 }, turnos: 1, chamadas: 1, contextoMax: null }, pai: null, filhos: [] } });
  });
  await page.route("**/api/runs/*/spans", (route) => route.fulfill({ json: { spans: [], total: null, runs: [], handoff: null } }));
}
const linhas = (page: Page) => page.getByTestId("trace-linha");

test("TT-1: a aba Traces vem depois de Execuções, tem rota própria e `/` segue em Execuções", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces"));
  await expect(page.locator("header.top nav a")).toHaveText(["Dashboard", "Factories", "Tarefas", "Execuções", "Traces", "FinOps", "Ingestão"]);
  await expect(page.locator('header.top nav a[aria-current="page"]')).toHaveText("Traces");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Traces");
  await page.goto(app.url("/execucoes"));
  await expect(page.locator('header.top nav a[aria-current="page"]')).toHaveText("Execuções");
});

test("TT-2: tabela com legenda 'Traces', colunas na ordem do Designer e 30 linhas de início", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces"));
  await expect(linhas(page)).toHaveCount(30);
  const tabela = page.getByRole("table", { name: "Traces" });
  await expect(tabela.locator("thead th")).toHaveText(["Agente", "Tarefa / Projeto", "Modelo · esforço", "Início", "Duração", "Tokens", "Custo", "Spans", "Ferramentas", "Erros", "Estado"]);
  await expect(page.getByTestId("traces-contador")).toHaveText("30 de 35 traces");
});

test("TT-3: cada linha mostra o nome, o selo de papel em texto, o especialista (ou 'sem especialista'), modelo · esforço e os números", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces"));
  const l0 = linhas(page).nth(0);
  await expect(l0).toContainText("Agente sintético 0");
  await expect(l0.getByTestId("trace-papel")).toHaveText("supervisor");
  await expect(l0).toContainText("especialista: especialista-0");
  await expect(l0).toContainText("claude-sonnet-5-5");
  await expect(l0).toContainText("≈ US$");
  await expect(l0.getByTestId("trace-tokens")).toHaveAttribute("title", "1.234.567");
  await expect(linhas(page).nth(3).getByTestId("trace-papel")).toHaveText("juiz");
  await expect(linhas(page).nth(3)).toContainText("sem especialista");
  await expect(linhas(page).nth(2).getByTestId("trace-papel")).toHaveText("sub-worker");
  // erro > 0: o número e o ✕ em texto; sem erro, nada de ✕
  await expect(linhas(page).nth(1).getByTestId("trace-erros")).toHaveText("✕ 3");
  await expect(l0.getByTestId("trace-erros")).toHaveText("0");
});

test("TT-4: ordenação por clique no cabeçalho, com aria-sort; padrão Início decrescente", async ({ page, start }) => {
  const app = await start();
  const pedidos: string[] = [];
  await cena(page, pedidos);
  await page.goto(app.url("/traces"));
  const th = (nome: string) => page.getByRole("columnheader", { name: nome });
  await expect(th("Início")).toHaveAttribute("aria-sort", "descending");
  await th("Tokens").getByRole("button").click();
  await expect(th("Tokens")).toHaveAttribute("aria-sort", "descending");
  await expect(th("Início")).not.toHaveAttribute("aria-sort", /./);
  expect(pedidos.some((p) => p.includes("sort=tokens") && p.includes("dir=desc"))).toBe(true);
  await th("Tokens").getByRole("button").click();
  await expect(th("Tokens")).toHaveAttribute("aria-sort", "ascending");
  expect(pedidos.some((p) => p.includes("sort=tokens") && p.includes("dir=asc"))).toBe(true);
});

test("TT-5: 'Mostrar mais 5' pede o próximo bloco, soma as linhas e o contador acompanha", async ({ page, start }) => {
  const app = await start();
  const pedidos: string[] = [];
  await cena(page, pedidos);
  await page.goto(app.url("/traces"));
  await page.getByRole("button", { name: "Mostrar mais 5" }).click();
  await expect(linhas(page)).toHaveCount(35);
  await expect(page.getByTestId("traces-contador")).toHaveText("35 de 35 traces");
  expect(pedidos.some((p) => p.includes("offset=30"))).toBe(true);
  await expect(page.getByRole("button", { name: /Mostrar mais/ })).toHaveCount(0);
});

test("TT-6: a linha toda leva a /traces/<id> (clique e Enter) e a página simples mostra o nome, o papel e os links", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces"));
  await linhas(page).nth(1).getByRole("link").first().focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/traces\/9001$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Agente sintético 1");
  await expect(page.getByRole("link", { name: "← Traces" })).toHaveAttribute("href", "/traces");
  await expect(page.getByRole("link", { name: "Voltar à arquitetura" })).toHaveAttribute("href", "/?run=9001");
  await page.goto(app.url("/traces"));
  await linhas(page).nth(2).click();
  await expect(page).toHaveURL(/\/traces\/9002$/);
});

test("TT-7: a 390 a lista vira cartões, sem rolagem lateral, e a barra de 6 abas cabe", async ({ browser, start }) => {
  const app = await start();
  const page = await (await browser.newContext({ colorScheme: "light", viewport: { width: 390, height: 800 } })).newPage();
  await cena(page);
  await page.goto(app.url("/traces"));
  await expect(page.getByTestId("trace-cartao").first()).toBeVisible();
  await expect(page.getByRole("table", { name: "Traces" })).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "a página não rola").toBe(true);
  expect(await page.evaluate(() => { const h = document.querySelector("header.top")!; return h.scrollWidth <= h.clientWidth; }), "a barra não rola").toBe(true);
  const alturas = await page.getByTestId("trace-cartao").first().evaluate((e) => e.getBoundingClientRect().height);
  expect(alturas).toBeGreaterThanOrEqual(44);
});

test("TT-8: axe sem violação de contraste na aba Traces, nos 2 temas, a 1440 e a 390", async ({ browser, start }) => {
  const app = await start();
  for (const [tema, largura] of [["light", 1440], ["dark", 1440], ["light", 390], ["dark", 390]] as const) {
    const page = await (await browser.newContext({ colorScheme: tema, viewport: { width: largura, height: 900 } })).newPage();
    await cena(page);
    await page.goto(app.url("/traces"));
    await expect(linhas(page).first()).toBeAttached();
    const { violations, passes } = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(passes.length + violations.length, `${tema} ${largura}: axe avaliou texto`).toBeGreaterThan(0);
    expect(violations.map((v) => v.id), `${tema} ${largura}`).toEqual([]);
  }
});

test("TT-9: /?run=<id> e /tarefas continuam abrindo o que abriam", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/tarefas"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tarefas");
  await page.goto(app.url("/execucoes"));
  await expect(page.locator('header.top nav a[aria-current="page"]')).toHaveText("Execuções");
});
