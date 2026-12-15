// F2 finops-grafico: gráficos de 240 px com legenda em botões nas cores --chart-N e a tabela de 30 itens com o resto em <details>.
import { expect, openFinops, test } from "./app";

const SECOES = ["finops-grafico-usd", "finops-grafico-tokens"] as const;
const CORES = ["--chart-1", "--chart-8", "--chart-2", "--chart-5"];

test("G-1: cada gráfico fica numa seção própria com 240 px de altura, a 1440 e a 390 px", async ({ browser, start }) => {
  const app = await start();
  for (const w of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width: w, height: 900 } });
    const page = await context.newPage();
    await openFinops(page, app);
    for (const id of SECOES) {
      const secao = page.getByTestId(id);
      await expect(secao, `${w} ${id}`).toBeVisible();
      const alt = await secao.locator(".recharts-responsive-container").first().evaluate((e) => e.getBoundingClientRect().height);
      expect(Math.round(alt), `${w} ${id}`).toBe(240);
      expect(await secao.evaluate((e) => ({ r: parseFloat(getComputedStyle(e).borderTopLeftRadius), b: parseFloat(getComputedStyle(e).borderTopWidth) })), `${w} ${id} cartão`).toEqual({ r: 8, b: 1 });
    }
    await context.close();
  }
});

test("G-2: o eixo y começa em 0 nos dois gráficos", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  for (const id of SECOES) {
    const ticks = page.getByTestId(id).locator(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value");
    await expect.poll(() => ticks.count(), id).toBeGreaterThan(1);
    const baixo = await ticks.evaluateAll((l) => l.map((e) => ({ y: e.getBoundingClientRect().y, t: (e.textContent ?? "").replace(/\s+/g, " ").trim() })).sort((a, b) => b.y - a.y)[0]);
    expect(baixo.t, id).toMatch(/^(US\$ )?0(,00)?$/);
  }
});

test("G-3: a legenda é um grupo de botões com aria-pressed, e a amostra de cada um tem a cor --chart-N da série", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  const legenda = page.getByTestId("finops-grafico-tokens").getByRole("group", { name: "Séries" });
  await expect(legenda).toBeVisible();
  const botoes = legenda.getByRole("button");
  await expect(botoes).toHaveCount(4);
  const cores = await botoes.evaluateAll((l, vars) => {
    const sonda = (v: string) => { const p = document.createElement("i"); p.style.background = `var(${v})`; document.body.append(p); const c = getComputedStyle(p).backgroundColor; p.remove(); return c; };
    return l.map((b, i) => ({ amostra: getComputedStyle(b.querySelector("span")!).backgroundColor, token: sonda(vars[i]!), pressed: b.getAttribute("aria-pressed") }));
  }, CORES);
  for (const c of cores) {
    expect(c.amostra).toBe(c.token);
    expect(c.pressed).toBe("true");
  }
  await botoes.nth(0).click();
  await expect(botoes.nth(0)).toHaveAttribute("aria-pressed", "false");
  await expect(botoes.nth(1)).toHaveAttribute("aria-pressed", "true");
  const usd = page.getByTestId("finops-grafico-usd").getByRole("group", { name: "Séries" });
  await expect(usd.getByRole("button")).toHaveCount(1);
});

test("G-4: a tabela de cada gráfico mostra até 30 linhas e recolhe o resto em <details> fechado; o total da API é a soma dos baldes", async ({ page, start }) => {
  const app = await start();
  const api = await app.json("/api/finops?period=mes");
  const soma = api.buckets.reduce((a: number, b: any) => a + (b.metric.nanoUsd ?? 0), 0);
  expect(soma).toBe(api.total.nanoUsd);
  // o recorte do fixture tem poucos baldes: repete o primeiro em 35 dias para exercitar o limite de 30 (só a forma, os números não são conferidos aqui)
  const n = 35;
  await page.route(/\/api\/finops\?/, async (route) => {
    const body = await (await route.fetch()).json();
    const base = Date.UTC(2026, 9, 1);
    body.buckets = Array.from({ length: n }, (_, i) => ({ key: new Date(base + i * 86400000).toISOString().slice(0, 10), metric: body.buckets[0].metric }));
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  for (const id of SECOES) {
    const secao = page.getByTestId(id);
    const visiveis = secao.locator("table").first().locator("tbody tr");
    await expect(visiveis, id).toHaveCount(30);
    const resto = secao.locator("details");
    await expect(resto, id).toHaveCount(1);
    await expect(resto, id).not.toHaveAttribute("open", "");
    await expect(resto.locator("summary"), id).toHaveText(`Mais ${n - 30} itens`);
    await resto.locator("summary").click();
    await expect(resto.locator("tbody tr"), id).toHaveCount(n - 30);
  }
});
