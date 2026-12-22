// F15b folha 4 (trace-cascata): a cascata dos spans da sessão, em grupos que começam abertos, com régua, seleção, filtros e paginação. Dados sintéticos pela rota mockada.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const T0 = Date.UTC(2026, 11, 13, 12, 0, 0);
const TOTAL = 100_000;
const trace = {
  id: 9500, name: "Worker sintético", papel: "worker", especialista: null, project: "repo-a", tarefa: "Folha A", semProva: null, model: "claude-sonnet-5-5", effort: "low",
  temperature: "1,0 · padrão fixo da API", startedAt: new Date(T0).toISOString(), endedAt: new Date(T0 + TOTAL).toISOString(), durationMs: TOTAL, tokens: 10, nanoUsd: 1, spans: 7, tools: 2, errors: 1, status: "done",
  tokensBy: { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0 }, turnos: 1, chamadas: 2, contextoMax: null,
};
const sp = (id: string, depth: number, kind: string, name: string, at: number, dur: number, extra: object = {}) => ({ id, depth, kind, name, startMs: T0 + at, durationMs: dur, status: "ok", ...extra });
const SPANS = [
  sp("a9500", 0, "agente", "Worker sintético", 0, TOTAL, { run: 9500 }),
  sp("m1", 1, "modelo", "claude-sonnet-5-5", 1_000, 20_000, { tokens: 1000, nanoUsd: 5_000_000_000 }),
  sp("f1", 1, "ferramenta", "Bash", 25_000, 10_000, { tool: "Bash" }),
  sp("f2", 1, "ferramenta", "Read", 40_000, 5_000, { tool: "Read", status: "erro", error: true }),
  sp("m2", 1, "modelo", "claude-sonnet-5-5", 50_000, 30_000, { tokens: 2000, nanoUsd: 7_000_000_000 }),
  sp("e1", 1, "contexto", "system", 0, 0),
  sp("a9501", 1, "agente", "Filho sintético", 85_000, 10_000, { run: 9501 }),
  sp("m9", 2, "modelo", "claude-haiku-5-5", 86_000, 3_000, { tokens: 5 }), // do filho: não entra nesta cascata
];
async function cena(page: Page, spans: unknown[] = SPANS) {
  await page.route("**/api/traces/9500", (route) => route.fulfill({ json: { trace, pai: null, filhos: [{ id: 9501, name: "Filho sintético", papel: "worker" }] } }));
  await page.route("**/api/runs/9500/spans", (route) => route.fulfill({ json: { spans, total: null, runs: [9500], handoff: null } }));
}
const linhas = (page: Page) => page.getByTestId("span-linha");
const cascata = (page: Page) => page.getByRole("region", { name: "Cascata de spans" });

test("TCA-1: só os spans da própria sessão; o filho aparece como linha com link, sem os spans dele", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces/9500"));
  await expect(linhas(page)).toHaveCount(6); // 2 modelo, 2 ferramenta, 1 contexto, 1 filho; a raiz e os spans do filho ficam fora
  await expect(cascata(page).getByTestId("span-contador")).toHaveText("6 de 6 spans");
  await expect(cascata(page).getByRole("link", { name: /Abrir o trace/ })).toHaveAttribute("href", "/traces/9501");
  await expect(cascata(page)).not.toContainText("claude-haiku-5-5");
});

test("TCA-2: grupos por tipo começam abertos, com resumo, e recolhem por clique", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces/9500"));
  const grupos = cascata(page).getByTestId("span-grupo");
  await expect(grupos).toHaveText([/^Modelo/, /^Ferramenta/, /^Contexto/, /^Filhos/]);
  for (let i = 0; i < 4; i++) await expect(grupos.nth(i)).toHaveAttribute("aria-expanded", "true");
  await expect(grupos.nth(0)).toContainText("2 spans · 50 s · ≈ US$");
  await grupos.nth(0).click();
  await expect(grupos.nth(0)).toHaveAttribute("aria-expanded", "false");
  await expect(linhas(page)).toHaveCount(4);
});

test("TCA-3: régua de 0 até a duração e barras proporcionais (±1 px, mínimo 2 px); erro com ✕ e texto", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(app.url("/traces/9500"));
  await expect(cascata(page).getByTestId("span-regua")).toContainText("0 s");
  await expect(cascata(page).getByTestId("span-regua")).toContainText("1 min 40 s");
  const trilho = await cascata(page).getByTestId("span-trilho").first().boundingBox();
  const barra = await linhas(page).filter({ hasText: "Bash" }).getByTestId("span-barra").boundingBox();
  expect(Math.abs(barra!.x - trilho!.x - trilho!.width * 0.25)).toBeLessThanOrEqual(1);
  expect(Math.abs(barra!.width - trilho!.width * 0.1)).toBeLessThanOrEqual(1);
  const vazia = await linhas(page).filter({ hasText: "system" }).getByTestId("span-barra").boundingBox();
  expect(vazia!.width).toBeGreaterThanOrEqual(2);
  await expect(linhas(page).filter({ hasText: "Read" })).toContainText("✕ erro");
});

test("TCA-4: abre no 1º span com erro; ?span= seleciona e sobrevive ao recarregar; clique e setas movem a seleção", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces/9500"));
  await expect(linhas(page).filter({ hasText: "Read" })).toHaveAttribute("aria-selected", "true");
  await linhas(page).filter({ hasText: "Bash" }).click();
  await expect(page).toHaveURL(/\/traces\/9500\?span=f1$/);
  await page.reload();
  await expect(linhas(page).filter({ hasText: "Bash" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowDown");
  await expect(page).toHaveURL(/span=f2$/);
  await page.goto(app.url("/traces/9500?span=m2"));
  await expect(linhas(page).filter({ hasText: "claude-sonnet-5-5" }).nth(1)).toHaveAttribute("aria-selected", "true");
});

test("TCA-5: filtros por tipo, só com erro e texto atualizam a lista e o contador", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces/9500"));
  await page.getByLabel("Tipo", { exact: true }).selectOption("ferramenta");
  await expect(cascata(page).getByTestId("span-contador")).toHaveText("2 de 6 spans");
  await page.getByLabel("Só com erro").check();
  await expect(cascata(page).getByTestId("span-contador")).toHaveText("1 de 6 spans");
  await page.getByLabel("Tipo", { exact: true }).selectOption("");
  await page.getByLabel("Só com erro").uncheck();
  await page.getByLabel("Buscar", { exact: true }).fill("bash");
  await expect(cascata(page).getByTestId("span-contador")).toHaveText("1 de 6 spans");
});

test("TCA-6: trace grande: 100 linhas por grupo, 'Mostrar mais' soma 100 e a cascata aparece em menos de 1 s", async ({ page, start }) => {
  const app = await start();
  const muitos = [SPANS[0], ...Array.from({ length: 668 }, (_, i) => sp(`m${1000 + i}`, 1, "modelo", "claude-sonnet-5-5", (i * 100) % TOTAL, 50, { tokens: 1 }))];
  await cena(page, muitos);
  const t0 = Date.now();
  await page.goto(app.url("/traces/9500"));
  await expect(linhas(page).first()).toBeVisible();
  expect(Date.now() - t0).toBeLessThan(1000);
  await expect(linhas(page)).toHaveCount(100);
  await cascata(page).getByRole("button", { name: /Mostrar mais/ }).click();
  await expect(linhas(page)).toHaveCount(200);
  await expect(cascata(page).getByTestId("span-contador")).toHaveText("668 de 668 spans");
});

test("TCA-7: a 390 a cascata não rola na horizontal, a linha tem 44 px e o axe passa nos 2 temas", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const tema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    await page.goto(app.url("/traces/9500"));
    await expect(linhas(page).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect((await linhas(page).first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  }
});

test("TCA-8: sem spans a cascata diz 'Esta sessão não tem spans.'; a falha da rota mostra o alerta e 'Tentar de novo'", async ({ page, start }) => {
  const app = await start();
  await cena(page, []);
  await page.goto(app.url("/traces/9500"));
  await expect(cascata(page)).toContainText("Esta sessão não tem spans.");
  await page.unroute("**/api/runs/9500/spans");
  await page.route("**/api/runs/9500/spans", (route) => route.fulfill({ status: 500, json: { error: "falha" } }));
  await page.reload();
  await expect(cascata(page).getByRole("alert")).toContainText("Não foi possível ler os spans deste trace.");
  await expect(cascata(page).getByRole("button", { name: "Tentar de novo" })).toBeVisible();
});
