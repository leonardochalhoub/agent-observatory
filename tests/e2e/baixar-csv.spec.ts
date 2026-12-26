// Folha relatorios-csv (tarefa 346): "Baixar CSV" no FinOps e nos Traces, com o filtro escolhido. Dados INVENTADOS, pela rota mockada.
import { readFile } from "node:fs/promises";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";

const botao = (page: Page) => page.getByTestId("baixar-csv");

/** Clica, espera o download e devolve o nome e as linhas (sem BOM nem a quebra final). */
async function baixa(page: Page, alvo: Locator) {
  const [download] = await Promise.all([page.waitForEvent("download"), alvo.click()]);
  const texto = await readFile((await download.path())!, "utf8");
  expect(texto.startsWith("﻿"), "BOM").toBe(true);
  return { nome: download.suggestedFilename(), texto, linhas: texto.slice(1).replace(/\r\n$/, "").split("\r\n") };
}
/** Visível, 44 px de altura abaixo de 1200 e nada de rolagem lateral a 390. */
async function cabe(page: Page) {
  for (const width of [984, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(botao(page)).toBeVisible();
    expect((await botao(page).boundingBox())!.height, `altura a ${width}`).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

const OPERACOES = Array.from({ length: 40 }, (_, i) => ({
  id: 9000 + i, agente: `agente-${i}`, titulo: `TITULO-SECRETO ${i}`, quando: new Date(Date.UTC(2026, 11, 10, 15) - i * 60_000).toISOString(),
  projeto: i % 2 ? "agenda" : "=loja", papel: "worker", modelos: ["claude-haiku-5-5"], cobranca: "subscription", tokens: 1000, nanoUsd: (i + 1) * 1e9, missing: 0, calls: 2, factory: "sem-factory",
}));

test("BC-1: no FinOps baixa todas as operações do filtro, na ordem da tela, sem título", async ({ page, start }) => {
  const app = await start();
  await page.route(/\/api\/finops\?/, (r) => (new URL(r.request().url()).searchParams.get("more") === "operacoes" ? r.fulfill({ json: { rows: OPERACOES } }) : r.continue()));
  await page.goto(app.url("/finops"));
  const card = page.getByTestId("finops-operacoes");
  await expect(card.locator("tbody tr")).toHaveCount(10);
  await card.getByRole("combobox", { name: "Projeto" }).selectOption("=loja");
  await card.getByRole("combobox", { name: "Ordem" }).selectOption("caras");
  await expect(card.getByRole("button", { name: /^Baixar CSV/ })).toBeVisible();
  const { nome, texto, linhas } = await baixa(page, botao(page));
  expect(nome).toMatch(/^finops-operacoes-\d{4}-\d{2}-\d{2}\.csv$/);
  expect(linhas, "cabeçalho e as 20 do filtro, não só as 10 à vista").toHaveLength(21);
  expect(linhas[1]!.startsWith("9038;")).toBe(true);
  expect(linhas[1]).toContain(";'=loja;");
  expect(texto).not.toMatch(/SECRET|;agenda;/);
  await card.getByPlaceholder("título ou projeto").fill("nada disso");
  await expect(botao(page)).toBeDisabled();
  await card.getByPlaceholder("título ou projeto").fill("");
  await cabe(page);
});

const TRACES = Array.from({ length: 900 }, (_, i) => ({
  id: 100 + i, name: `NOME-SECRETO ${i}`, papel: "worker", especialista: "especialista-telas", abertura: null, project: "loja", tarefa: "TAREFA-SECRETA", semProva: null,
  model: "claude-sonnet-5-5", effort: "low", temperature: "1,0 · padrão fixo da API", startedAt: new Date(Date.UTC(2026, 11, 13, 12) - i * 60_000).toISOString(), endedAt: null,
  durationMs: 1000, tokens: 1000, nanoUsd: 1_000_000, spans: 5, tools: 2, errors: i % 4 === 0 ? 1 : 0, status: "done",
}));

/** A rota de Traces com filtro de erro e paginação; `falha` faz a 2ª página responder erro. */
async function cenaDeTraces(page: Page, pedidos: URLSearchParams[], falha = false) {
  await page.route(/\/api\/traces\?/, (r) => {
    const q = new URL(r.request().url()).searchParams;
    pedidos.push(q);
    const lista = TRACES.filter((x) => q.get("erro") !== "1" || x.errors > 0);
    const offset = Number(q.get("offset") ?? 0);
    if (falha && offset > 0) return r.fulfill({ status: 500, json: {} });
    return r.fulfill({ json: { total: TRACES.length, count: lista.length, rows: lista.slice(offset, offset + Number(q.get("limit") ?? 30)), stats: { traces: lista.length, spans: 0, tokens: 0, nanoUsd: 0, durationMs: 0, tools: 0, errors: 0 }, opcoes: { tarefas: [], projetos: [], modelos: [] } } });
  });
}

test("BC-2: nos Traces baixa todas as páginas do filtro, sem nome nem tarefa", async ({ page, start }) => {
  const app = await start();
  const pedidos: URLSearchParams[] = [];
  await cenaDeTraces(page, pedidos);
  await page.goto(app.url("/traces?erro=1"));
  await expect(page.getByTestId("traces-contador")).toHaveText("30 de 225 traces");
  const { nome, texto, linhas } = await baixa(page, page.getByRole("button", { name: /^Baixar CSV/ }));
  expect(nome).toMatch(/^traces-\d{4}-\d{2}-\d{2}\.csv$/);
  expect(linhas).toHaveLength(226);
  expect(linhas[1]!.startsWith("100;WORKER;especialista-telas;loja;")).toBe(true);
  expect(texto).not.toMatch(/SECRET/);
  const doCsv = pedidos.filter((q) => q.get("limit") === "200");
  expect(doCsv.map((q) => [q.get("offset"), q.get("erro")])).toEqual([["0", "1"], ["200", "1"]]);
  await cabe(page);
});

test("BC-3: se uma página falha, avisa e não baixa arquivo pela metade", async ({ page, start }) => {
  const app = await start();
  await cenaDeTraces(page, [], true);
  let baixou = false;
  page.on("download", () => (baixou = true));
  await page.goto(app.url("/traces"));
  await botao(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "Não foi possível gerar o CSV. Tente de novo." })).toBeVisible();
  await expect(botao(page)).toBeEnabled();
  expect(baixou).toBe(false);
});

test("BC-4: nos Traces o botão mora na linha da busca; a linha do ao vivo volta a ter só o ao vivo", async ({ page, start }) => {
  const app = await start();
  await cenaDeTraces(page, []);
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/traces"));
  await expect(page.getByTestId("traces-contador")).toHaveText("30 de 900 traces");
  await expect(page.locator(".traces-filtros .traces-busca-linha").getByTestId("baixar-csv")).toBeVisible();
  await expect(page.locator(".ao-cab").getByTestId("baixar-csv")).toHaveCount(0);
  await expect(page.locator(".baixar-linha")).toHaveCount(0);
  // a pílula "ao vivo" sobe para a faixa e a linha pode ficar vazia (sem caixa): mede pelo elemento
  expect(await page.locator(".ao-cab").evaluate((e) => e.getBoundingClientRect().height)).toBeLessThanOrEqual(32);
});

test("BC-5: o botão fica junto do contador, na linha da busca, e a tabela não desce por causa dele", async ({ page, start }) => {
  const app = await start();
  await cenaDeTraces(page, []);
  const primeira = () => page.getByTestId("trace-linha").first().boundingBox();
  for (const [width, height] of [[1248, 790], [984, 662]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(app.url("/traces"));
    await expect(page.getByTestId("traces-contador")).toHaveText("30 de 900 traces");
    const busca = (await page.getByRole("searchbox").boundingBox())!;
    const conta = (await page.getByTestId("traces-contador").boundingBox())!;
    const csv = (await botao(page).boundingBox())!;
    const meio = (c: { y: number; height: number }) => c.y + c.height / 2;
    expect(Math.abs(meio(conta) - meio(busca)), `${width}: contador na linha da busca`).toBeLessThanOrEqual(3);
    expect(Math.abs(meio(csv) - meio(busca)), `${width}: botão na linha da busca`).toBeLessThanOrEqual(3);
    expect(csv.x, `${width}: botão depois da busca`).toBeGreaterThanOrEqual(busca.x + busca.width);
    expect(conta.x - (csv.x + csv.width), `${width}: botão junto do contador`).toBeGreaterThanOrEqual(0);
    expect(conta.x - (csv.x + csv.width), `${width}: botão junto do contador`).toBeLessThanOrEqual(24);
    expect(Math.round(conta.x + conta.width), `${width}: contador encostado à direita`).toBe(width - 24);
    const com = (await primeira())!.y;
    await botao(page).evaluate((b) => ((b.closest(".baixar-cab") as HTMLElement).style.display = "none"));
    expect(com, `${width}: a primeira linha não desce`).toBeLessThanOrEqual((await primeira())!.y + 0.5);
  }
});
