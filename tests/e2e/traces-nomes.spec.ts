// F15b folha 1 (traces-nomes): a coluna Tarefa / Projeto e o cartão a 390 mostram a tarefa e o projeto resolvidos; sem prova, o motivo. Dados sintéticos pela rota mockada.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const base = { especialista: null, model: "claude-sonnet-5-5", effort: "low", temperature: "1,0 · padrão fixo da API", startedAt: "2026-12-13T12:00:00.000Z", endedAt: null, durationMs: 90_000, tokens: 1000, nanoUsd: 1_000_000_000, spans: 5, tools: 2, errors: 0, status: "done" };
const LINHAS = [
  { ...base, id: 9101, name: "Juiz de código e SQL · Mostrar o custo de cada agente", papel: "juiz", project: "repo-real", tarefa: "Mostrar o custo de cada agente", semProva: null },
  { ...base, id: 9102, name: "Juiz de código e SQL · tarefa não identificada", papel: "juiz", project: "tarefa não identificada", tarefa: null, semProva: "pasta temporária sem folha registrada" },
  { ...base, id: 9103, name: "Sessão avulsa", papel: "agente", project: "proj-b", tarefa: null, semProva: null },
];
async function cena(page: Page) {
  await page.route("**/api/traces*", (route) => route.fulfill({ json: { total: 3, count: 3, rows: LINHAS, stats: { traces: 3, spans: 15, tokens: 3000, nanoUsd: 3_000_000_000, durationMs: 270_000, tools: 6, errors: 0 } } }));
}
const linha = (page: Page, i: number) => page.getByTestId("trace-linha").nth(i);

test("TNM-1: a linha mostra a tarefa e, abaixo, o repositório", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces"));
  await expect(linha(page, 0).getByTestId("trace-tarefa")).toHaveText("Mostrar o custo de cada agente");
  await expect(linha(page, 0).getByTestId("trace-projeto")).toHaveText("repo-real");
});

test("TNM-2: sem prova da folha a linha diz 'tarefa não identificada' e o motivo, sem repetir o projeto", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces"));
  await expect(linha(page, 1).getByTestId("trace-tarefa")).toHaveText("tarefa não identificada");
  await expect(linha(page, 1).getByTestId("trace-projeto")).toHaveText("pasta temporária sem folha registrada");
});

test("TNM-3: fora da fábrica não há tarefa: 'sem tarefa da fábrica' e o projeto", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces"));
  await expect(linha(page, 2).getByTestId("trace-tarefa")).toHaveText("sem tarefa da fábrica");
  await expect(linha(page, 2).getByTestId("trace-projeto")).toHaveText("proj-b");
});

test("TNM-4: a 390 o cartão mostra a tarefa, sem rolar na horizontal, e o axe não acha violação nos 2 temas", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const tema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    await page.goto(app.url("/traces"));
    await expect(page.getByTestId("trace-cartao").nth(0).getByTestId("trace-tarefa")).toHaveText("Mostrar o custo de cada agente");
    await expect(page.getByTestId("trace-cartao").nth(1).getByTestId("trace-tarefa")).toHaveText("tarefa não identificada");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  }
});
