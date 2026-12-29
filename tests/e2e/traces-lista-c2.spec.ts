// Medidas da lista usam apenas traces sintéticos servidos pelo teste.
import { expect, test } from "./app";
import { trace, TRACE_ID } from "./trace-na-ordem-cena";

const especialistaLongo = "agentspec:python:especialista-de-validacao-com-um-nome-deliberadamente-extenso";
const nomes = ["Aurora sintética", "Brisa sintética", "Cobalto sintético", "Duna sintética", "Estrela sintética", "Farol sintético"];
const rows = nomes.map((name, index) => ({
  ...trace,
  id: index === 0 ? TRACE_ID : 9860 + index,
  name,
  papel: "worker",
  especialista: index === 0 ? especialistaLongo : `agentspec:teste:worker-${index}`,
  abertura: null,
  project: "Projeto de demonstração",
  tarefa: `Tarefa sintética ${index + 1}`,
  tarefaNumero: null,
}));
const stats = { traces: 6, spans: 30, tokens: 600, nanoUsd: 0, durationMs: 6000, tools: 6, errors: 0 };
const opcoes = { tarefas: rows.map((row) => row.tarefa), projetos: [rows[0].project], modelos: [trace.model] };

async function lista(page: import("@playwright/test").Page) {
  await page.route("**/api/traces?*", (route) => route.fulfill({ json: { total: 6, count: 6, rows, stats, opcoes } }));
}

test("C2-1: seis linhas inteiras cabem até 72 px em 1272×649 e Ver revela a especialidade integral", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await lista(page);
  await page.goto(app.url("/traces"));

  const linhas = page.getByTestId("trace-linha");
  await expect(linhas).toHaveCount(6);
  for (const [index, linha] of (await linhas.all()).entries()) {
    const caixa = await linha.boundingBox();
    expect(caixa, "cada linha deve ter uma caixa visível").not.toBeNull();
    expect.soft(caixa!.height, `linha ${index + 1}: altura máxima de 72 px`).toBeLessThanOrEqual(72);
    expect.soft(caixa!.y, `linha ${index + 1}: topo dentro da janela`).toBeGreaterThanOrEqual(0);
    expect.soft(caixa!.y + caixa!.height, `linha ${index + 1}: fim dentro dos 649 px`).toBeLessThanOrEqual(649);
  }
  const ver = linhas.filter({ hasText: nomes[0] }).getByRole("button", { name: "Ver", exact: true });
  await expect(ver, "Ver está disponível na linha de especialidade longa").toBeVisible();
  await ver.click();
  const dialogo = page.getByRole("dialog");
  await expect(dialogo).toBeVisible();
  await expect(dialogo).toContainText(especialistaLongo);
});

test("C2-2: em 390×844 o primeiro cartão começa até 500, termina até 800 e filtros colapsados contam os ativos", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: 844 });
  await lista(page);
  await page.goto(app.url("/traces?papel=worker&projeto=Projeto%20de%20demonstra%C3%A7%C3%A3o"));

  const cartao = page.getByTestId("trace-cartao").first();
  await expect(cartao).toBeVisible();
  const caixa = await cartao.boundingBox();
  expect(caixa).not.toBeNull();
  expect.soft(caixa!.y, "topo do primeiro cartão até 500 px").toBeLessThanOrEqual(500);
  expect.soft(caixa!.y + caixa!.height, "fim do primeiro cartão até 800 px").toBeLessThanOrEqual(800);
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), "sem rolagem horizontal").toBeLessThanOrEqual(390);

  // Papel + projeto = 2 filtros ativos.
  const filtros = page.getByRole("button", { name: "Filtros (2)", exact: true });
  await expect(filtros, "o botão de filtros informa os dois filtros ativos").toBeVisible();
  await expect(filtros).toHaveAttribute("aria-expanded", "false");
});
