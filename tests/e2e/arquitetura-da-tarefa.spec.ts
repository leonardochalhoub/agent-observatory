// F11 folha 3b, desenho da F26: /tarefas/<n>: título com o estado, a faixa de números e um grupo aberto por despacho com o grafo da execução.
// A API da tarefa é mockada (a fixture não tem itens do Orca); os supervisores são execuções reais da fixture.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { verTodos } from "./imagem";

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

test("AT-1: título e estado no topo; abre um supervisor por vez e, em Ver todos, há um grupo por despacho, do mais recente para o mais antigo, com número, nome e estado; o parado e o sem conversa ditos em texto", async ({ page, start }) => {
  await abrir(page, start);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tarefa sintética cento e um");
  await expect(page.getByTestId("tarefa-estado")).toHaveText(/Em andamento/);
  await expect(page.getByTestId("tarefa-faixa")).toContainText("bot-a");
  // ninguém trabalhando: abre no mais novo
  await expect(blocos(page)).toHaveCount(1);
  await expect(page.getByTestId("seletor-supervisor")).toContainText("3 de 3");
  await verTodos(page);
  await expect(blocos(page)).toHaveCount(3);
  const [sem, ok, parado] = [blocos(page).nth(0), blocos(page).nth(1), blocos(page).nth(2)];
  await expect(sem).toContainText("3 de 3");
  await expect(sem).toContainText("Despacho sintético 3");
  await expect(ok).toContainText("2 de 3");
  await expect(parado).toContainText("1 de 3");
  // o cabeçalho diz o mesmo que a caixa do supervisor: ícone e texto do estado verdadeiro, com o motivo embaixo
  await expect(parado.getByTestId("despacho-estado")).toHaveText(/✕\s*Com erro/);
  await expect(parado.getByTestId("despacho-estado")).not.toContainText("Parado");
  await expect(parado.getByTestId("despacho-motivo")).toHaveText("o despacho foi interrompido");
  await expect(parado.getByTestId("despacho-parado-ha")).toContainText("parado há");
  expect(await parado.evaluate((e) => getComputedStyle(e).borderTopStyle)).toBe("dashed");
  await expect(ok.getByTestId("despacho-estado")).toHaveText(/✓\s*Concluído/);
  await expect(sem.getByTestId("despacho-estado")).toHaveText(/Concluído/);
  expect(await ok.evaluate((e) => getComputedStyle(e).borderTopStyle)).toBe("solid");
  // o papel sai em maiúsculas desde arquitetura-idioma (f9b83265, a tradução pede "SUPERVISOR")
  await expect(sem).toContainText("Sem registro da conversa deste SUPERVISOR");
  await expect(sem.getByTestId("node")).toHaveCount(0);
});

test("AT-2: a faixa soma os despachos, parados inclusive; cada grupo tem o seu custo, e o que não tem valor não aparece", async ({ page, start }) => {
  await abrir(page, start);
  const faixa = page.getByTestId("tarefa-faixa");
  await expect(faixa).toContainText("≈ US$ 5,00");
  await expect(faixa).toContainText("1,5 mi tokens");
  await expect(faixa).toContainText("15 min");
  await expect(faixa.getByTitle(/inclusive os despachos parados/).first()).toBeVisible();
  await verTodos(page);
  await expect(blocos(page).nth(2).getByTestId("despacho-total")).toHaveText("≈ US$ 3,00");
  await expect(blocos(page).nth(1).getByTestId("despacho-total")).toHaveText("≈ US$ 2,00");
  await expect(blocos(page).nth(0).getByTestId("despacho-total")).toHaveCount(0);
});

test("AT-3: cada grupo mostra o grafo da execução do supervisor, sem a tabela de passos; o nó abre o detalhe com `Abrir o trace`", async ({ page, start }) => {
  const { app } = await abrir(page, start);
  await verTodos(page);
  await expect(blocos(page).nth(2).getByTestId("node").first()).toBeVisible();
  await expect(blocos(page).nth(1).getByTestId("node").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Passos" })).toHaveCount(0);
  await blocos(page).nth(2).getByTestId("node").first().click();
  const trace = page.getByTestId("abrir-trace");
  await expect(trace).toBeVisible();
  expect(await trace.getAttribute("href")).toMatch(/^\/traces\/\d+$/);
  // o supervisor do despacho 1 continua abrindo pelo link da execução
  await page.goto(app.url(`/?run=${app.runId("sup-main")}`));
  await expect(page.getByTestId("cab-titulo")).toBeVisible();
});

test("AT-4: cada grupo leva à execução do seu supervisor; a faixa de números não repete a aba Execuções nem a volta", async ({ page, start }) => {
  const { app } = await abrir(page, start);
  await expect(page.getByTestId("tarefa-faixa")).toBeVisible();
  await expect(page.getByTestId("tarefa-faixa").getByRole("link", { name: /Execuç|^← / })).toHaveCount(0);
  await expect(page.locator("main").getByRole("link", { name: /^← / })).toHaveCount(0);
  const links = page.getByTestId("despacho-execucao");
  await expect(links, "com um por vez não há Execução").toHaveCount(0);
  await verTodos(page);
  await expect(links).toHaveCount(2);
  expect(await links.nth(0).getAttribute("href")).toBe(`/?run=${app.runId("tree-main")}`);
  expect(await links.nth(1).getAttribute("href")).toBe(`/?run=${app.runId("sup-main")}`);
});

test("AT-5: a 390 os grupos empilham sem se sobrepor, sem rolagem lateral e com texto de 12 px ou mais", async ({ browser, start }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const page = await context.newPage();
  await abrir(page, start);
  await expect(blocos(page).nth(1).getByTestId("node").first()).toBeVisible();
  const m = await page.evaluate(() => {
    const caixas = [...document.querySelectorAll('[data-testid="despacho"]')].map((e) => e.getBoundingClientRect());
    const pequenos = [...document.querySelectorAll('[data-testid="despacho"] h2, [data-testid="despacho-estado"], [data-testid="despacho-total"], [data-testid="despacho"] .ordem')].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).length;
    return { caixas: caixas.map((r) => [r.top, r.bottom]), rolagem: document.documentElement.scrollWidth <= window.innerWidth, pequenos };
  });
  expect(m.rolagem).toBe(true);
  expect(m.pequenos).toBe(0);
  for (let i = 1; i < m.caixas.length; i++) expect(m.caixas[i]![0], `grupo ${i + 1} abaixo do anterior`).toBeGreaterThanOrEqual(m.caixas[i - 1]![1]);
  await context.close();
});

test("AT-6: tarefa desconhecida diz que não foi encontrada e leva de volta às tarefas", async ({ page, start }) => {
  await abrir(page, start, 404);
  await expect(page.getByTestId("tarefa-nao-achada")).toContainText("Tarefa não encontrada");
  await expect(page.getByRole("link", { name: "Voltar às tarefas" })).toHaveAttribute("href", "/tarefas");
});

test("AT comparação mantém a mensagem e o espaço até a rota responder", async ({ page, start }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  let liberar!: () => void;
  const espera = new Promise<void>((resolve) => { liberar = resolve; });
  await page.route("**/api/comparacao-tempo?tarefa=101", async (route) => {
    await espera;
    await route.fulfill({ json: {
      comparacao: {
        casos: 8,
        mediana: { trabalhoMs: 300_000, esperaMs: 600_000 },
        p90: null,
        p99: null,
        href: "/desempenho?periodo=6meses",
      },
    } });
  });

  const painel = page.getByTestId("comparacao-grupo");
  const despacho = blocos(page).first();
  let topoPendente: number;
  try {
    const { app } = await abrir(page, start);
    expect(await app.json("/api/comparacao-tempo?tarefa=101")).toEqual({ comparacao: null });
    await expect(despacho).toBeVisible();
    await expect(painel).toHaveAttribute("aria-busy", "true");
    await expect(painel).toHaveText("Calculando a comparação");
    topoPendente = await despacho.evaluate((e) => e.getBoundingClientRect().top);
  } finally {
    liberar();
  }
  await expect(painel).toHaveAttribute("aria-busy", "false");
  await expect(painel).toContainText("8 casos");
  const topoResolvido = await despacho.evaluate((e) => e.getBoundingClientRect().top);
  expect(Math.abs(topoResolvido - topoPendente)).toBeLessThan(1);
});
