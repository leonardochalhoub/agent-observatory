// Tarefa 405: a 390 px o valor escrito acima das barras de custo não se atropela. Dados sintéticos.
import { expect, openFinops, test } from "./app";

const balde = (key: string, nano: number) => ({
  key,
  metric: { calls: 40, missing: 0, nanoUsd: nano, startedAt: null, endedAt: null, durationMs: 1000, agents: 1, tokens: { input: 10, output: 10, cacheWriteShort: 10, cacheWriteLong: 0, cacheRead: 10, reasoning: 0, total: 40 } },
});
const SETE = Array.from({ length: 7 }, (_, i) => balde(`2026-12-0${i + 1}`, 6_910_000_000 - i * 1_000_000));

test("F390-1: a 390 nenhum rótulo de custo bate em outro nem sai do desenho", async ({ browser, start }) => {
  const app = await start();
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
    const res = await route.fetch().catch(() => null);
    if (!res) return;
    await route.fulfill({ json: { ...(await res.json()), buckets: SETE } }).catch(() => {});
  });
  await openFinops(page, app);
  const rotulos = page.getByTestId("finops-grafico-usd").locator(".rotulo-valor");
  await expect(rotulos).toHaveCount(SETE.length);
  const m = await page.getByTestId("finops-grafico-usd").evaluate((painel) => {
    const caixas = [...painel.querySelectorAll(".rotulo-valor")].map((t) => t.getBoundingClientRect());
    const svg = painel.querySelector("svg.recharts-surface")!.getBoundingClientRect();
    return {
      batem: caixas.reduce((n, a, i) => n + caixas.slice(i + 1).filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).length, 0),
      fora: caixas.filter((c) => c.top < svg.top - 0.5 || c.right > svg.right + 0.5 || c.left < svg.left - 0.5).length,
    };
  });
  expect(m).toEqual({ batem: 0, fora: 0 });
});
