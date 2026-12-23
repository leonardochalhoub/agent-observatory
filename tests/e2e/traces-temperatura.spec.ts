// F15a folha 7 (traces-temperatura): a temperatura de cada trace fica sempre visível, na linha e no cartão. Dados sintéticos pela rota mockada.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const TEMPS = ["1,0 · padrão fixo da API", "padrão do provedor · não ajustável no Codex", "não registrado"];
const linha = (i: number) => ({
  id: 9300 + i, name: `Agente ${i}`, papel: "worker", especialista: null, project: "p", model: "claude-sonnet-5-5", effort: "low", temperature: TEMPS[i],
  startedAt: new Date(Date.UTC(2026, 11, 13, 12) - i * 3_600_000).toISOString(), endedAt: null, durationMs: 1000, tokens: 10, nanoUsd: 1000, spans: 3, tools: 1, errors: 0, status: "done",
});
async function cena(page: Page) {
  await page.route("**/api/traces*", (route) =>
    route.fulfill({ json: { total: 3, count: 3, rows: [0, 1, 2].map(linha), stats: { traces: 3, spans: 9, tokens: 30, nanoUsd: 3000, durationMs: 3000, tools: 3, errors: 0 } } }),
  );
}

test("TTP-1: cada linha da tabela mostra a temperatura na célula de modelo, com o texto inteiro no title, inclusive `não registrado`", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces"));
  const linhas = page.getByTestId("trace-linha");
  for (const [i, t] of TEMPS.entries()) {
    const celula = linhas.nth(i).getByTestId("trace-temperatura");
    await expect(celula).toHaveText(`temperatura: ${t.split(" · ")[0]}`);
    await expect(celula).toHaveAttribute("title", `temperatura: ${t}`);
  }
  await expect(linhas.nth(0)).toContainText("Sonnet 5.5 · low");
});

test("TTP-2: a 390 cada cartão mostra a temperatura", async ({ browser, start }) => {
  const app = await start();
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await cena(page);
  await page.goto(app.url("/traces"));
  const cartoes = page.getByTestId("trace-cartao");
  for (const [i, t] of TEMPS.entries()) await expect(cartoes.nth(i).getByTestId("trace-temperatura")).toHaveText(`temperatura: ${t}`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
