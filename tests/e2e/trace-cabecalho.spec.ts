// F15b folha 3 (trace-cabecalho), ajustado pela F65 trace-na-ordem: o cabeçalho diz o essencial e "Mais detalhes" traz o resto. Dados sintéticos pela rota mockada.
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
const PASSOS = { recebeu: null, entregou: null, contexto: [], passos: [], total: 0, ferramentas: 0, erros: 0 };
async function cena(page: Page, d: unknown = detalhe) {
  await page.route("**/api/traces/9400", (route) => route.fulfill({ json: d }));
  await page.route("**/api/traces/9400/passos", (route) => route.fulfill({ json: PASSOS }));
}

test("TC-1: o cabeçalho tem o nome, o papel e o especialista; a tarefa e o projeto ficam em 'Mais detalhes'", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces/9400"));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Worker sintético");
  await expect(page.getByTestId("cabecalho")).toContainText("worker");
  await expect(page.getByTestId("cabecalho")).toContainText("agentspec:python:python-developer");
  await expect(page.getByTestId("cabecalho")).not.toContainText("repo-a");
  await page.getByRole("button", { name: "Mais detalhes" }).click();
  await expect(page.getByRole("region", { name: "Mais detalhes" })).toContainText("Folha A");
  await expect(page.getByRole("region", { name: "Mais detalhes" })).toContainText("repo-a");
});

test("TC-2: 'Quem pediu' leva ao trace de quem pediu; os agentes chamados aparecem em 'Mais detalhes', cada um com link; o título e o botão ficam na mesma linha", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces/9400"));
  const titulo = page.getByRole("heading", { level: 1 });
  await expect(titulo).toContainText("Worker sintético");
  await expect(page.getByTestId("cabecalho").getByRole("link", { name: /^(← |Voltar)/ })).toHaveCount(0);
  const [t, b] = [(await titulo.boundingBox())!, (await page.getByRole("button", { name: "Mais detalhes" }).boundingBox())!];
  expect(Math.abs(t.y - b.y)).toBeLessThanOrEqual(4);
  const pai = page.getByTestId("cabecalho").getByRole("link", { name: "Supervisor sintético" });
  await expect(pai).toHaveAttribute("href", "/traces/9300");
  await page.getByRole("button", { name: "Mais detalhes" }).click();
  const detalhes = page.getByRole("region", { name: "Mais detalhes" });
  await expect(detalhes.getByRole("link", { name: "Sub sintético" })).toHaveAttribute("href", "/traces/9401");
  await expect(detalhes.getByRole("link", { name: "Juiz sintético" })).toHaveAttribute("href", "/traces/9402");
});

test("TC-3: 'Mais detalhes' traz os quatro tipos de token, a soma, a duração, as chamadas e o contexto máximo", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces/9400"));
  await page.getByRole("button", { name: "Mais detalhes" }).click();
  const reg = page.getByRole("region", { name: "Mais detalhes" });
  const par = (rotulo: string) => reg.getByTestId("trace-par").filter({ hasText: rotulo }).first();
  await expect(par("Entrada")).toContainText("100");
  await expect(par("Saída")).toContainText("200");
  await expect(par("Escrita de cache")).toContainText("300");
  await expect(par("Leitura de cache")).toContainText("400");
  await expect(par("Total")).toContainText("1.000");
  await expect(par("Duração")).toContainText("1 min 30 s");
  await expect(par("Chamadas ao modelo")).toContainText("5");
  await expect(par("Contexto máximo")).toContainText("123.456");
});

test("TC-4: sem pai o cabeçalho não tem link de 'Quem pediu'; trace que não existe mostra o erro com 'Tentar de novo'", async ({ page, start }) => {
  const app = await start();
  await cena(page, { trace: { ...trace, temperature: "não registrada" }, pai: null, filhos: [] });
  await page.goto(app.url("/traces/9400"));
  await expect(page.getByTestId("cabecalho")).toContainText("Quem pediu");
  await expect(page.getByTestId("cabecalho").getByRole("link", { name: /Supervisor/ })).toHaveCount(0);
  await page.unroute("**/api/traces/9400");
  await page.route("**/api/traces/9400", (route) => route.fulfill({ status: 404, json: { error: "nao_encontrado" } }));
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("Não foi possível ler este trace.");
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
});

test("TC-5: a 390 'Mais detalhes' abre sem rolar para o lado e o axe passa nos 2 temas", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const tema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    await page.goto(app.url("/traces/9400"));
    await page.getByRole("button", { name: "Mais detalhes" }).click();
    await expect(page.getByRole("region", { name: "Mais detalhes" })).toContainText("repo-a");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  }
});
