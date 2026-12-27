// F11 folha 2b, desenho da F26: aba Tarefas, cartões de 64 px, ordem por situação e filtros. Dados sintéticos pela rota mockada.
import AxeBuilder from "@axe-core/playwright";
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
    marcos: { pedida: iso(inicio), comecou: null, esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: iso(inicio), cancelada: null },
    despachos: [{ ref: `ctx_${numero}a`, latest: null, titulo: `Despacho ${numero}`, estado: "completed", inicio: iso(inicio), fim: iso(inicio + HORA / 2), execucoes, semSessao: false }],
    execucoes, total: total(6_980_000_000, 32_100_000, 49 * 60_000), ...over,
  };
}
async function abrir(page: Page, start: any, tarefas: unknown[], caminho = "/tarefas") {
  await page.clock.setFixedTime(new Date(agora));
  await page.route("**/api/tarefas", (route) => route.fulfill({ json: { tarefas } }));
  const app = await start();
  await page.goto(app.url(caminho));
  return app;
}
const cartoes = (page: Page) => page.getByTestId("tarefa-cartao");
// 15h de terça-feira em São Paulo, no teste e na página: a hora de quem roda não muda o cartão
const agora = Date.parse("2026-12-22T18:00:00.000Z");

test("LT-1: a aba Tarefas vem depois de Factories e antes de Execuções, tem rota própria, e Execuções abre em /execucoes", async ({ page, start }) => {
  await abrir(page, start, [tarefa(101, agora - HORA)]);
  await expect(page.locator("header.top nav a")).toHaveText(["Dashboard", "Factories", "Agile", "Tarefas", "Execuções", "Traces", "FinOps", "Tokenomics"]);
  await expect(page.locator('header.top nav a[aria-current="page"]')).toHaveText("Tarefas");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tarefas");
  await page.locator("header.top nav a", { hasText: "Execuções" }).click();
  await expect(page).toHaveURL(/\/execucoes$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Execuções");
});

test("LT-2: o cartão traz título, estado em texto, bot, período, tempo, execuções, traces e custo; o cartão inteiro abre a tarefa, e `1 execução` e `3 traces` abrem as listas dela", async ({ page, start }) => {
  const app = await abrir(page, start, [tarefa(101, agora - HORA), tarefa(102, agora - 2 * HORA, { estado: "in_progress", resumo: null })]);
  const c = cartoes(page).filter({ hasText: "Tarefa sintética 101" });
  await expect(c.getByTestId("tarefa-titulo")).toHaveText("Tarefa sintética 101");
  await expect(c.getByTestId("tarefa-estado")).toHaveText(/✓\s*Concluída/);
  await expect(c.getByTestId("tarefa-meta")).toHaveText(/^bot-a · 49 min 00 s$/);
  await expect(c.getByTestId("tarefa-numeros")).toContainText("≈ US$ 6,98");
  await expect(cartoes(page).filter({ hasText: "Tarefa sintética 102" }).getByTestId("tarefa-estado")).toHaveText(/●\s*Em andamento/);
  await expect(page.locator("main")).not.toContainText("Sem resumo");
  await expect(page.locator("main")).not.toContainText("Resumo sintético");
  const execucoes = c.getByRole("link", { name: "1 execução" });
  expect(await execucoes.getAttribute("href")).toBe("/execucoes?tarefa=101");
  expect(await c.getByRole("link", { name: "3 traces" }).getAttribute("href")).toBe("/traces?tarefa=101");
  // clicar no canto vazio do cartão é clicar no título
  const caixa = (await c.boundingBox())!;
  await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height - 4);
  await expect(page).toHaveURL(/\/tarefas\/101$/);
  await page.goto(app.url("/tarefas"));
  await c.getByTestId("tarefa-link").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/tarefas\/101$/);
  await page.goto(app.url("/tarefas"));
  await execucoes.click();
  await expect(page).toHaveURL(/\/execucoes\?tarefa=101$/);
});

test("LT-3: 10 cartões à vista, e `10 · 25 · 50 · Tudo (N)` mostra quantos eu quiser; lista curta não tem os botões", async ({ page, start }) => {
  const todas = Array.from({ length: 65 }, (_, i) => tarefa(200 - i, agora - (i + 1) * HORA));
  // 6 meses: as 65 tarefas vão até 65 h atrás, e a Semana padrão cortaria as mais antigas
  const app = await abrir(page, start, todas, "/tarefas?periodo=6meses");
  await expect(cartoes(page)).toHaveCount(10);
  const quantas = page.getByTestId("tarefa-quantas");
  await expect(quantas.getByRole("button")).toHaveText(["10", "25", "50", "Tudo (65)"]);
  await expect(quantas.getByRole("button", { name: "10" })).toHaveAttribute("aria-pressed", "true");
  await quantas.getByRole("button", { name: "25" }).click();
  await expect(cartoes(page)).toHaveCount(25);
  await quantas.getByRole("button", { name: "Tudo (65)" }).click();
  await expect(cartoes(page)).toHaveCount(65);
  await expect(quantas.getByRole("button", { name: "Tudo (65)" })).toHaveAttribute("aria-pressed", "true");
  await quantas.getByRole("button", { name: "10", exact: true }).click();
  await expect(cartoes(page)).toHaveCount(10);
  todas.splice(10);
  await page.goto(app.url("/tarefas"));
  await expect(cartoes(page)).toHaveCount(10);
  await expect(quantas).toHaveCount(0);
});

test("LT-4: filtros de estado, bot e período funcionam pelo teclado e o contador acompanha", async ({ page, start }) => {
  await abrir(page, start, [
    tarefa(301, agora - HORA),
    tarefa(302, agora - 2 * HORA, { estado: "in_progress", bot: "bot-b" }),
    tarefa(303, agora - 40 * 24 * HORA, { bot: "bot-b" }),
    tarefa(304, agora - 400 * 24 * HORA),
  ]);
  // Semana por padrão: 303 e 304 são de antes dela, então só 301 e 302 aparecem
  await expect(cartoes(page)).toHaveCount(2);
  await expect(page.getByTestId("tarefa-count")).toHaveText("2 de 4 tarefas");
  const estado = page.getByLabel("Estado");
  await estado.focus();
  await estado.selectOption({ label: "Em andamento" });
  await expect(cartoes(page)).toHaveCount(1);
  await expect(page.getByTestId("tarefa-count")).toHaveText("1 de 4 tarefas");
  await estado.selectOption({ index: 0 });
  await page.getByLabel("Bot", { exact: true }).selectOption({ label: "bot-b" });
  await expect(cartoes(page)).toHaveCount(1);
  // o período agora é o grupo da faixa (Semana por padrão); o select antigo saiu
  await page.getByTestId("faixa").getByRole("group", { name: "Período", exact: true }).getByRole("button", { name: "6 meses", exact: true }).click();
  await expect(cartoes(page)).toHaveCount(2);
  await page.getByTestId("faixa").getByRole("group", { name: "Período", exact: true }).getByRole("button", { name: "Semana", exact: true }).click();
  await expect(cartoes(page)).toHaveCount(1);
  await expect(cartoes(page).first()).toContainText("Tarefa sintética 302");
  await page.getByLabel("Bot", { exact: true }).selectOption({ index: 0 });
  await expect(cartoes(page)).toHaveCount(2);
});

test("LT-5: estados vazios têm texto e saída", async ({ page, start }) => {
  await abrir(page, start, []);
  await expect(page.getByTestId("tarefa-lista")).toContainText("Nenhuma tarefa registrada ainda.");
  await expect(page.getByTestId("tarefa-filtros")).toBeVisible();
});

test("LT-6: a 1248 e a 390 o título longo aparece inteiro, o cartão comum preserva a altura com as datas, a página não rola de lado e as abas ficam numa linha a 1248 e em duas a 390", async ({ browser, start }) => {
  const longo = "palavra ".repeat(30).trim();
  for (const w of [1248, 390]) {
    const context = await browser.newContext({ viewport: { width: w, height: 790 } });
    const page = await context.newPage();
    await abrir(page, start, [tarefa(401, agora - HORA, { titulo: longo }), ...Array.from({ length: 5 }, (_, i) => tarefa(410 + i, agora - (i + 2) * HORA))]);
    await expect(cartoes(page)).toHaveCount(6);
    await expect(cartoes(page).filter({ hasText: longo }).getByTestId("tarefa-titulo")).toHaveText(longo);
    const m = await page.evaluate(() => ({
      cortado: [...document.querySelectorAll<HTMLElement>('[data-testid="tarefa-link"]')].some((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1),
      alturas: [...document.querySelectorAll('[data-testid="tarefa-cartao"]')].slice(1).map((e) => Math.round(e.getBoundingClientRect().height)),
      filtros: Math.round(document.querySelector('[data-testid="tarefa-filtros"]')!.getBoundingClientRect().height),
      rolagem: document.documentElement.scrollWidth <= window.innerWidth,
      abas: new Set([...document.querySelectorAll("header.top nav a")].map((a) => Math.round(a.getBoundingClientRect().top))).size,
    }));
    expect(m.cortado, `${w}: título inteiro`).toBe(false);
    expect(Math.min(...m.alturas), `${w}: menor cartão`).toBeGreaterThanOrEqual(64);
    // A 390 px, as datas aprovadas acrescentam 18 + 16 px e 2 px de vão ao cartão.
    const tetoMovel = 128 + 18 + 16 + 2;
    expect(Math.max(...m.alturas), `${w}: maior cartão`).toBeLessThanOrEqual(w === 390 ? tetoMovel : 104);
    expect(m.filtros, `${w}: altura dos filtros`).toBeLessThanOrEqual(w === 390 ? 140 : 56);
    expect(m.rolagem, `${w}: sem rolagem lateral`).toBe(true);
    expect(m.abas, `${w}: linhas das abas`).toBe(w === 390 ? 2 : 1);
    await context.close();
  }
});

test("LT-7: o que pede atenção vem primeiro, `Mais recentes` muda a ordem, e quem ainda não rodou diz isso em vez de zeros", async ({ page, start }) => {
  const parada = { execucoes: [], despachos: [], total: total(null, 0, 0, 0) };
  await abrir(page, start, [
    tarefa(501, agora - 1 * HORA, { estado: "canceled" }),
    tarefa(502, agora - 2 * HORA),
    tarefa(503, agora - 3 * HORA, { estado: "planned", ...parada }),
    tarefa(504, agora - 4 * HORA, { estado: "waiting" }),
    tarefa(505, agora - 5 * HORA, { estado: "in_progress", ...parada }),
    tarefa(506, agora - 6 * HORA, { estado: "needs_you" }),
  ]);
  const titulos = page.getByTestId("tarefa-titulo");
  await expect(titulos).toHaveText([506, 505, 504, 503, 502, 501].map((n) => `Tarefa sintética ${n}`));
  await expect(cartoes(page).nth(3)).toContainText("Na fila");
  await expect(cartoes(page).nth(1)).toContainText("Esperando a primeira execução");
  const texto = await page.getByTestId("tarefa-lista").innerText();
  expect(["0 execuções", "US$ 0,00", "sem dado", "0 min", "needs_you", "in_progress"].filter((p) => texto.includes(p))).toEqual([]);
  await page.getByLabel("Ordem").selectOption({ label: "Mais recentes" });
  await expect(titulos).toHaveText([501, 502, 503, 504, 505, 506].map((n) => `Tarefa sintética ${n}`));
});

for (const tema of ["dark", "light"] as const)
  test(`LT-8: contraste do texto da lista no tema ${tema}`, async ({ browser, start }) => {
    const context = await browser.newContext({ viewport: { width: 1248, height: 790 }, colorScheme: tema });
    const page = await context.newPage();
    await abrir(page, start, ["needs_you", "in_progress", "waiting", "planned", "done", "canceled", "outro"].map((estado, i) => tarefa(601 + i, agora - i * HORA, { estado })));
    await expect(cartoes(page)).toHaveCount(7);
    const { violations, passes } = await new AxeBuilder({ page }).include("main").withRules(["color-contrast"]).analyze();
    expect(passes.length, "axe avaliou texto").toBeGreaterThan(0);
    expect(violations.flatMap((v) => v.nodes.map((x) => x.html.slice(0, 120)))).toEqual([]);
    await context.close();
  });
