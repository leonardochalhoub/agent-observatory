// F19 finops-dia-a-dia: um card com três painéis alinhados, tabela fechada, cartões baixos e tabelas curtas. Dados sintéticos.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openFinops, test, type App } from "./app";

const PAINEIS = ["finops-grafico-usd", "finops-grafico-chamadas", "finops-grafico-tokens"] as const;
const tip = (page: Page) => page.locator(".recharts-tooltip-wrapper:visible");
const grade = (page: Page, id: string) => page.getByTestId(id).locator(".recharts-cartesian-grid");
const ticks = (page: Page, id: string) => page.getByTestId(id).locator(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value");

const balde = (key: string, calls: number, nano: number | null, t: [number, number, number, number], missing = 0) => ({
  key,
  metric: { calls, missing, nanoUsd: nano, startedAt: null, endedAt: null, durationMs: 1000, agents: 1, tokens: { input: t[0], output: t[1], cacheWriteShort: t[2], cacheWriteLong: 0, cacheRead: t[3], reasoning: 0, total: t[0] + t[1] + t[2] + t[3] } },
});
/** Doze dias de dezembro com a forma do dado real: quase tudo é leitura de cache. */
const DIAS = Array.from({ length: 12 }, (_, i) => balde(`2026-12-${String(i + 1).padStart(2, "0")}`, (i % 5) * 900 + 40, ((i * 37) % 11) * 42e9 + 1e9, [1_000 * i, 400_000 * (i + 1), 2_000_000 * (i + 1), 90_000_000 * (i + 1)]));

async function comDias(page: Page, app: App, buckets: unknown[] = DIAS) {
  await page.route(/\/api\/finops\?/, async (route) => {
    const body = await (await route.fetch()).json();
    body.buckets = buckets;
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  await expect(page.getByTestId("finops-dias")).toBeVisible();
}

test("D-1: um card só, com três painéis de cima para baixo, e o título segue o balde do período", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  const card = page.getByTestId("finops-dias");
  await expect(card).toHaveCount(1);
  for (const [periodo, titulo, por] of [["mes", "Dia a dia", "por dia"], ["6meses", "Semana a semana", "por semana"], ["dia", "Hora a hora", "por hora"]] as const) {
    if (periodo !== "mes") await page.getByTestId(`period-${periodo}`).click();
    await expect(card.getByRole("heading", { level: 2 })).toHaveText(titulo);
    await expect(card.getByRole("heading", { level: 3 })).toHaveText([`Equivalente em API ${por}`, `Chamadas ${por}`, `Tokens novos ${por}`]);
  }
  const topos = await Promise.all(PAINEIS.map(async (id) => (await page.getByTestId(id).boundingBox())!.y));
  expect(topos).toEqual([...topos].sort((a, b) => a - b));
  await expect(card.locator(".recharts-wrapper")).toHaveCount(3);
});

for (const [w, alturas] of [[1248, [210, 110, 140]], [390, [170, 100, 130]]] as const)
  test(`D-2: a ${w} px os três painéis têm a mesma área de dias e as alturas combinadas; só o último mostra as datas`, async ({ browser, start }) => {
    const app = await start();
    const context = await browser.newContext({ viewport: { width: w, height: 790 } });
    const page = await context.newPage();
    await comDias(page, app);
    const caixas = await Promise.all(PAINEIS.map(async (id) => (await grade(page, id).boundingBox())!));
    for (const c of caixas) {
      expect(Math.abs(c.x - caixas[0]!.x), "mesma borda esquerda").toBeLessThanOrEqual(1);
      expect(Math.abs(c.width - caixas[0]!.width), "mesma largura").toBeLessThanOrEqual(1);
    }
    const h = await Promise.all(PAINEIS.map((id) => page.getByTestId(id).locator(".recharts-responsive-container").evaluate((e) => Math.round(e.getBoundingClientRect().height))));
    expect(h).toEqual([...alturas]);
    const datas = PAINEIS.map((id) => page.getByTestId(id).locator(".recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value"));
    expect(await datas[0]!.count(), "custo sem datas").toBe(0);
    expect(await datas[1]!.count(), "chamadas sem datas").toBe(0);
    expect(await datas[2]!.count(), "tokens com datas").toBeGreaterThan(2);
    await context.close();
  });

test("D-3: cada eixo tem três marcas a partir de 0 e a barra mais alta ocupa 70% ou mais do painel", async ({ page, start }) => {
  const app = await start();
  await comDias(page, app);
  for (const id of PAINEIS) {
    await expect.poll(() => ticks(page, id).count(), id).toBe(3);
    const area = (await grade(page, id).boundingBox())!;
    const topo = await page.getByTestId(id).locator(".recharts-bar-rectangle path").evaluateAll((l) => Math.min(...l.map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0).map((r) => r.top)));
    expect((area.y + area.height - topo) / area.height, id).toBeGreaterThanOrEqual(0.69);
  }
  expect((await ticks(page, "finops-grafico-usd").allTextContents()).map((t) => t.replace(/\s+/g, " ")).at(0)).toBe("US$ 0");
});

test("D-4: um balão só, no painel sob o ponteiro, dentro da janela, e a faixa do dia marcada nos três", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await comDias(page, app);
  for (const id of PAINEIS) {
    await grade(page, id).scrollIntoViewIfNeeded();
    const a = (await grade(page, id).boundingBox())!;
    for (const f of [0.03, 0.5, 0.97]) {
      const [x, y] = [a.x + a.width * f, a.y + a.height / 2];
      await expect.poll(async () => { await page.mouse.move(x + 3, y); await page.mouse.move(x, y); return tip(page).count(); }, { message: `${id} ${f}` }).toBe(1);
      const t = (await tip(page).boundingBox())!;
      expect(t.x, `${id} ${f} à esquerda`).toBeGreaterThanOrEqual(0);
      expect(t.x + t.width, `${id} ${f} à direita`).toBeLessThanOrEqual(1248);
      expect(await page.getByTestId(id).locator(".chart-tip").count(), `${id}: o balão é o do painel sob o ponteiro`).toBe(1);
      await expect(page.getByTestId("finops-dias").locator(".recharts-tooltip-cursor"), `${id} ${f} faixa nos três`).toHaveCount(3);
    }
  }
});

test("D-5: a leitura de cache começa desligada, com a fatia dita; ligar mostra as barras e refaz o eixo", async ({ page, start }) => {
  const app = await start();
  await comDias(page, app);
  const painel = page.getByTestId("finops-grafico-tokens");
  const leitura = painel.getByRole("group", { name: "Séries" }).getByRole("button", { name: "Leitura de cache" });
  await expect(leitura).toHaveAttribute("aria-pressed", "false");
  await expect(painel).toContainText(/a leitura de cache, (\d{1,2}(,\d)?|<1|100)% dos tokens, começa desligada/);
  await expect(painel.locator('.recharts-bar-rectangle [fill="var(--serie-leitura)"]')).toHaveCount(0);
  const antes = await ticks(page, "finops-grafico-tokens").allTextContents();
  await leitura.click();
  await expect(leitura).toHaveAttribute("aria-pressed", "true");
  await expect(painel.locator('.recharts-bar-rectangle [fill="var(--serie-leitura)"]').first()).toBeVisible();
  expect(await ticks(page, "finops-grafico-tokens").allTextContents()).not.toEqual(antes);
});

test("D-6: o dia de hoje sai hachurado nos três painéis, com a nota; num período sem hoje, não", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(new Date("2026-12-12T15:00:00-03:00"));
  await comDias(page, app);
  for (const id of PAINEIS) expect(await page.getByTestId(id).locator('.recharts-bar-rectangle [fill^="url(#"]').count(), id).toBeGreaterThan(0);
  await expect(page.getByTestId("finops-dias")).toContainText("Hachurado = dia em curso");
  await page.clock.setFixedTime(new Date("2026-12-20T15:00:00-03:00"));
  await page.reload();
  await expect(page.getByTestId("finops-dias")).toBeVisible();
  await expect(page.locator('.recharts-bar-rectangle [fill^="url(#"]')).toHaveCount(0);
  await expect(page.getByTestId("finops-dias")).not.toContainText("Hachurado");
});

test("D-7: a tabela começa fechada; aberta, tem sete colunas, os números da API e rola dentro de 320 px", async ({ page, start }) => {
  const app = await start();
  const api = await app.json("/api/finops?period=mes");
  await openFinops(page, app);
  const t = page.getByTestId("finops-dias-tabela");
  expect(await t.evaluate((e) => (e as HTMLDetailsElement).open)).toBe(false);
  await t.locator("summary").first().click();
  await expect(t.locator("thead th")).toHaveText(["Quando", "Equivalente em API", "Chamadas", "Entrada", "Saída", "Escrita de cache", "Leitura de cache"]);
  await expect(t.locator("tbody tr")).toHaveCount(api.buckets.length);
  const chamadas = await t.locator("tbody [data-field='calls']").allInnerTexts();
  expect(chamadas.map((x) => Number(x.replace(/\D/g, ""))).reduce((a, b) => a + b, 0)).toBe(api.total.calls);
  expect(await t.evaluate((e) => Math.max(...[...e.querySelectorAll("*")].filter((x) => getComputedStyle(x).overflowY === "auto").map((x) => x.getBoundingClientRect().height)))).toBeLessThanOrEqual(321);
  await t.locator("tbody [data-metric]").first().click();
  await expect(page.getByTestId("provenance")).toBeVisible();
});

test("D-8: a 1248×790 o painel de custo aparece inteiro sem rolar; os números dos cartões ficam numa linha", async ({ browser, start }) => {
  const app = await start();
  const context = await browser.newContext({ viewport: { width: 1248, height: 790 } });
  const page = await context.newPage();
  await page.route(/\/api\/finops\?/, async (route) => {
    const body = await (await route.fetch()).json();
    body.buckets = DIAS;
    // a mesma quantidade de algarismos do dado real de dezembro
    Object.assign(body.total, { nanoUsd: 2_852_210_000_000, missing: 0, calls: 66_690, agents: 3_217, durationMs: (3158 * 60 + 54) * 60_000 });
    Object.assign(body.total.tokens, { total: 10_415_913_849 });
    body.byBilling = ([["subscription", 2_783_750_000_000], ["unknown", 68_460_000_000]] as const).map(([key, nanoUsd]) => ({ key, metric: { ...body.total, nanoUsd } }));
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  const custo = (await page.getByTestId("finops-grafico-usd").boundingBox())!;
  expect(custo.y + custo.height, "fim do painel de custo").toBeLessThanOrEqual(790);
  const cartoes = await page.evaluate(() => [...document.querySelectorAll('[data-testid="finops-kpis"] > .kpi, [data-testid="finops-mais-numeros"] .kpi')].map((c) => {
    const n = c.querySelector(".big")!, r = document.createRange();
    r.selectNodeContents(n);
    return { id: c.getAttribute("data-testid"), altura: Math.round(c.getBoundingClientRect().height), linhas: new Set([...r.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top / 6))).size, sobra: c.scrollWidth - c.clientWidth };
  }));
  expect(cartoes.length).toBeGreaterThanOrEqual(6);
  for (const c of cartoes) {
    expect(c.altura, `${c.id} altura`).toBeLessThanOrEqual(120);
    expect(c.linhas, `${c.id} número numa linha`).toBe(1);
    expect(c.sobra, `${c.id} cortado`).toBeLessThanOrEqual(0);
  }
  await context.close();
});

test("D-9: Por agente abre com 10 linhas, e o recolhido traz todo o resto", async ({ page, start }) => {
  const app = await start();
  await page.route(/\/api\/finops\?/, async (route) => {
    const u = new URL(route.request().url());
    const linha = (i: number, m: unknown) => ({ key: `item-${i}`, name: `Item ${i}`, metric: m });
    if (u.searchParams.get("more") === "agent") return route.fulfill({ json: { rows: Array.from({ length: 15 }, (_, i) => linha(30 + i, DIAS[0]!.metric)) } }).catch(() => {});
    const body = await (await route.fetch()).json();
    body.byAgent = Array.from({ length: 30 }, (_, i) => linha(i, DIAS[0]!.metric));
    body.byAgentTotal = 45;
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  const sec = page.getByTestId("finops-tabela-agent");
  await expect(sec.locator("table").first().locator("tbody tr")).toHaveCount(10);
  await expect(sec.locator("details summary")).toHaveText("Mais 35 itens");
  await sec.locator("details summary").click();
  await expect(sec.locator("tbody tr")).toHaveCount(45);
  const nomes = (await sec.locator("tbody th").allInnerTexts()).map((t) => t.trim());
  expect(new Set(nomes).size, "nenhuma linha repetida ou perdida").toBe(45);
});

test("D-10: a ordem da página: filtros, período, cartões, dia a dia, tabelas, mais números e, por último, a qualidade do dado", async ({ page, start }) => {
  const app = await start();
  await page.route(/\/api\/finops\?/, async (route) => {
    const body = await (await route.fetch()).json();
    body.quality.callsWithoutTokens = 2;
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  const ids = ["finops-filtros", "period-label", "finops-kpis", "finops-dias", "finops-tabela-model", "finops-tabela-project", "finops-tabela-agent", "finops-mais-numeros", "finops-avisos"];
  const y = await Promise.all(ids.map(async (id) => (await page.getByTestId(id).boundingBox())!.y));
  expect(y).toEqual([...y].sort((a, b) => a - b));
  const [a, b] = [(await page.getByTestId("period-label").boundingBox())!, (await page.getByTestId("loaded-at").boundingBox())!];
  expect(Math.abs(a.y - b.y), "período e hora da leitura na mesma linha").toBeLessThanOrEqual(2);
  await expect(page.getByText("por intervalo")).toHaveCount(0);
});

test("D-11: contraste, alvos e largura nos dois temas, em 390, 984, 1248 e 1440", async ({ browser, start }) => {
  test.setTimeout(90_000);
  const app = await start();
  await Promise.all((["light", "dark"] as const).flatMap((scheme) => [390, 984, 1248, 1440].map(async (w) => {
    const context = await browser.newContext({ colorScheme: scheme, viewport: { width: w, height: 790 } });
    const page = await context.newPage();
    await comDias(page, app);
    const r = `${scheme} ${w}`;
    await page.getByTestId("finops-dias-tabela").locator("summary").first().click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${r} largura`).toBe(true);
    if (w === 390 || w === 1248) {
      const { violations } = await new AxeBuilder({ page }).include('[data-testid="finops-dias"]').withRules(["color-contrast"]).analyze();
      expect(violations.flatMap((v) => v.nodes.map((n) => n.html)), `${r} contraste`).toEqual([]);
    }
    const min = w <= 900 ? 44 : 24;
    const pequenos = await page.evaluate((m) => [...document.querySelectorAll('[data-testid="finops-dias"] :is(button:not(.num), summary)')].map((e) => e.getBoundingClientRect()).filter((b) => b.width < m - 0.5 || b.height < m - 0.5).length, min);
    expect(pequenos, `${r} alvos`).toBe(0);
    await context.close();
  })));
});
