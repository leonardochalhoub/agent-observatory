// F11 folha 2b2 e F26: filtro "Tarefa" na lista de Execuções (`/execucoes?tarefa=<n>`), pílula do recorte e contador. Dados sintéticos pelas rotas trocadas.
import type { Page } from "@playwright/test";
import { expect, respostaDeLista, test } from "./app";

const itens = (page: Page) => page.getByTestId("run-item");
const POR_TAREFA: Record<string, number[]> = { "101": [5000, 5001, 5002], "102": [5003], "103": [] };
const tarefas = [101, 102, 103].map((numero) => ({
  numero, titulo: `Tarefa sintética ${numero}`, resumo: null, estado: "done", bot: "bot-a", criadaEm: "2026-12-01T10:00:00Z", atualizadaEm: "2026-12-01T10:00:00Z",
  despachos: [], execucoes: POR_TAREFA[String(numero)], total: { tokens: { input: 1, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 1 }, nanoUsd: 1, missing: 0, calls: 1, startedAt: null, endedAt: null, durationMs: 1, agents: 1 },
}));

/** 8 execuções; as de cada tarefa vêm de POR_TAREFA. Anota cada URL pedida de /api/runs. */
async function cena(page: Page, pedidos: string[] = []) {
  await page.route("**/api/tarefas*", (route) => route.fulfill({ json: { tarefas } }));
  // o caminho da tarefa: uma factory e ela; é dele que saem o nome da pílula e o lugar do ×
  await page.route("**/api/caminho?*", (route) => {
    const n = new URL(route.request().url()).searchParams.get("tarefa");
    const aba = { href: "/execucoes?factory=horta", n: 8, por: "Factory Horta do Bairro" };
    const passos = [{ tipo: "factory", nome: "Factory Horta do Bairro", href: "/factories/horta" }, ...(n === null ? [] : [{ tipo: "tarefa", nome: `Tarefa sintética ${n}`, href: `/tarefas/${n}` }])];
    return route.fulfill({ json: { passos, abas: { tarefas: aba, execucoes: aba, traces: aba } } });
  });
  await page.route("**/api/runs*", async (route) => {
    const url = route.request().url();
    pedidos.push(new URL(url).search);
    const body = await (await route.fetch({ url: url.split("?")[0] })).json();
    const seed = (body.runs ?? []).find((r: any) => !r.child && r.kind === "main");
    const todas = Array.from({ length: 8 }, (_, i) => ({
      ...seed, id: 5000 + i, externalId: `t${i}`, label: `Execução ${i}`, repo: "painel", branch: "main", taskId: null,
      startedAt: new Date(Date.UTC(2026, 11, 1, 12) - i * 3_600_000).toISOString(), workers: 0,
    }));
    const t = new URL(url).searchParams.get("tarefa");
    const runs = t === null ? todas : todas.filter((r) => (POR_TAREFA[t] ?? []).includes(r.id));
    const r = respostaDeLista(url, body, runs);
    await route.fulfill({ json: t === null ? r : { ...r, all: r.count } });
  });
}

test("FT-1: a lista de Execuções tem o filtro `Tarefa` com `Todas as tarefas` e uma opção por tarefa", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/execucoes"));
  const sel = page.getByLabel("Tarefa", { exact: true });
  await expect(sel).toBeVisible();
  await expect(sel.locator("option")).toHaveText(["Todas as tarefas", "Tarefa sintética 101", "Tarefa sintética 102", "Tarefa sintética 103"]);
  await expect(itens(page)).toHaveCount(8);
  await expect(page.getByTestId("run-count")).toHaveText("8 execuções");
});

test("FT-2: escolher uma tarefa pede `tarefa=<n>`, põe `?tarefa=<n>` na URL, mostra a pílula e o contador `N execuções desta tarefa`", async ({ page, start }) => {
  const app = await start();
  const pedidos: string[] = [];
  await cena(page, pedidos);
  await page.goto(app.url("/execucoes"));
  await page.getByLabel("Tarefa", { exact: true }).selectOption("101");
  await expect(itens(page)).toHaveCount(3);
  await expect(page).toHaveURL(/\/execucoes\?tarefa=101$/);
  expect(pedidos.some((p) => p.includes("tarefa=101"))).toBe(true);
  await expect(page.getByTestId("recorte")).toHaveText("Recorte: Tarefa «Tarefa sintética 101»×");
  await expect(page.getByRole("link", { name: "Tirar o recorte de tarefa" })).toBeVisible();
  await expect(page.getByTestId("run-count")).toHaveText("3 execuções desta tarefa");
});

test("FT-3: abrir `/execucoes?tarefa=102` direto já vem filtrado, com a opção marcada", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/execucoes?tarefa=102"));
  await expect(itens(page)).toHaveCount(1);
  await expect(page.getByLabel("Tarefa", { exact: true })).toHaveValue("102");
  await expect(page.getByTestId("recorte")).toHaveText("Recorte: Tarefa «Tarefa sintética 102»×");
});

test("FT-4: `Todas as tarefas` tira o recorte da URL e volta todas as execuções", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/execucoes?tarefa=101"));
  await expect(itens(page)).toHaveCount(3);
  await page.getByLabel("Tarefa", { exact: true }).selectOption("");
  await expect(itens(page)).toHaveCount(8);
  await expect(page).toHaveURL(/\/execucoes$/);
  await expect(page.getByTestId("recorte")).toHaveCount(0);
});

test("FT-5: tarefa sem execução diz `Nenhuma execução para esta tarefa.` e oferece sair do recorte", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/execucoes?tarefa=103"));
  await expect(page.getByText("Nenhuma execução para esta tarefa.")).toBeVisible();
  await expect(itens(page)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Tirar o recorte de tarefa" })).toBeVisible();
});
