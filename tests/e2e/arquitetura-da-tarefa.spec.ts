// F11 folha 3b: /tarefas/<n>: título e resumo, o pedido, o bot, um contêiner por despacho com o grafo da execução, total e lista.
// A API da tarefa é mockada (a fixture não tem itens do Orca); os supervisores são execuções reais da fixture.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const HORA = 3_600_000;
const iso = (ms: number) => new Date(ms).toISOString();
const agora = Date.now();
const metrica = (nanoUsd: number | null, calls: number, tokens: number, durationMs: number) => ({
  tokens: { input: tokens, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: tokens }, nanoUsd, missing: 0, calls, startedAt: null, endedAt: null, durationMs, agents: calls,
});
function arquitetura(parado: number, ok: number) {
  const d = (n: number, over: Record<string, unknown>) => ({
    ref: `ctx_${n}a`, latest: null, titulo: `Despacho sintético ${n}`, estado: "completed", inicio: iso(agora - (4 - n) * HORA), fim: iso(agora - (4 - n) * HORA + HORA / 2), execucoes: [], semSessao: false,
    supervisor: null, parado: false, total: metrica(null, 0, 0, 0), ultimoEvento: null, estadoAgente: null, ...over,
  });
  const despachos = [
    d(1, { estado: "stopped", parado: true, supervisor: parado, execucoes: [parado], total: metrica(3_000_000_000, 4, 1_000_000, 600_000), ultimoEvento: iso(agora - 3 * HORA), estadoAgente: { codigo: "falhou", texto: "Com erro", motivo: "o despacho foi interrompido", prova: "registro da Orca" } }),
    d(2, { supervisor: ok, execucoes: [ok], total: metrica(2_000_000_000, 3, 500_000, 300_000), estadoAgente: { codigo: "concluido", texto: "Concluído", motivo: null, prova: "registro da Orca" } }),
    d(3, { semSessao: true }),
  ];
  return {
    tarefa: { numero: 101, titulo: "Tarefa sintética cento e um", resumo: "Resumo sintético da tarefa cento e um", estado: "in_progress", bot: "bot-a", criadaEm: iso(agora - 4 * HORA), atualizadaEm: iso(agora), despachos, execucoes: [parado, ok], total: metrica(5_000_000_000, 7, 1_500_000, 900_000) },
    despachos,
  };
}
async function abrir(page: Page, start: any, status = 200) {
  const app = await start();
  const corpo = arquitetura(app.runId("sup-main"), app.runId("tree-main"));
  await page.route("**/api/tarefas/101", (route) => (status === 200 ? route.fulfill({ json: corpo }) : route.fulfill({ status, json: {} })));
  await page.goto(app.url("/tarefas/101"));
  return { app, corpo };
}
const blocos = (page: Page) => page.getByTestId("despacho");

test("AT-1: título e resumo no topo, o pedido, o bot e um contêiner por despacho em ordem de início, o parado e o sem sessão ditos em texto", async ({ page, start }) => {
  await abrir(page, start);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tarefa sintética cento e um");
  await expect(page.getByTestId("tarefa-resumo")).toHaveText("Resumo sintético da tarefa cento e um");
  await expect(page.getByTestId("tarefa-pedido")).toContainText("Pedido do dono");
  await expect(page.getByTestId("tarefa-bot")).toContainText("bot-a");
  await expect(page.getByTestId("tarefa-bot")).toContainText("3 despachos");
  await expect(page.getByTestId("tarefa-bot")).toContainText("sessão compartilhada entre tarefas");
  await expect(blocos(page)).toHaveCount(3);
  await expect(blocos(page).nth(0)).toContainText("Despacho 1");
  await expect(blocos(page).nth(1)).toContainText("Despacho 2");
  await expect(blocos(page).nth(2)).toContainText("Despacho 3");
  const parado = blocos(page).nth(0);
  // o topo diz o mesmo que a caixa do supervisor: ícone e texto do estado verdadeiro, com o motivo embaixo
  await expect(parado.getByTestId("despacho-estado")).toContainText("✕ Com erro");
  await expect(parado.getByTestId("despacho-estado")).not.toContainText("Parado");
  await expect(parado.getByTestId("despacho-motivo")).toHaveText("o despacho foi interrompido");
  await expect(parado.getByTestId("despacho-parado-ha")).toContainText("parado há");
  expect(await parado.evaluate((e) => getComputedStyle(e).borderTopStyle)).toBe("dashed");
  await expect(blocos(page).nth(1).getByTestId("despacho-estado")).toContainText("✓ Concluído");
  await expect(blocos(page).nth(2).getByTestId("despacho-estado")).toContainText("Concluído");
  expect(await blocos(page).nth(1).evaluate((e) => getComputedStyle(e).borderTopStyle)).toBe("solid");
  await expect(blocos(page).nth(2)).toContainText("sem sessão registrada");
  await expect(blocos(page).nth(2).getByTestId("node")).toHaveCount(0);
});

test("AT-2: o total da tarefa soma os despachos, parados inclusive", async ({ page, start }) => {
  await abrir(page, start);
  const t = page.getByTestId("tarefa-total");
  await expect(t).toContainText("≈ US$ 5,00");
  await expect(t).toContainText("1,5 mi");
  await expect(t).toContainText("inclui despachos parados");
  await expect(blocos(page).nth(0).getByTestId("despacho-total")).toContainText("≈ US$ 3,00");
  await expect(blocos(page).nth(1).getByTestId("despacho-total")).toContainText("≈ US$ 2,00");
});

test("AT-3: cada contêiner mostra o grafo da execução do supervisor; o nó abre o detalhe com `Abrir o trace`", async ({ page, start }) => {
  const { app } = await abrir(page, start);
  await expect(blocos(page).nth(0).getByTestId("node").first()).toBeVisible();
  await expect(blocos(page).nth(1).getByTestId("node").first()).toBeVisible();
  await blocos(page).nth(0).getByTestId("node").first().click();
  const trace = page.getByTestId("abrir-trace");
  await expect(trace).toBeVisible();
  expect(await trace.getAttribute("href")).toMatch(/^\/\?run=\d+$/);
  // o supervisor do contêiner 1 continua abrindo pelo link da execução
  await page.goto(app.url(`/?run=${app.runId("sup-main")}`));
  await expect(page.getByTestId("cab-titulo")).toBeVisible();
});

test("AT-4: `Execuções desta tarefa` leva a cada execução separada", async ({ page, start }) => {
  const { app } = await abrir(page, start);
  const lista = page.getByTestId("tarefa-execucoes");
  await expect(lista).toContainText("Execuções desta tarefa");
  const links = lista.getByRole("link");
  await expect(links).toHaveCount(2);
  expect(await links.nth(0).getAttribute("href")).toBe(`/?run=${app.runId("sup-main")}`);
  expect(await links.nth(1).getAttribute("href")).toBe(`/?run=${app.runId("tree-main")}`);
  await expect(links.nth(0)).toContainText("Despacho sintético 1");
});

test("AT-5: a 390 os contêineres empilham sem se sobrepor, sem rolagem lateral e com texto de 12 px ou mais", async ({ browser, start }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const page = await context.newPage();
  await abrir(page, start);
  await expect(blocos(page).nth(1).getByTestId("node").first()).toBeVisible();
  const m = await page.evaluate(() => {
    const caixas = [...document.querySelectorAll('[data-testid="despacho"]')].map((e) => e.getBoundingClientRect());
    const pequenos = [...document.querySelectorAll('[data-testid="despacho"] h2, [data-testid="despacho-estado"], [data-testid="despacho-total"]')].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).length;
    return { caixas: caixas.map((r) => [r.top, r.bottom]), rolagem: document.documentElement.scrollWidth <= window.innerWidth, pequenos };
  });
  expect(m.rolagem).toBe(true);
  expect(m.pequenos).toBe(0);
  for (let i = 1; i < m.caixas.length; i++) expect(m.caixas[i]![0], `contêiner ${i + 1} abaixo do anterior`).toBeGreaterThanOrEqual(m.caixas[i - 1]![1]);
  await context.close();
});

test("AT-6: tarefa desconhecida diz que não foi encontrada e leva de volta às tarefas", async ({ page, start }) => {
  await abrir(page, start, 404);
  await expect(page.getByTestId("tarefa-nao-achada")).toContainText("Tarefa não encontrada");
  await expect(page.getByRole("link", { name: "Voltar às tarefas" })).toHaveAttribute("href", "/tarefas");
});
