// Desenho dos gráficos do FinOps (tarefa 342). Dados sintéticos.
import type { Page } from "@playwright/test";
import { expect, openFinops, test, type App } from "./app";

const PAINEIS = ["finops-grafico-usd", "finops-grafico-chamadas", "finops-grafico-tokens"] as const;
const grade = (page: Page, id: string) => page.getByTestId(id).locator(".recharts-cartesian-grid");
const colunas = (page: Page, id: string) => page.getByTestId(id).locator(".recharts-bar-rectangle path");

const balde = (key: string, calls: number, nano: number | null, t: [number, number, number, number]) => ({
  key,
  metric: { calls, missing: 0, nanoUsd: nano, startedAt: null, endedAt: null, durationMs: 1000, agents: 1, tokens: { input: t[0], output: t[1], cacheWriteShort: t[2], cacheWriteLong: 0, cacheRead: t[3], reasoning: 0, total: t[0] + t[1] + t[2] + t[3] } },
});
const DOZE = Array.from({ length: 12 }, (_, i) => balde(`2026-12-${String(i + 1).padStart(2, "0")}`, (i % 5) * 900 + 40, ((i * 37) % 11) * 42e9 + 1e9, [1_000 * i, 400_000 * (i + 1), 2_000_000 * (i + 1), 90_000_000 * (i + 1)]));
const TREZE = Array.from({ length: 13 }, (_, i) => balde(`2026-12-${String(i + 1).padStart(2, "0")}`, 100 + i, (i + 1) * 1e9, [10, 10, 10, 10]));

async function comDias(page: Page, app: App, buckets: unknown[] = DOZE) {
  await page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
    // o clique no dia pede de novo, e o pedido pode chegar com o servidor do teste já fechando
    const res = await route.fetch().catch(() => null);
    if (!res) return;
    const body = await res.json();
    body.buckets = buckets;
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
}

/** Opacidade efetiva de cada coluna: a do elemento e a do fill-opacity, multiplicadas. */
const opacidades = (page: Page, id: string) =>
  page.getByTestId(id).locator(".recharts-bar-rectangle path").evaluateAll((ps) =>
    ps.map((p) => {
      const el = p as SVGElement;
      return parseFloat(getComputedStyle(el).opacity) * parseFloat(el.getAttribute("fill-opacity") ?? "1");
    }),
  );

test("DS-1 (B-1): a faixa sob o ponteiro deixa de ser cinza; a coluna sob o ponteiro fica cheia e as outras a .55", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await comDias(page, app);
  await grade(page, "finops-grafico-usd").scrollIntoViewIfNeeded();
  const a = (await grade(page, "finops-grafico-usd").boundingBox())!;
  await page.mouse.move(a.x + a.width * 0.5, a.y + a.height / 2);
  const faixa = page.getByTestId("finops-grafico-usd").locator(".recharts-tooltip-cursor");
  await expect(faixa).toHaveAttribute("fill", /--color-ink/);
  await expect(faixa).not.toHaveAttribute("fill", /--color-muted/);
  const ops = await opacidades(page, "finops-grafico-usd");
  expect(ops.length).toBe(DOZE.length);
  const cheias = ops.filter((o) => o >= 0.99).length;
  const meio = ops.filter((o) => Math.abs(o - 0.55) <= 0.02).length;
  expect(cheias, "uma coluna cheia, a do ponteiro").toBe(1);
  expect(meio, "as outras a .55").toBe(DOZE.length - 1);
});

test("DS-2 (B-2): barras de US$ e de chamadas sem azul nem mostarda; tokens com a cor da legenda", async ({ page, start }) => {
  const app = await start();
  await comDias(page, app);
  const fills = async (id: string) => page.getByTestId(id).locator(".recharts-bar-rectangle path").evaluateAll((ps) => ps.map((p) => p.getAttribute("fill") ?? ""));
  for (const id of ["finops-grafico-usd", "finops-grafico-chamadas"]) {
    const f = await fills(id);
    expect(f.every((x) => !/serie-custo|serie-chamadas/.test(x)), `${id}: sem azul nem mostarda`).toBe(true);
    expect(f.every((x) => /--color-ink/.test(x) || x.startsWith("url(#")), `${id}: cor neutra de --color-ink`).toBe(true);
  }
  const tokens = await fills("finops-grafico-tokens");
  expect(tokens.some((x) => x.includes("var(--serie-entrada)")), "entrada com a cor da legenda").toBe(true);
});

test("DS-3 (B-3): barra de 22 px a 1248 e 18 px a 984", async ({ browser, start }) => {
  const app = await start();
  for (const [w, esperado] of [[1248, 22], [984, 18]] as const) {
    const context = await browser.newContext({ viewport: { width: w, height: 790 } });
    const page = await context.newPage();
    await comDias(page, app);
    const larguras = await colunas(page, "finops-grafico-usd").evaluateAll((ps) => ps.map((p) => p.getBoundingClientRect().width).filter((x) => x > 0));
    for (const x of larguras) expect(Math.abs(x - esperado), `${w} px`).toBeLessThanOrEqual(1);
    await context.close();
  }
});

test("DS-4 (B-4): os três painéis têm a mesma altura de plotagem, perto de 168 px", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await comDias(page, app);
  const h = await Promise.all(PAINEIS.map(async (id) => Math.round((await grade(page, id).boundingBox())!.height)));
  for (const x of h) expect(Math.abs(x - 168), "perto de 168").toBeLessThanOrEqual(4);
  expect(Math.max(...h) - Math.min(...h), "mesma altura").toBeLessThanOrEqual(1);
});

test("DS-5 (B-5): valor acima das barras de US$ e chamadas com 12 baldes, o mesmo texto do balão; com 13, nenhum", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await comDias(page, app);
  await grade(page, "finops-grafico-usd").scrollIntoViewIfNeeded();
  const a = (await grade(page, "finops-grafico-usd").boundingBox())!;
  await page.mouse.move(a.x + a.width * 0.5, a.y + a.height / 2);
  const dicaUsd = (await page.locator(".chart-tip li[data-campo='usd'] b").first().textContent())!.trim();
  for (const id of ["finops-grafico-usd", "finops-grafico-chamadas"]) {
    const rotulos = await page.getByTestId(id).locator(".recharts-label-list text, .rotulo-valor").allTextContents();
    expect(rotulos.length, `${id}: um rótulo por balde`).toBe(DOZE.length);
    if (id === "finops-grafico-usd") expect(rotulos.map((x) => x.trim())).toContain(dicaUsd);
  }
});

test("DS-5b (B-5): com 13 baldes nenhum valor aparece acima das barras", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await comDias(page, app, TREZE);
  for (const id of ["finops-grafico-usd", "finops-grafico-chamadas"]) {
    expect(await page.getByTestId(id).locator(".recharts-label-list text, .rotulo-valor").count(), `${id}: sem rótulo acima de 12`).toBe(0);
  }
});

test("DS-6 (B-6): trilho e preenchimento de 6 px, raio 3, nas barras de modelo, projeto e factory", async ({ page, start }) => {
  const app = await start();
  await comDias(page, app);
  for (const id of ["finops-tabela-model", "finops-tabela-project", "finops-tabela-factory"]) {
    const trilha = await page.getByTestId(id).locator("[data-trilha]").first().evaluate((e) => ({ h: getComputedStyle(e).height, r: getComputedStyle(e).borderRadius }));
    expect(trilha.h, id).toBe("6px");
    expect(trilha.r, id).toBe("3px");
  }
});

test("DS-7 (guarda): clicar numa coluna continua trocando o período para aquele dia", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await comDias(page, app);
  await grade(page, "finops-grafico-usd").scrollIntoViewIfNeeded();
  const a = (await grade(page, "finops-grafico-usd").boundingBox())!;
  await page.mouse.click(a.x + a.width * 0.5, a.y + a.height / 2);
  await expect.poll(() => new URL(page.url()).searchParams.get("de")).toMatch(/^2026-12-\d\d$/);
  expect(new URL(page.url()).searchParams.get("ate")).toBe(new URL(page.url()).searchParams.get("de"));
});

test("DS-8 (B-5): o valor fica centrado sobre a sua barra", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await comDias(page, app);
  for (const id of ["finops-grafico-usd", "finops-grafico-chamadas"]) {
    const meios = (l: (Element | SVGElement)[]) => l.map((e) => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; });
    const barras = await colunas(page, id).evaluateAll(meios);
    const rotulos = await page.getByTestId(id).locator(".rotulo-valor").evaluateAll(meios);
    expect(rotulos.length, id).toBe(barras.length);
    rotulos.forEach((x, i) => expect(Math.abs(x - barras[i]!), `${id} ${i}`).toBeLessThanOrEqual(2));
  }
});

test("DS-9 (B-1): o rótulo tem 12 px e contorno de fundo, para a grade não riscar o número", async ({ page, start }) => {
  const app = await start();
  await comDias(page, app);
  const e = await page.getByTestId("finops-grafico-usd").locator(".rotulo-valor").first().evaluate((x) => { const s = getComputedStyle(x); return { fs: s.fontSize, sw: s.strokeWidth, po: s.paintOrder, st: s.stroke }; });
  expect(e.fs).toBe("12px");
  expect(e.sw).toBe("4px");
  expect(e.po).toMatch(/^stroke/);
  expect(e.st).not.toBe("none");
});

test("DS-10 (B-2): o total de cada dia aparece acima da pilha de tokens, centrado; com 13 baldes, nenhum", async ({ browser, start }) => {
  const app = await start();
  for (const [baldes, esperado] of [[DOZE, DOZE.length], [TREZE, 0]] as const) {
    const context = await browser.newContext({ viewport: { width: 1248, height: 790 } });
    const page = await context.newPage();
    await comDias(page, app, [...baldes]);
    const caixas = (l: (Element | SVGElement)[]) => l.map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, cima: r.top, baixo: r.bottom, h: r.height }; });
    const rotulos = page.getByTestId("finops-grafico-tokens").locator(".rotulo-valor");
    await expect(rotulos).toHaveCount(esperado);
    if (esperado) {
      const barras = (await colunas(page, "finops-grafico-tokens").evaluateAll(caixas)).filter((b) => b.h > 0);
      for (const r of await rotulos.evaluateAll(caixas)) {
        const pilha = barras.filter((b) => Math.abs(b.x - r.x) <= 2);
        expect(pilha.length, "rótulo centrado sobre uma pilha").toBeGreaterThan(0);
        expect(r.baixo, "acima da pilha").toBeLessThanOrEqual(Math.min(...pilha.map((b) => b.cima)) + 2);
      }
    }
    await context.close();
  }
});
