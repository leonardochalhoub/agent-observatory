// F3 finops-tabelas: números à direita e em tabular-nums em todas as tabelas do FinOps.
import { abrirTabelaDeDias, expect, openFinops, test } from "./app";

const UUID = "3f2c1e9a-0b7d-4c55-9d1e-7a6b5c4d3e2f";
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const TABELAS = ["finops-dias-tabela", "finops-tabela-model", "finops-tabela-project"];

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

test("N-3: em todas as tabelas do FinOps os números ficam à direita e em tabular-nums, com o cabeçalho da coluna à direita", async ({ browser, start }) => {
  const app = await start();
  for (const mock of [false, true]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    if (mock) await mockar(page);
    await openFinops(page, app);
    await abrirTabelaDeDias(page);
    // modelo e projeto abrem a tabela pelo botão do cartão: ela vai para a faixa embaixo dos três cartões (anexo G), uma por vez
    const abre = async (id: string) => {
      await page.getByTestId(id).locator("button[aria-expanded]").click();
      return page.getByTestId("finops-faixa");
    };
    for (const id of TABELAS) {
      const sec = id === "finops-dias-tabela" ? page.getByTestId(id) : await abre(id);
      await expect(sec, id).toBeVisible();
      const r = await sec.locator("table").first().evaluate((t) => {
        const celulas = [...t.querySelectorAll("tbody td")].filter((c) => (c as HTMLTableCellElement).colSpan === 1);
        const cab = [...t.querySelectorAll("thead th")].slice(1);
        const fora = (c: Element) => {
          const num = c.querySelector("button, span, a") ?? c;
          return c.getBoundingClientRect().right - num.getBoundingClientRect().right;
        };
        return {
          n: celulas.length,
          alinha: celulas.filter((c) => !["right", "end"].includes(getComputedStyle(c).textAlign)).length,
          tab: celulas.filter((c) => !getComputedStyle(c).fontVariantNumeric.includes("tabular-nums")).length,
          afastadas: celulas.filter((c) => fora(c) > 14).length,
          cabEsq: cab.filter((h) => !["right", "end"].includes(getComputedStyle(h).textAlign)).length,
        };
      });
      expect(r.n, `${id} tem células numéricas (mock=${mock})`).toBeGreaterThan(0);
      expect(r, `${id} (mock=${mock})`).toMatchObject({ alinha: 0, tab: 0, afastadas: 0, cabEsq: 0 });
    }
    await context.close();
  }
});
