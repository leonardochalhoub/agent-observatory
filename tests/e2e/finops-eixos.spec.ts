// F3 finops-eixos: eixos y dos dois gráficos do FinOps: de 0 até um valor redondo >= ao maior, ticks pt-BR (US$ e tokens compactos), sem rótulo solto.
import { expect, openFinops, test, type App } from "./app";
import type { Page } from "@playwright/test";

const MAIOR_USD = 397.31;
const MAIOR_TOKENS = 1_600_000_000;
const MULT: Record<string, number> = { "": 1, mil: 1e3, mi: 1e6, bi: 1e9, tri: 1e12 };

/** Texto dos ticks do eixo y de uma seção, de baixo para cima. */
async function ticks(page: Page, id: string): Promise<string[]> {
  const el = page.getByTestId(id).locator(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value");
  await expect.poll(() => el.count(), id).toBeGreaterThan(1);
  const l = await el.evaluateAll((e) => e.map((x) => ({ y: x.getBoundingClientRect().y, t: (x.textContent ?? "").replace(/\s+/g, " ").trim() })));
  return l.sort((a, b) => b.y - a.y).map((x) => x.t);
}
const usd = (t: string) => {
  const m = /^US\$ (\d{1,3}(?:\.\d{3})*),(\d{2})$/.exec(t);
  expect(m, `tick US$ pt-BR: "${t}"`).not.toBeNull();
  return Number(m![1]!.replace(/\./g, "") + "." + m![2]);
};
const compacto = (t: string) => {
  const m = /^(\d{1,3}(?:,\d+)?)(?: (mil|mi|bi|tri))?$/.exec(t);
  expect(m, `tick compacto pt-BR: "${t}"`).not.toBeNull();
  return Number(m![1]!.replace(",", ".")) * MULT[m![2] ?? ""]!;
};
function degraus(v: number[], id: string) {
  expect(v[0], `${id} começa em 0`).toBe(0);
  const passo = v[1]! - v[0]!;
  expect(passo, id).toBeGreaterThan(0);
  v.forEach((x, i) => expect(x, `${id} tick ${i} igualmente espaçado`).toBeCloseTo(i * passo, 6));
  expect(v.length, `${id} quantidade de ticks`).toBeGreaterThanOrEqual(3);
  expect(v.length, `${id} quantidade de ticks`).toBeLessThanOrEqual(7);
}

/** Um balde com o maior valor; os outros ficam como a fixture. */
async function comMaiores(page: Page, app: App) {
  await page.route(/\/api\/finops\?/, async (route) => {
    const body = await (await route.fetch()).json();
    const b = body.buckets.find((x: any) => x.metric.calls > 0);
    b.metric.nanoUsd = MAIOR_USD * 1e9;
    Object.assign(b.metric.tokens, { input: MAIOR_TOKENS, output: 1000, cacheRead: 0, cacheWriteShort: 0, cacheWriteLong: 0 });
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
}

test("X-1: o eixo do gráfico em US$ vai de 0 a um valor redondo >= ao maior (US$ 397,31), em US$ pt-BR, sem rótulo solto", async ({ page, start }) => {
  const app = await start();
  await comMaiores(page, app);
  const t = await ticks(page, "finops-grafico-usd");
  const v = t.map(usd);
  degraus(v, "usd");
  expect(v.at(-1)!, "topo >= maior valor").toBeGreaterThanOrEqual(MAIOR_USD);
  expect(v.at(-1)!, "topo não é exagerado").toBeLessThan(MAIOR_USD * 2);
  expect(t, "o maior valor não vira rótulo solto").not.toContain("US$ 397,31");
  expect(t).not.toContain("397,31");
});

test("X-2: o eixo do gráfico de tokens usa formato compacto pt-BR (mi, bi), nunca o número cru, e o topo cobre 1,6 bi", async ({ page, start }) => {
  const app = await start();
  await comMaiores(page, app);
  const t = await ticks(page, "finops-grafico-tokens");
  const v = t.map(compacto);
  degraus(v, "tokens");
  expect(v.at(-1)!, "topo >= maior valor").toBeGreaterThanOrEqual(MAIOR_TOKENS);
  expect(v.at(-1)!, "topo não é exagerado").toBeLessThan(MAIOR_TOKENS * 2);
  expect(t.join(" "), "algum tick usa mi ou bi").toMatch(/\b(mi|bi)\b/);
  for (const x of t) expect(x, "sem número cru").not.toMatch(/\d{5,}/);
});

test("X-3: com os números pequenos da fixture, os dois eixos começam em 0 e o topo cobre o maior valor da API", async ({ page, start }) => {
  const app = await start();
  const api = await app.json("/api/finops?period=mes");
  const maxUsd = Math.max(...api.buckets.map((b: any) => (b.metric.nanoUsd ?? 0) / 1e9));
  const maxTok = Math.max(...api.buckets.map((b: any) => b.metric.tokens.input + b.metric.tokens.output + (b.metric.tokens.cacheRead ?? 0) + (b.metric.tokens.cacheWriteShort ?? 0) + (b.metric.tokens.cacheWriteLong ?? 0)));
  await openFinops(page, app);
  const u = (await ticks(page, "finops-grafico-usd")).map(usd);
  expect(u[0]).toBe(0);
  expect(u.at(-1)!).toBeGreaterThanOrEqual(maxUsd);
  const k = (await ticks(page, "finops-grafico-tokens")).map(compacto);
  expect(k[0]).toBe(0);
  expect(k.at(-1)!).toBeGreaterThanOrEqual(maxTok);
});
