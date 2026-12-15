// F3 finops-nomes (tela): "Por agente" mostra o nome legível (nunca UUID); "Por projeto" mostra o grupo.
import { expect, openFinops, test } from "./app";

const UUID = "3f2c1e9a-0b7d-4c55-9d1e-7a6b5c4d3e2f";
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;


/** Respostas da API como a F3 as devolve: name em cada agente, grupos em byProject; números enormes. */
async function mockar(page: import("@playwright/test").Page, quantos = 40) {
  await page.route(/\/api\/finops\?/, async (route) => {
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

test("T-1: a tabela Por agente mostra o nome legível e nunca o UUID, com a hora que a API mandar", async ({ page, start }) => {
  const app = await start();
  await mockar(page);
  await openFinops(page, app);
  const sec = page.getByTestId("finops-tabela-agent");
  await expect(sec).toContainText("Revisar o login do painel");
  await expect(sec).toContainText("Agente de teste número 1");
  expect(await sec.innerText(), "sem UUID na tabela").not.toMatch(UUID_RE);
  expect(await sec.locator("tbody th").first().innerText()).toBe("Revisar o login do painel");
  // a regra de 30 itens continua: o resto fica em <details>
  expect(await sec.locator("tbody tr:visible").count()).toBeLessThanOrEqual(30);
  await expect(sec.locator("details summary")).toContainText(/Mais \d+ itens?/);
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
