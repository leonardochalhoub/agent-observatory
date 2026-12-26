// F2 finops-kpis (F19: o custo no topo; tokens, chamadas, agentes e tempo somado em "Mais números") e os avisos de qualidade num cartão com ⚠.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, int, openFinops, setProject, test } from "./app";

const KPIS = [["kpi-custo", "Equivalente em API"], ["kpi-tokens", "Tokens"], ["kpi-chamadas", "Chamadas"], ["kpi-agentes", "Agentes"], ["kpi-parede", "Tempo somado"]] as const;

const comAvisos = async (page: Page) =>
  page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
    const body = await (await route.fetch()).json();
    body.quality.unpricedCalls = 1;
    body.quality.callsWithoutTokens = 2;
    body.quality.costState = {
      over: { runs: 0, usd: 0, tokens: 0 },
      behind: { runs: 0, usd: 0 },
      above: { runs: 1, usd: -20.3282 },
      rows: [{ id: "x", project: "p", models: [], usd: -20.3282, tokens: -5, live: false, costState: "x.jsonl:2", transcript: null }],
      rowsTotal: 1,
    };
    await route.fulfill({ json: body }).catch(() => {});
  });

test("K-1: o custo no topo; tokens, chamadas, agentes e tempo somado em Mais números, nesta ordem, com o número grande e tabular", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  await expect(page.getByTestId("finops-kpis").getByTestId("kpi-custo")).toBeVisible();
  await expect(page.getByTestId("finops-mais-numeros").locator('[data-testid^="kpi-"]')).toHaveCount(4);
  const kpis = page.locator("main");
  // a página abre em Semana (padrão desde 886e40e7): a conta é da mesma semana
  const api = await app.json("/api/finops?period=semana");
  for (const [id, titulo] of KPIS) {
    const c = kpis.getByTestId(id);
    await expect(c, id).toBeVisible();
    await expect(c.getByRole("heading", { name: titulo }), id).toBeVisible();
    const s = await c.evaluate((e) => { const x = getComputedStyle(e.closest(".card")!); return { borda: parseFloat(x.borderTopWidth), raio: parseFloat(x.borderTopLeftRadius), pad: parseFloat(x.paddingLeft) }; });
    expect(s.borda, id).toBeGreaterThanOrEqual(1);
    expect(s.raio, id).toBe(8);
    expect(s.pad, id).toBeGreaterThanOrEqual(12);
  }
  expect(await page.getByTestId("finops-mais-numeros").locator('[data-testid^="kpi-"]').evaluateAll((l) => l.map((e) => e.getAttribute("data-testid")))).toEqual(KPIS.slice(1).map(([id]) => id));
  const grande = async (loc: ReturnType<Page["locator"]>) => loc.first().evaluate((e) => { const s = getComputedStyle(e); return { px: parseFloat(s.fontSize), nums: s.fontVariantNumeric }; });
  const valores = [kpis.getByTestId("kpi-custo").getByTestId("finops-total"), kpis.getByTestId("kpi-tokens").locator("[data-field='total']"), kpis.getByTestId("kpi-chamadas").locator("[data-field='calls']"), kpis.getByTestId("kpi-agentes").locator("[data-field='agents']")];
  for (const v of valores) {
    await expect(v).toBeVisible();
    const g = await grande(v);
    expect(g.px).toBeGreaterThanOrEqual(24);
    expect(g.nums).toContain("tabular-nums");
  }
  await expect(valores[2]).toHaveText(int(api.total.calls));
});

test("K-2: os números e campos de antes continuam: o total no cartão de tokens, o detalhe na linha abaixo da grade (F7b) e o tempo de parede à parte", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  const tokens = page.getByTestId("kpi-tokens");
  await expect(tokens.locator("[data-field='total'] [data-metric]")).toHaveCount(1);
  for (const f of ["input", "output", "cache_write", "cache_read"]) await expect(page.getByTestId("finops-tokens-detalhe").locator(`[data-field='${f}'] dd`), f).toHaveCount(1);
  await expect(page.locator("[data-field='duracao'] [data-metric]")).toHaveCount(1);
  await expect(page.getByTestId("kpi-custo").getByTestId("finops-total")).toContainText("US$");
});

test("K-3: sem execução no recorte o cartão de custo diz isso, o de tokens não aparece e chamadas e agentes seguem", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  await setProject(page, "f-tree");
  await page.getByTestId("periodo-dia").click();
  await expect(page.getByTestId("kpi-custo").getByTestId("finops-total")).toHaveText("nenhuma execução · US$ 0,00");
  await expect(page.getByTestId("kpi-tokens")).toHaveCount(0);
  await expect(page.getByTestId("kpi-chamadas")).toBeVisible();
  await expect(page.getByTestId("kpi-agentes")).toBeVisible();
});

test("K-4: os avisos ficam num cartão com ⚠ e o texto do cost-state à vista; sem aviso, o cartão não existe", async ({ page, start }) => {
  const app = await start();
  await comAvisos(page);
  await openFinops(page, app);
  const cartao = page.getByTestId("finops-avisos");
  await expect(cartao).toBeVisible();
  expect(await cartao.evaluate((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius))).toBe(8);
  await expect(cartao.locator("[data-aviso-icone]")).not.toHaveCount(0);
  await expect(cartao.locator("[data-aviso-icone]").first()).toHaveText("⚠");
  const avisos = cartao.locator("ul.quality");
  await expect(avisos).toContainText("2 chamadas sem registro de tokens nos arquivos locais: não entram no equivalente.");
  // F6f: o detalhe é o próprio texto do aviso, sem recolher
  await expect(cartao.locator("details")).toHaveCount(0);
  await expect(cartao.getByText("acima do cost-state")).toBeVisible();
  await page.getByRole("button", { name: "ver a fonte" }).click();
  await expect(page.getByTestId("cost-state-row")).toContainText("sem chamada local");
  await page.unrouteAll();
});

test("K-5: sem avisos de qualidade não há cartão de avisos", async ({ page, start }) => {
  const app = await start();
  await page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
    const body = await (await route.fetch()).json();
    body.quality = { ...body.quality, undatedCalls: 0, unpricedCalls: 0, callsWithoutTokens: 0, ignoredLines: 0, costState: { over: { runs: 0, usd: 0, tokens: 0 }, behind: { runs: 0, usd: 0 }, above: { runs: 0, usd: 0 }, rows: [], rowsTotal: 0 } };
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  await expect(page.getByTestId("finops-kpis")).toBeVisible();
  await expect(page.getByTestId("finops-avisos")).toHaveCount(0);
});

test("K-6: cartão de avisos com contraste do axe, alvos de 44 px a 390 e sem rolagem horizontal, nos dois temas", async ({ browser, start }) => {
  const app = await start();
  for (const scheme of ["light", "dark"] as const) {
    for (const w of [1440, 390]) {
      const context = await browser.newContext({ colorScheme: scheme, viewport: { width: w, height: 900 } });
      const page = await context.newPage();
      await comAvisos(page);
      await openFinops(page, app);
      await expect(page.getByTestId("finops-avisos")).toBeVisible();
      for (const bloco of ['[data-testid="finops-avisos"]', '[data-testid="finops-kpis"]']) {
        const { violations, passes } = await new AxeBuilder({ page }).include(bloco).withRules(["color-contrast"]).analyze();
        expect(passes.length + violations.length, `${scheme} ${w} ${bloco}`).toBeGreaterThan(0);
        expect(violations.flatMap((v) => v.nodes.map((n) => n.html)), `${scheme} ${w} ${bloco}`).toEqual([]);
        const piso = w === 390 ? 44 : 24;
        const pequenos = await page.evaluate(([b, min]) => [...document.querySelectorAll(`${b} :is(button:not(.num), summary, a[href])`)].map((e) => ({ id: e.outerHTML.slice(0, 50), r: e.getBoundingClientRect() })).filter((x) => x.r.width < (min as number) - 0.5 || x.r.height < (min as number) - 0.5).map((x) => `${x.id} ${Math.round(x.r.width)}x${Math.round(x.r.height)}`), [bloco, piso] as const);
        expect(pequenos, `${scheme} ${w} ${bloco} alvos`).toEqual([]);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${scheme} ${w} largura`).toBe(true);
      await context.close();
    }
  }
});

test("K-7: com números enormes (dados reais passam de bilhões de tokens) os cartões não estouram a largura, a 390 e a 1440 px", async ({ browser, start }) => {
  const app = await start();
  for (const w of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width: w, height: 900 } });
    const page = await context.newPage();
    await page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
      const body = await (await route.fetch()).json();
      Object.assign(body.total.tokens, { input: 98_765_432_101, output: 12_345_678_901, cacheRead: 7_654_321_098_765, cacheWriteShort: 4_321_098_765 });
      body.total.calls = 987_654_321;
      body.total.agents = 123_456;
      await route.fulfill({ json: body }).catch(() => {});
    });
    await openFinops(page, app);
    await expect(page.getByTestId("finops-tokens-detalhe")).toContainText("98.765.432.101"); // F7b: o detalhe de tokens saiu do cartão
    const m = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth,
      janela: window.innerWidth,
      cartoes: [...document.querySelectorAll('[data-testid^="kpi-"]')].map((c) => ({ id: c.getAttribute("data-testid"), sobra: c.scrollWidth - c.clientWidth, fora: Math.max(...[...c.querySelectorAll("*")].map((e) => e.getBoundingClientRect().right)) - c.getBoundingClientRect().right })),
    }));
    expect(m.doc, `${w} página`).toBeLessThanOrEqual(m.janela);
    for (const c of m.cartoes) {
      expect(c.sobra, `${w} ${c.id} rola por dentro`).toBeLessThanOrEqual(0);
      expect(c.fora, `${w} ${c.id} conteúdo fora do cartão`).toBeLessThanOrEqual(0.5);
    }
    await context.close();
  }
});
