// F6f kpis-finops: KPIs sem rótulo repetido, cada cartão com a própria altura e o tempo de parede dentro de um cartão.
import type { Browser, Page } from "@playwright/test";
import { type App, expect, openFinops, test } from "./app";

async function abre(browser: Browser, start: () => Promise<App>, largura: number) {
  const app = await start();
  const context = await browser.newContext({ viewport: { width: largura, height: 900 } });
  const page = await context.newPage();
  await openFinops(page, app);
  await expect(page.getByTestId("finops-kpis")).toBeVisible();
  return { page, context };
}

/** Texto visível (sem `sr-only`) dos rótulos de um cartão: o título e cada `dt`. */
const rotulos = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="finops-kpis"] > [data-testid^="kpi-"]')].map((c) => ({
      id: c.getAttribute("data-testid")!,
      textos: [...c.querySelectorAll("h3, dt")]
        .filter((e) => !e.classList.contains("sr-only"))
        .map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim().toLowerCase()),
    })),
  );

test("KL-1: em nenhum cartão de KPI o mesmo texto de rótulo aparece duas vezes", async ({ browser, start }) => {
  const { page, context } = await abre(browser, start, 1440);
  const cartoes = await rotulos(page);
  const repetidos = cartoes.flatMap((c) => c.textos.filter((t, i) => c.textos.indexOf(t) !== i).map((t) => `${c.id}: "${t}" repetido`));
  expect(repetidos).toEqual([]);
  await context.close();
});

test("KL-2: a 1440 o cartão de KPI que define a altura da fileira não tem mais de 16 px de vazio abaixo do conteúdo (os outros igualam a altura dele, F7b)", async ({ browser, start }) => {
  const { page, context } = await abre(browser, start, 1440);
  const vazios = await page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="finops-kpis"] > [data-testid^="kpi-"]')].map((c) => {
      const caixa = c.getBoundingClientRect();
      const fundo = Math.max(...[...c.querySelectorAll("*")].map((e) => e.getBoundingClientRect().bottom));
      return { id: c.getAttribute("data-testid")!, vazio: Math.round(caixa.bottom - fundo) };
    }),
  );
  // o respiro do próprio cartão (16 px de padding) conta; tolerância de 1 px de arredondamento
  // F7b: os cinco cartões têm a mesma altura; o mais alto (o que define a fileira) é o que não pode ter vazio de sobra
  expect(Math.min(...vazios.map((v) => v.vazio)), JSON.stringify(vazios)).toBeLessThanOrEqual(17);
  await context.close();
});

test("KL-3: todo número de KPI, inclusive o tempo de parede, está dentro de um cartão", async ({ browser, start }) => {
  const { page, context } = await abre(browser, start, 1440);
  const soltos = await page.evaluate(() =>
    ["finops-total", "total", "calls", "agents", "duracao"].flatMap((f) => {
      const el = f === "finops-total" ? document.querySelector('[data-testid="finops-total"]') : document.querySelector(`:is([data-testid="finops-kpis"], [data-testid="finops-mais-numeros"]) [data-field="${f}"]`);
      const numero = el?.closest(".kpi");
      return !el ? [`${f}: não existe`] : !el.closest(".card") ? [`${f}: sem cartão`] : numero?.getAttribute("data-testid")?.startsWith("kpi-") ? [] : [`${f}: número sem testid kpi-`];
    }),
  );
  expect(soltos).toEqual([]);
  await expect(page.getByTestId("kpi-parede").getByRole("heading", { name: "Tempo somado" })).toBeVisible();
  await context.close();
});

for (const largura of [1440, 390]) {
  test(`KL-4 (guarda): a ${largura} px os valores seguem os da API e nada rola na horizontal`, async ({ browser, start }) => {
    const app = await start();
    const context = await browser.newContext({ viewport: { width: largura, height: 900 } });
    const page = await context.newPage();
    await openFinops(page, app);
    const api = await app.json("/api/finops?period=semana");
    await expect(page.locator('[data-testid="kpi-chamadas"] [data-field="calls"]')).toContainText(String(api.total.calls).replace(/\B(?=(\d{3})+(?!\d))/g, "."));
    await expect(page.locator('[data-field="duracao"] [data-metric]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await context.close();
  });
}
