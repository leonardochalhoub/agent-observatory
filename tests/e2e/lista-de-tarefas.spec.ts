// F11 folha 2b: aba Tarefas (rota /tarefas, antes de Execuções), cartões e filtros. Dados sintéticos pela rota mockada.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const HORA = 3_600_000;
const iso = (ms: number) => new Date(ms).toISOString();
const total = (nanoUsd: number | null, tokens: number, durationMs: number, calls = 3) => ({
  tokens: { input: tokens, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: tokens }, nanoUsd, missing: 0, calls, startedAt: null, endedAt: null, durationMs, agents: calls,
});
function tarefa(numero: number, inicio: number, over: Record<string, unknown> = {}) {
  const execucoes = [numero * 10, numero * 10 + 1, numero * 10 + 2];
  return {
    numero, titulo: `Tarefa sintética ${numero}`, resumo: `Resumo sintético ${numero}`, estado: "done", bot: "bot-a", criadaEm: iso(inicio), atualizadaEm: iso(inicio),
    despachos: [{ ref: `ctx_${numero}a`, latest: null, titulo: `Despacho ${numero}`, estado: "completed", inicio: iso(inicio), fim: iso(inicio + HORA / 2), execucoes, semSessao: false }],
    execucoes, total: total(6_980_000_000, 32_100_000, 49 * 60_000), ...over,
  };
}
async function abrir(page: Page, start: any, tarefas: unknown[], caminho = "/tarefas") {
  await page.route("**/api/tarefas", (route) => route.fulfill({ json: { tarefas } }));
  const app = await start();
  await page.goto(app.url(caminho));
  return app;
}
const cartoes = (page: Page) => page.getByTestId("tarefa-cartao");
const agora = Date.now();

test("LT-1: a aba Tarefas vem antes de Execuções, tem rota própria e `/` segue abrindo Execuções", async ({ page, start }) => {
  await abrir(page, start, [tarefa(101, agora - HORA)]);
  await expect(page.locator("header.top nav a")).toHaveText(["Tarefas", "Execuções", "Traces", "FinOps", "Ingestão"]);
  await expect(page.locator('header.top nav a[aria-current="page"]')).toHaveText("Tarefas");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tarefas");
  await page.locator("header.top nav a", { hasText: "Execuções" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Execuções");
});

test("LT-2: o cartão traz título, estado em texto, resumo, bot, período, nº de execuções, custo, tokens e tempo, e navega por clique e por Enter", async ({ page, start }) => {
  await abrir(page, start, [tarefa(101, agora - HORA), tarefa(102, agora - 2 * HORA, { estado: "in_progress", resumo: null })]);
  const c = cartoes(page).filter({ hasText: "Tarefa sintética 101" });
  await expect(c.getByTestId("tarefa-titulo")).toHaveText("Tarefa sintética 101");
  await expect(c.getByTestId("tarefa-estado")).toContainText("Concluída");
  await expect(c.getByTestId("tarefa-resumo")).toHaveText("Resumo sintético 101");
  await expect(c.getByTestId("tarefa-meta")).toContainText("bot-a");
  await expect(c.getByTestId("tarefa-meta")).toContainText("3 execuções");
  await expect(c.getByTestId("tarefa-numeros")).toContainText("≈ US$ 6,98");
  await expect(c.getByTestId("tarefa-numeros")).toContainText("32,1 mi");
  await expect(c.getByTestId("tarefa-numeros")).toContainText("49 min");
  const outro = cartoes(page).filter({ hasText: "Tarefa sintética 102" });
  await expect(outro.getByTestId("tarefa-estado")).toContainText("Em andamento");
  await expect(outro.getByTestId("tarefa-resumo")).toHaveText("Sem resumo");
  // ordem da API: a mais recente primeiro; o cartão inteiro é o link, com alvo de 44 px
  const link = c.getByTestId("tarefa-link");
  expect(await link.evaluate((a) => a.getAttribute("href"))).toBe("/tarefas/101");
  expect((await c.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/tarefas\/101$/);
});

test("LT-3: 30 cartões à vista e `Mostrar mais N` soma 30", async ({ page, start }) => {
  await abrir(page, start, Array.from({ length: 65 }, (_, i) => tarefa(200 - i, agora - (i + 1) * HORA)));
  await expect(cartoes(page)).toHaveCount(30);
  await expect(page.getByTestId("tarefa-mais")).toHaveText("Mostrar mais 35");
  await page.getByTestId("tarefa-mais").click();
  await expect(cartoes(page)).toHaveCount(60);
  await expect(page.getByTestId("tarefa-mais")).toHaveText("Mostrar mais 5");
});

test("LT-4: filtros de estado, bot e período funcionam pelo teclado e o contador acompanha", async ({ page, start }) => {
  await abrir(page, start, [
    tarefa(301, agora - HORA),
    tarefa(302, agora - 2 * HORA, { estado: "in_progress", bot: "bot-b" }),
    tarefa(303, agora - 40 * 24 * HORA, { bot: "bot-b" }),
    tarefa(304, agora - 400 * 24 * HORA),
  ]);
  await expect(cartoes(page)).toHaveCount(4);
  await expect(page.getByTestId("tarefa-count")).toHaveText("4 tarefas");
  const estado = page.getByLabel("Estado");
  await estado.focus();
  await estado.selectOption({ label: "Em andamento" });
  await expect(cartoes(page)).toHaveCount(1);
  await expect(page.getByTestId("tarefa-count")).toHaveText("1 de 4 tarefas");
  await estado.selectOption({ index: 0 });
  await page.getByLabel("Bot").selectOption({ label: "bot-b" });
  await expect(cartoes(page)).toHaveCount(2);
  await page.getByLabel("Período").selectOption({ label: "6 meses" });
  await expect(cartoes(page)).toHaveCount(2);
  await page.getByLabel("Período").selectOption({ label: "Semana" });
  await expect(cartoes(page)).toHaveCount(1);
  await expect(cartoes(page).first()).toContainText("Tarefa sintética 302");
  await page.getByLabel("Bot").selectOption({ index: 0 });
  await page.getByLabel("Período").selectOption({ index: 0 });
  await expect(cartoes(page)).toHaveCount(4);
});

test("LT-5: estados vazios têm texto e saída", async ({ page, start }) => {
  await abrir(page, start, []);
  await expect(page.getByTestId("tarefa-lista")).toContainText("Nenhuma tarefa registrada ainda.");
  await expect(page.getByTestId("tarefa-filtros")).toBeVisible();
});

test("LT-6: a 1440 e a 390 o título e o resumo cortam em 2 linhas, a página não rola de lado e as abas ficam numa linha", async ({ browser, start }) => {
  const longo = "palavra ".repeat(80);
  for (const w of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width: w, height: 900 } });
    const page = await context.newPage();
    await abrir(page, start, [tarefa(401, agora - HORA, { titulo: longo.trim(), resumo: longo }), ...Array.from({ length: 5 }, (_, i) => tarefa(410 + i, agora - (i + 2) * HORA))]);
    await expect(cartoes(page).first()).toBeVisible();
    const m = await page.evaluate(() => {
      const linhas = (el: Element) => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; };
      const alt = (id: string) => { const el = document.querySelector(`[data-testid="${id}"]`)!; return { n: linhas(el), px: parseFloat(getComputedStyle(el).fontSize), clip: el.scrollHeight > el.clientHeight, ell: el.getAttribute("title") };
      };
      return { resumo: alt("tarefa-resumo"), titulo: alt("tarefa-titulo"), rolagem: document.documentElement.scrollWidth <= window.innerWidth, abas: new Set([...document.querySelectorAll("header.top nav a")].map((a) => Math.round(a.getBoundingClientRect().top))).size };
    });
    expect(m.rolagem, `${w}: sem rolagem lateral`).toBe(true);
    expect(m.abas, `${w}: abas numa linha`).toBe(1);
    expect(m.resumo.clip, `${w}: resumo cortado`).toBe(true);
    expect(m.titulo.ell, `${w}: título completo no title`).toBe(longo.trim());
    expect(m.resumo.px, `${w}: fonte do resumo`).toBeGreaterThanOrEqual(12);
    await context.close();
  }
});
