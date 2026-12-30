// Medidas da lista usam apenas traces sintéticos servidos pelo teste.
import type { Locator, Page } from "@playwright/test";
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

const altura = (el: Locator) => el.evaluate((e) => e.getBoundingClientRect().height);

// C2-3 a C2-6: uma lista com as linhas e os indicadores que cada teste precisa
async function listaCom(page: Page, linhas: unknown[], estatisticas: unknown = stats) {
  await page.route("**/api/traces?*", (route) => route.fulfill({ json: { total: linhas.length, count: linhas.length, rows: linhas, stats: estatisticas, opcoes } }));
}
const TITULO_CORTADO = "Tarefa sintética de título longo, que não cabe em duas linhas nem na coluna mais larga da tabela: ".repeat(3).trim();
const linhaComTitulo = (tarefa: string, tarefaNumero: number | null) => ({
  ...trace,
  id: 9870,
  name: "Aurora sintética",
  papel: "worker",
  especialista: "agentspec:teste:worker-titulo",
  abertura: null,
  project: "Projeto de demonstração com um nome longo o bastante para não caber em uma linha da tabela",
  tarefa,
  tarefaNumero,
});

test("C2-3: em 390×844, cada um dos seis indicadores tem o rótulo de 12 px acima do valor de 14 px, com 2 px entre eles, e o tempo total numa linha só", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: 844 });
  await listaCom(page, rows, { ...stats, durationMs: 1_378_860_000 });
  await page.goto(app.url("/traces"));

  const cartoes = page.getByTestId("trace-stat");
  await expect(cartoes).toHaveCount(6);
  for (const [index, cartao] of (await cartoes.all()).entries()) {
    const rotulo = cartao.locator(".trace-stat-rotulo");
    const valor = cartao.locator(".trace-stat-valor");
    const caixaRotulo = await rotulo.boundingBox();
    const caixaValor = await valor.boundingBox();
    expect(caixaRotulo, `indicador ${index + 1}: rótulo visível`).not.toBeNull();
    expect(caixaValor, `indicador ${index + 1}: valor visível`).not.toBeNull();
    expect(await rotulo.evaluate((e) => getComputedStyle(e).fontSize), `indicador ${index + 1}: rótulo de 12 px`).toBe("12px");
    expect(await valor.evaluate((e) => getComputedStyle(e).fontSize), `indicador ${index + 1}: valor de 14 px`).toBe("14px");
    const fimDoRotulo = caixaRotulo!.y + caixaRotulo!.height;
    expect(caixaValor!.y, `indicador ${index + 1}: rótulo acima do valor`).toBeGreaterThanOrEqual(fimDoRotulo);
    expect(caixaValor!.y - fimDoRotulo, `indicador ${index + 1}: 2 px entre rótulo e valor`).toBeCloseTo(2, 0);
    expect(caixaValor!.height, `indicador ${index + 1}: valor em uma linha`).toBeLessThanOrEqual(19);
  }
  await expect(page.getByTestId("stat-tempo"), "tempo total em uma linha, sem quebrar").toHaveText("383 h 01 min");
});

test("C2-4: em 1272×649, o título tem até duas linhas, a sigla e o projeto uma linha cada, e a linha da tabela até 80 px", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.route("**/api/siglas*", (r) => r.fulfill({ json: { chaves: { "9001": "LAU-901" } } }));
  await listaCom(page, [linhaComTitulo(TITULO_CORTADO, 9001)]);
  await page.goto(app.url("/traces"));

  const linha = page.getByTestId("trace-linha").first();
  const sigla = linha.getByTestId("sigla");
  const titulo = linha.getByTestId("trace-tarefa");
  await expect(sigla).toHaveText("LAU-901");
  const entrelinhas = await titulo.evaluate((e) => parseFloat(getComputedStyle(e).lineHeight));
  expect(entrelinhas, "entrelinha do título em px").toBeGreaterThan(0);
  const alturaDoTitulo = await altura(titulo);
  expect(alturaDoTitulo, "título com duas linhas (cortado)").toBeGreaterThanOrEqual(2 * entrelinhas - 1);
  expect(alturaDoTitulo, "título em até duas linhas").toBeLessThanOrEqual(2 * entrelinhas + 1);
  expect(await altura(sigla), "sigla em uma linha").toBeLessThanOrEqual(17);
  expect(await altura(linha.getByTestId("trace-projeto")), "projeto em uma linha").toBeLessThanOrEqual(16);
  expect(await altura(linha), "linha da tabela até 80 px").toBeLessThanOrEqual(80);
});

test("C2-5: em 1272×649, título cortado vira botão: o foco mostra a dica com o título inteiro logo abaixo dele, o clique a fixa sem mudar a URL, o Esc fecha, e o title traz o texto inteiro", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await listaCom(page, [linhaComTitulo(TITULO_CORTADO, null)]);
  await page.goto(app.url("/traces"));

  const linha = page.getByTestId("trace-linha").first();
  const titulo = linha.getByTestId("trace-tarefa");
  const dica = linha.getByRole("tooltip");
  await expect(titulo, "título cortado é botão").toHaveAttribute("role", "button");
  await expect(titulo, "title com o texto inteiro, para o mouse").toHaveAttribute("title", TITULO_CORTADO);
  await expect(dica, "dica fechada").toBeHidden();
  const endereco = page.url();
  await titulo.focus();
  await expect(dica, "o foco mostra a dica").toBeVisible();
  await expect(dica, "a dica traz o título inteiro").toHaveText(TITULO_CORTADO);
  const caixaDoTitulo = await titulo.boundingBox();
  const caixaDaDica = await dica.boundingBox();
  expect(Math.abs(caixaDaDica!.y - (caixaDoTitulo!.y + caixaDoTitulo!.height)), "a dica cai logo abaixo do título").toBeLessThanOrEqual(1);
  await titulo.click();
  await page.keyboard.press("Tab");
  await expect(dica, "o clique fixa a dica, mesmo com o foco fora dela").toBeVisible();
  expect(page.url(), "o clique no título não muda a URL").toBe(endereco);
  await page.keyboard.press("Escape");
  await expect(dica, "o Esc fecha a dica").toBeHidden();
});

test("C2-6: em 1272×649, título que cabe inteiro não vira botão: segue como texto, e o clique na linha abre o trace", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await listaCom(page, [linhaComTitulo("Tarefa curta", null)]);
  await page.goto(app.url("/traces"));

  const linha = page.getByTestId("trace-linha").first();
  const titulo = linha.getByTestId("trace-tarefa");
  await expect(titulo).toHaveText("Tarefa curta");
  await expect(titulo, "sem botão").not.toHaveAttribute("role", "button");
  await expect(linha.getByRole("tooltip"), "sem dica").toHaveCount(0);
  await titulo.click();
  await expect(page).toHaveURL(/\/traces\/9870$/);
});
