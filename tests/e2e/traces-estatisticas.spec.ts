// F15a folha 6 (traces-estatisticas): bloco "Recorte atual" no topo da aba Traces, com 6 cartões que acompanham o filtro. Dados sintéticos pela rota mockada.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { formatDuration } from "../../src/lib/period";
import { expect, test } from "./app";

const GERAL = { traces: 40, spans: 1234, tokens: 9_703_441_675, nanoUsd: 2_610_406_375_635, durationMs: 90_061_000, tools: 200, errors: 10 };
const JUIZ = { traces: 8, spans: 40, tokens: 8000, nanoUsd: 8_000_000, durationMs: 8000, tools: 0, errors: 0 };
const linha = (i: number) => ({
  id: 9200 + i, name: `Agente ${i}`, papel: i % 5 === 3 ? "juiz" : "worker", especialista: null, project: "p", model: "claude-sonnet-5-5", effort: "low", temperature: "1,0 · padrão fixo da API",
  startedAt: new Date(Date.UTC(2026, 11, 13, 12) - i * 3_600_000).toISOString(), endedAt: null, durationMs: 1000, tokens: 10, nanoUsd: 1000, spans: 3, tools: 1, errors: 0, status: "done",
});
async function cena(page: Page, pedidos: string[] = []) {
  await page.route("**/api/traces*", (route) => {
    const q = new URL(route.request().url()).searchParams;
    pedidos.push(q.toString());
    const juiz = q.get("papel") === "juiz";
    const n = juiz ? JUIZ.traces : GERAL.traces;
    return route.fulfill({ json: { total: GERAL.traces, count: n, rows: Array.from({ length: Math.min(n, 30) }, (_, i) => linha(i)), stats: juiz ? JUIZ : GERAL } });
  });
}
const stat = (page: Page, nome: string) => page.getByTestId(`stat-${nome}`);

test("TE-1: a região Estatísticas tem o título `Recorte atual` e 6 cartões com rótulo e valor", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces"));
  const regiao = page.getByRole("region", { name: "Estatísticas" });
  await expect(regiao.getByRole("heading", { name: "Recorte atual" })).toBeVisible();
  await expect(regiao.getByTestId("trace-stat")).toHaveText([/^Traces\s*40$/, /^Spans\s*1\.234$/, /^Tokens\s*9,7\sbi$/, /^Custo\s*≈ US\$ 2\.610,41$/, /^Tempo total\s*/, /^Taxa de erro\s*5%$/]);
});

test("TE-2: cada cartão traz o valor certo: tokens com o número completo no title, tempo e taxa de erro calculados dos totais", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces"));
  await expect(stat(page, "traces")).toHaveText("40");
  await expect(stat(page, "tokens")).toHaveAttribute("title", "9.703.441.675");
  await expect(stat(page, "tempo")).toHaveText(formatDuration(GERAL.durationMs));
  await expect(stat(page, "erro")).toHaveText(/^5%$/);
  // o cartão Traces é o mesmo número que o contador da lista
  await expect(page.getByTestId("traces-contador")).toHaveText("30 de 40 traces");
});

test("TE-3: os cartões acompanham o filtro; sem ferramenta a taxa de erro diz `sem dado`", async ({ page, start }) => {
  const app = await start();
  const pedidos: string[] = [];
  await cena(page, pedidos);
  await page.goto(app.url("/traces"));
  // a escolha feita antes de a tela ficar pronta se perde
  await expect(stat(page, "traces")).toHaveText("40");
  await page.getByLabel("Papel", { exact: true }).selectOption("juiz");
  await expect(stat(page, "traces")).toHaveText("8");
  await expect(stat(page, "spans")).toHaveText("40");
  await expect(stat(page, "erro")).toHaveText("sem dado");
  await expect(page.getByTestId("traces-contador")).toHaveText("8 de 8 traces");
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(stat(page, "traces")).toHaveText("40");
});

test("TE-4: a 1440 os 6 cartões ficam numa linha, com a mesma altura", async ({ browser, start }) => {
  const app = await start();
  const page = await (await browser.newContext({ colorScheme: "light", viewport: { width: 1440, height: 900 } })).newPage();
  await cena(page);
  await page.goto(app.url("/traces"));
  await expect(page.getByTestId("trace-stat")).toHaveCount(6);
  const caixas = await page.getByTestId("trace-stat").evaluateAll((es) => es.map((e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height) }; }));
  expect(new Set(caixas.map((c) => c.top)).size, "uma linha só").toBe(1);
  expect(Math.max(...caixas.map((c) => c.h)) - Math.min(...caixas.map((c) => c.h)), "mesma altura").toBeLessThanOrEqual(1);
});

test("TE-5: a 390 os cartões ficam em 2 colunas e a página não rola de lado", async ({ browser, start }) => {
  const app = await start();
  const page = await (await browser.newContext({ colorScheme: "light", viewport: { width: 390, height: 800 } })).newPage();
  await cena(page);
  await page.goto(app.url("/traces"));
  await expect(page.getByTestId("trace-stat")).toHaveCount(6);
  const esquerdas = await page.getByTestId("trace-stat").evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().left)));
  expect(new Set(esquerdas).size, "2 colunas").toBe(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("TE-6: axe sem violação de contraste no bloco, nos 2 temas, a 1440 e a 390", async ({ browser, start }) => {
  const app = await start();
  for (const [tema, largura] of [["light", 1440], ["dark", 1440], ["light", 390], ["dark", 390]] as const) {
    const page = await (await browser.newContext({ colorScheme: tema, viewport: { width: largura, height: 900 } })).newPage();
    await cena(page);
    await page.goto(app.url("/traces"));
    await expect(page.getByTestId("trace-stat").first()).toBeVisible();
    const { violations, passes } = await new AxeBuilder({ page }).include('[aria-label="Estatísticas"]').withRules(["color-contrast"]).analyze();
    expect(passes.length + violations.length, `${tema} ${largura}: axe avaliou texto`).toBeGreaterThan(0);
    expect(violations.map((v) => v.id), `${tema} ${largura}`).toEqual([]);
  }
});
