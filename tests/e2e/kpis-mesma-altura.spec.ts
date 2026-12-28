// F7b folha 1 (item 3 do Designer): os 5 cartões de KPI do FinOps têm a mesma altura, o título em 1 linha e o detalhe de tokens sai do cartão.
import type { Browser, Page } from "@playwright/test";
import { type App, expect, int, openFinops, setProject, test } from "./app";

const MAIS = ["kpi-tokens", "kpi-chamadas", "kpi-agentes", "kpi-parede"];
const IDS = ["kpi-custo", ...MAIS];

const abrir = async (browser: Browser, start: () => Promise<App>, largura: number) => {
  const app = await start();
  const context = await browser.newContext({ viewport: { width: largura, height: 900 } });
  const page = await context.newPage();
  await openFinops(page, app);
  return { page, context };
};

// o título é texto: a altura se mede com Range (linhas = tops distintos dos retângulos)
const linhasDoTitulo = (page: Page, id: string) =>
  page.getByTestId(id).locator("h3").evaluate((h) => {
    const r = document.createRange();
    r.selectNodeContents(h);
    return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
  });

test("KA-1: a 1440 os cartões de cada fileira (o topo e Mais números) têm a mesma altura (±1 px) e o valor principal no mesmo top (±1 px)", async ({ browser, start }) => {
  const { page, context } = await abrir(browser, start, 1440);
  for (const fileira of ["finops-kpis", "finops-mais-numeros"]) {
    const m = await page.getByTestId(fileira).locator(".kpi").evaluateAll((cartoes) => cartoes.map((card) => {
      const valor = card.querySelector(".big")!;
      return { altura: card.getBoundingClientRect().height, top: card.getBoundingClientRect().top, valorTop: valor.getBoundingClientRect().top };
    }));
    expect(m.length, fileira).toBeGreaterThan(1);
    for (const k of m) {
      expect(Math.abs(k.altura - m[0]!.altura), `${fileira}: mesma altura`).toBeLessThanOrEqual(1);
      expect(Math.abs(k.top - m[0]!.top), `${fileira}: mesmo topo`).toBeLessThanOrEqual(1);
      expect(Math.abs(k.valorTop - m[0]!.valorTop), `${fileira}: valor na mesma posição`).toBeLessThanOrEqual(1);
    }
  }
  await context.close();
});

for (const largura of [1440, 390]) {
  test(`KA-2: a ${largura} px nenhum título de cartão passa de 1 linha`, async ({ browser, start }) => {
    const { page, context } = await abrir(browser, start, largura);
    for (const id of IDS) expect(await linhasDoTitulo(page, id), id).toBe(1);
    await context.close();
  });
}

test("KA-3: o título do cartão de custo é só Equivalente em API e (estimativa) fica numa linha de apoio abaixo do valor", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  const c = page.getByTestId("kpi-custo");
  await expect(c.getByRole("heading", { name: "Equivalente em API", exact: true })).toBeVisible();
  const apoio = c.locator("p.muted");
  await expect(apoio).toHaveText("(estimativa)");
  const [valor, nota] = await Promise.all([c.getByTestId("finops-total").boundingBox(), apoio.boundingBox()]);
  expect(nota!.y).toBeGreaterThanOrEqual(valor!.y + valor!.height - 1);
});

test("KA-4: entrada, saída, escrita e leitura de cache saem do cartão e ficam numa linha abaixo da grade, com os mesmos números", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  // a página abre em Semana (padrão desde 886e40e7): a conta é da mesma semana
  const api = await app.json("/api/finops?period=semana");
  const detalhe = page.getByTestId("finops-tokens-detalhe");
  await expect(detalhe).toBeVisible();
  await expect(page.getByTestId("kpi-tokens").locator("dl")).toHaveCount(0);
  for (const [f, n] of [["input", api.total.tokens.input], ["output", api.total.tokens.output], ["cache_write", api.total.tokens.cacheWriteShort + api.total.tokens.cacheWriteLong], ["cache_read", api.total.tokens.cacheRead]] as const) {
    const campo = detalhe.locator(`[data-field='${f}']`);
    await expect(campo, f).toHaveCount(1);
    await expect(campo.locator("[data-metric]"), f).toHaveText(int(n));
  }
  const [grade, linha] = await Promise.all([page.getByTestId("finops-mais-numeros").locator(".kpis").boundingBox(), detalhe.boundingBox()]);
  expect(linha!.y).toBeGreaterThanOrEqual(grade!.y + grade!.height - 1);
  await expect(page.getByTestId("kpi-tokens").locator("[data-field='total'] [data-metric]")).toHaveText(int(api.total.tokens.total));
});

test("KA-5: a 390 os cartões ficam em 1 ou 2 colunas, sem rolagem horizontal (guarda)", async ({ browser, start }) => {
  const { page, context } = await abrir(browser, start, 390);
  const m = await page.evaluate((ids) => ({ lefts: new Set(ids.map((id) => Math.round(document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect().left))).size, sw: document.documentElement.scrollWidth, iw: innerWidth }), IDS);
  expect(m.lefts).toBeLessThanOrEqual(2);
  expect(m.sw).toBeLessThanOrEqual(m.iw);
  await context.close();
});

test("KA-6: sem execução no recorte nem o cartão de tokens nem o detalhe de tokens aparecem (guarda)", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  await setProject(page, "f-tree");
  await page.getByTestId("periodo-dia").click();
  await expect(page.getByTestId("kpi-custo").getByTestId("finops-total")).toHaveText("nenhuma execução · US$ 0,00");
  await expect(page.getByTestId("finops-tokens-detalhe")).toHaveCount(0);
});
