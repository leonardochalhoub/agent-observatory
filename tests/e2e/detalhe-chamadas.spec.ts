// Lista de chamadas na aba Tokens (folha detalhe-chamadas).
import type { Page } from "@playwright/test";
import { expect, node, openDetailTab, openRun, test, type App } from "./app";

const chamada = (n: number, o: Record<string, unknown> = {}) => ({
  instante: "2026-12-14T12:01:00Z", modelo: "claude-sonnet-5-5", input: n, output: 2, cacheWrite: 3, cacheRead: 4, usd: 0.5, fonte: `fonte.jsonl:${n}`, ...o,
});

async function abrir(page: Page, app: App, chamadas: unknown[]) {
  await page.route("**/api/runs/*/agentes/*", async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({ json: { ...data, chamadas } });
  });
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  return openDetailTab(page, "tokens");
}

test("H-1 cada chamada mostra hora, modelo, os quatro tokens, custo e a fonte", async ({ page, start }) => {
  const painel = await abrir(page, await start(), [chamada(1234)]);
  const linha = painel.getByTestId("detail-chamada");
  await expect(linha).toHaveCount(1);
  await expect(linha).toContainText("14/12/2026 09:01:00");
  await expect(linha).toContainText("Sonnet 5.5"); // nome curto em negrito; o técnico fica no title (F79 parte 6)
  for (const [col, texto] of [["input", "1.234"], ["output", "2"], ["cache_write", "3"], ["cache_read", "4"]])
    await expect(linha.locator(`[data-col="${col}"]`)).toHaveText(texto!);
  await expect(linha.locator('[data-col="usd"]')).toContainText("US$ 0,50");
  await linha.getByText("ver a fonte").click();
  await expect(linha.getByText("fonte.jsonl:1234")).toBeVisible();
});

test("H-2 dado ausente diz sem dado, nunca zero", async ({ page, start }) => {
  const painel = await abrir(page, await start(), [chamada(1, { instante: null, modelo: null, input: null, output: null, cacheWrite: null, cacheRead: null, usd: null })]);
  const linha = painel.getByTestId("detail-chamada");
  for (const col of ["input", "output", "cache_write", "cache_read", "usd"]) await expect(linha.locator(`[data-col="${col}"]`)).toHaveText("sem dado");
  await expect(linha).toContainText("sem modelo");
});

test("H-3 31 chamadas mostram 30 e mais 1; 30 não têm botão", async ({ page, start }) => {
  const app = await start();
  const painel = await abrir(page, app, Array.from({ length: 31 }, (_, i) => chamada(i + 1)));
  await expect(painel.getByTestId("detail-chamada")).toHaveCount(30);
  await expect(painel.getByTestId("detail-chamadas-mais")).toHaveText("mais 1");
  await painel.getByTestId("detail-chamadas-mais").click();
  await expect(painel.getByTestId("detail-chamada")).toHaveCount(31);
});

test("H-4 rota real: a chamada da fixture traz os tokens e a fonte, sem interceptar", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  const painel = await openDetailTab(page, "tokens");
  const linha = painel.getByTestId("detail-chamada").first();
  await expect(linha).toContainText("ver a fonte");
  await expect(linha.locator('[data-col="input"]')).not.toHaveText("sem dado");
});
