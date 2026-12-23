// F3 finops-nomes (tela): "Últimas operações" mostra o nome legível (nunca UUID); "Por projeto" mostra o grupo.
import { expect, openFinops, test } from "./app";

const UUID = "3f2c1e9a-0b7d-4c55-9d1e-7a6b5c4d3e2f";
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;


/** Respostas da API como a F3 as devolve: name em cada agente, grupos em byProject; números enormes. */
async function mockar(page: import("@playwright/test").Page, quantos = 40) {
  await page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
    const body = await (await route.fetch()).json();
    const base = body.byAgent[0]?.metric ?? body.total;
    const grande = (m: any) => ({ ...m, calls: 987_654_321, nanoUsd: 123_456_789_012_000, tokens: { ...m.tokens, input: 98_765_432_101, output: 12_345_678_901, cacheRead: 7_654_321_098_765, total: 7_765_432_109_000 } });
    body.byAgent = Array.from({ length: quantos }, (_, i) => ({ key: i === 0 ? UUID : `agente-${i}`, name: i === 0 ? "Revisar o login do painel" : `Agente de teste número ${i}`, metric: grande(base) }));
    body.byProject = [
      { key: "cópia temporária", metric: grande(base) },
      ...Array.from({ length: quantos }, (_, i) => ({ key: `projeto-${i}`, metric: grande(base) })),
    ];
    await route.fulfill({ json: body }).catch(() => {});
  });
}

test("T-1: Últimas operações mostra o título legível, e o UUID do agente não aparece nem no nome nem nas dicas", async ({ page, start }) => {
  const app = await start();
  await page.route(/more=operacoes/, (route) => route.fulfill({ json: { rows: [{ id: 1, agente: UUID, titulo: "Revisar o login do painel", quando: "2026-12-10T15:00:00.000Z", projeto: "loja", papel: "worker", modelos: ["claude-sonnet-5-5"], cobranca: "subscription", tokens: 1000, nanoUsd: 1e9, missing: 0, calls: 1 }] } }));
  await openFinops(page, app);
  const sec = page.getByTestId("finops-operacoes");
  await expect(sec.locator("tbody th a")).toHaveText("Revisar o login do painel");
  expect(await sec.innerText(), "sem UUID no card").not.toMatch(UUID_RE);
  expect(await sec.locator("[title]").evaluateAll((l) => l.map((e) => (e as HTMLElement).title).join(" ")), "sem UUID nas dicas").not.toMatch(UUID_RE);
});

test("T-2: a tabela Por projeto mostra o grupo e os nomes curtos, sem pasta temporária, e não estoura a largura a 390 e a 1440 px", async ({ browser, start }) => {
  const app = await start();
  for (const w of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width: w, height: 900 } });
    const page = await context.newPage();
    await mockar(page);
    await openFinops(page, app);
    const sec = page.getByTestId("finops-tabela-project");
    await expect(sec).toContainText("cópia temporária");
    expect(await sec.innerText()).not.toMatch(/cvg-wt|cvg-judge/);
    const m = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, janela: window.innerWidth }));
    expect(m.doc, `${w} página não rola na horizontal`).toBeLessThanOrEqual(m.janela);
    await context.close();
  }
});
