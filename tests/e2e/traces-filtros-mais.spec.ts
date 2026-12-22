// F15b folha 2 (traces-filtros-mais): filtros Tarefa, Projeto, Modelo e Período com opções da API, pílulas, URL e linha de ~40 px a 1440. Dados sintéticos pela rota mockada.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const linha = (i: number) => ({
  id: 9300 + i, name: `Agente ${i}`, papel: "worker", especialista: "agentspec:python:python-developer", project: "repo-a", tarefa: "Folha A", semProva: null,
  model: "claude-sonnet-5-5", effort: "low", temperature: "1,0 · padrão fixo da API", startedAt: "2026-12-13T12:00:00.000Z", endedAt: null,
  durationMs: 90_000, tokens: 1000, nanoUsd: 1_000_000_000, spans: 5, tools: 2, errors: 0, status: "done",
});
const OPCOES = { tarefas: ["Folha A", "Folha B"], projetos: ["repo-a", "repo-b"], modelos: ["claude-haiku-5-5", "claude-sonnet-5-5"] };
async function cena(page: Page, pedidos: string[] = []) {
  await page.route("**/api/traces*", (route) => {
    pedidos.push(new URL(route.request().url()).search);
    const rows = [linha(0), linha(1)];
    return route.fulfill({ json: { total: 2, count: 2, rows, opcoes: OPCOES, stats: { traces: 2, spans: 10, tokens: 2000, nanoUsd: 2_000_000_000, durationMs: 180_000, tools: 4, errors: 0 } } });
  });
}

test("TFM-1: quatro filtros com rótulo visível e opções vindas da API", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces"));
  await expect(page.getByLabel("Tarefa", { exact: true }).locator("option")).toHaveText(["Todas as tarefas", "Folha A", "Folha B"]);
  await expect(page.getByLabel("Projeto", { exact: true }).locator("option")).toHaveText(["Todos os projetos", "repo-a", "repo-b"]);
  await expect(page.getByLabel("Modelo", { exact: true }).locator("option")).toHaveText(["Todos os modelos", "claude-haiku-5-5", "claude-sonnet-5-5"]);
  await expect(page.getByLabel("Período", { exact: true }).locator("option")).toHaveText(["Todo o período", "Dia", "Semana", "Mês", "6 meses"]);
});

test("TFM-2: escolher refaz o pedido com tarefa, projeto, modelo e periodo e a URL guarda na ordem", async ({ page, start }) => {
  const app = await start();
  const pedidos: string[] = [];
  await cena(page, pedidos);
  await page.goto(app.url("/traces"));
  await page.getByLabel("Tarefa", { exact: true }).selectOption("Folha B");
  await page.getByLabel("Projeto", { exact: true }).selectOption("repo-b");
  await page.getByLabel("Modelo", { exact: true }).selectOption("claude-haiku-5-5");
  await page.getByLabel("Período", { exact: true }).selectOption("semana");
  await expect.poll(() => pedidos.at(-1) ?? "").toContain("tarefa=Folha+B");
  const ultimo = new URLSearchParams(pedidos.at(-1));
  expect([ultimo.get("projeto"), ultimo.get("modelo"), ultimo.get("periodo")]).toEqual(["repo-b", "claude-haiku-5-5", "semana"]);
  await expect(page).toHaveURL(/\/traces\?tarefa=Folha\+B&projeto=repo-b&modelo=claude-haiku-5-5&periodo=semana$/);
});

test("TFM-3: a URL vale ao abrir direto; pílulas na ordem; remover uma tira só ela; Limpar filtros tira todas", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces?papel=worker&tarefa=Folha+A&projeto=repo-a&modelo=claude-sonnet-5-5&periodo=mes"));
  await expect(page.getByLabel("Tarefa", { exact: true })).toHaveValue("Folha A");
  await expect(page.getByLabel("Período", { exact: true })).toHaveValue("mes");
  await expect(page.getByTestId("trace-pilula")).toHaveText(["Papel: worker", "Tarefa: Folha A", "Projeto: repo-a", "Modelo: claude-sonnet-5-5", "Período: Mês"]);
  await page.getByRole("button", { name: "Remover filtro Projeto" }).click();
  await expect(page).toHaveURL(/\/traces\?papel=worker&tarefa=Folha\+A&modelo=claude-sonnet-5-5&periodo=mes$/);
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page).toHaveURL(/\/traces$/);
  await expect(page.getByTestId("trace-pilula")).toHaveCount(0);
});

test("TFM-4: valor de periodo fora da lista é ignorado sem erro", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces?periodo=ontem"));
  await expect(page.getByLabel("Período", { exact: true })).toHaveValue("");
  await expect(page.getByTestId("trace-pilula")).toHaveCount(0);
});

test("TFM-5: a linha da tabela a 1440 tem cerca de 40 px (36 a 48) e o axe passa nos 2 temas, a 1440 e a 390", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  for (const [w, tema] of [[1440, "light"], [1440, "dark"], [390, "light"], [390, "dark"]] as const) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.emulateMedia({ colorScheme: tema });
    await page.goto(app.url("/traces?projeto=repo-a"));
    if (w === 1440) {
      const h = (await page.getByTestId("trace-linha").first().boundingBox())!.height;
      expect(h).toBeGreaterThanOrEqual(36);
      expect(h).toBeLessThanOrEqual(48);
    } else {
      for (const id of ["Tarefa", "Projeto", "Modelo", "Período"]) expect((await page.getByLabel(id, { exact: true }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  }
});
