// F15b folha 3 (trace-cabecalho): /traces/<id> mostra o cabeçalho com pai e filhos, e as estatísticas do trace. Dados sintéticos pela rota mockada.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const trace = {
  id: 9400, name: "Worker sintético", papel: "worker", especialista: "agentspec:python:python-developer", project: "repo-a", tarefa: "Folha A", semProva: null,
  model: "claude-sonnet-5-5", effort: "low", temperature: "1,0 · padrão fixo da API", startedAt: "2026-12-13T12:00:00.000Z", endedAt: "2026-12-13T12:01:30.000Z",
  durationMs: 90_000, tokens: 1_000, nanoUsd: 2_500_000_000, spans: 12, tools: 4, errors: 1, status: "done",
  tokensBy: { input: 100, output: 200, cacheWriteShort: 300, cacheWriteLong: 0, cacheRead: 400 }, turnos: 3, chamadas: 5, contextoMax: 123_456,
};
const detalhe = { trace, pai: { id: 9300, name: "Supervisor sintético", papel: "supervisor" }, filhos: [{ id: 9401, name: "Sub sintético", papel: "sub-worker" }, { id: 9402, name: "Juiz sintético", papel: "juiz" }] };
async function cena(page: Page, d: unknown = detalhe) {
  await page.route("**/api/traces/9400", (route) => route.fulfill({ json: d }));
  await page.route("**/api/runs/9400/spans", (route) => route.fulfill({ json: { spans: [], total: null, runs: [9400], handoff: null } }));
}

test("TC-1: o cabeçalho tem o nome, o selo de papel, o especialista, a tarefa e o projeto", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces/9400"));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Worker sintético");
  await expect(page.getByTestId("trace-papel")).toHaveText("worker");
  await expect(page.getByTestId("trace-cabecalho")).toContainText("especialista: agentspec:python:python-developer");
  await expect(page.getByTestId("trace-cabecalho")).toContainText("Folha A");
  await expect(page.getByTestId("trace-cabecalho")).toContainText("repo-a");
});

test("TC-2: Pai com o papel e Filhos com um link por filho; a volta fica com o caminho, sem repetição, e os botões ficam na linha do título", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces/9400"));
  const titulo = page.getByRole("heading", { level: 1 });
  await expect(titulo).toContainText("Worker sintético");
  await expect(page.getByTestId("trace-cabecalho").getByRole("link", { name: /^(← |Voltar)/ })).toHaveCount(0);
  const [t, b] = [(await titulo.boundingBox())!, (await page.getByRole("button", { name: "Mais detalhes" }).boundingBox())!];
  expect(Math.abs(t.y - b.y)).toBeLessThanOrEqual(4);
  const pai = page.getByRole("link", { name: /Pai: Supervisor sintético/ });
  await expect(pai).toHaveAttribute("href", "/traces/9300");
  await expect(pai).toContainText("supervisor");
  // F15b trace-primeira-tela: os filhos viram o botão "Filhos (N)", que abre a lista
  await page.getByRole("button", { name: "Filhos (2)" }).click();
  await expect(page.getByTestId("trace-filhos").getByRole("link")).toHaveText([/Sub sintético.*sub-worker/, /Juiz sintético.*juiz/]);
  await expect(page.getByTestId("trace-filhos").getByRole("link").nth(1)).toHaveAttribute("href", "/traces/9402");
});

test("TC-3: a região Estatísticas tem os 5 grupos com os pares chave e valor, e o total de tokens soma os quatro tipos", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces/9400"));
  // F15b trace-primeira-tela: os 5 grupos moram no painel que o botão "Mais detalhes" abre
  await page.getByRole("button", { name: "Mais detalhes" }).click();
  const reg = page.getByRole("region", { name: "Estatísticas" });
  await expect(reg.getByTestId("trace-grupo")).toHaveText([/^Tempo/, /^Tokens/, /^Custo/, /^Modelo/, /^Atividade/]);
  const par = (rotulo: string) => reg.getByTestId("trace-par").filter({ hasText: rotulo }).first();
  await expect(par("Entrada")).toContainText("100");
  await expect(par("Saída")).toContainText("200");
  await expect(par("Escrita de cache")).toContainText("300");
  await expect(par("Leitura de cache")).toContainText("400");
  await expect(par("Total")).toContainText("1.000");
  await expect(par("Duração")).toContainText("1 min 30 s");
  await expect(reg.getByTestId("trace-grupo").filter({ hasText: "Custo" })).toContainText("≈ US$");
  await expect(reg.getByTestId("trace-grupo").filter({ hasText: "Custo" })).toContainText("equivalente em API");
  await expect(par("Modelo")).toContainText("claude-sonnet-5-5");
  await expect(par("Esforço")).toContainText("low");
  await expect(par("Temperatura")).toContainText("1,0 · padrão fixo da API");
  await expect(par("Turnos")).toContainText("3");
  await expect(par("Chamadas ao modelo")).toContainText("5");
  await expect(par("Ferramentas")).toContainText("4");
  await expect(par("Erros")).toContainText("1");
});

test("TC-4: sem pai e sem filhos o cabeçalho diz 'Sem pai' e 'Filhos: 0'; trace que não existe mostra o erro com 'Tentar de novo'", async ({ page, start }) => {
  const app = await start();
  await cena(page, { trace: { ...trace, temperature: "não registrada" }, pai: null, filhos: [] });
  await page.goto(app.url("/traces/9400"));
  await expect(page.getByTestId("trace-cabecalho")).toContainText("Sem pai");
  await expect(page.getByRole("button", { name: "Filhos (0)" })).toBeVisible();
  await page.unroute("**/api/traces/9400");
  await page.route("**/api/traces/9400", (route) => route.fulfill({ status: 404, json: { error: "nao_encontrado" } }));
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("Não foi possível ler este trace.");
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
});

test("TC-5: a 390 as estatísticas empilham sem rolar na horizontal e o axe passa nos 2 temas", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const tema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    await page.goto(app.url("/traces/9400"));
    await page.getByRole("button", { name: "Mais detalhes" }).click();
    await expect(page.getByTestId("trace-grupo")).toHaveCount(5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  }
});
