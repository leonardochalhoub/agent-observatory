// F2 ingestao: 4 KPIs em cartões, tabela de problemas com 30 itens e o resto recolhido, vazio com ✓ e estados da F1.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const KPIS = [["kpi-arquivos", "Arquivos lidos"], ["kpi-linhas", "Linhas lidas"], ["kpi-ignoradas", "Linhas ignoradas"], ["kpi-ultima", "Última leitura"]] as const;

// 35 problemas inventados (sem texto de mensagem real)
const problemas = (n: number) => Array.from({ length: n }, (_, i) => ({ path: `fx/arquivo-${i + 1}.jsonl`, line: i + 1, reason: `linha ${i + 1} inválida` }));

async function comProblemas(page: Page, n: number) {
  await page.route(/\/api\/ingest/, async (route) => {
    const body = await (await route.fetch()).json();
    body.issues = problemas(n);
    body.ignored = n;
    await route.fulfill({ json: body }).catch(() => {});
  });
}

test("I-1: quatro KPIs em cartões, na ordem, com número grande e tabular, iguais aos da API", async ({ page, start }) => {
  const app = await start();
  const api = await app.json("/api/ingest");
  await page.goto(app.url("/ingestao"));
  const kpis = page.getByTestId("ingest-kpis");
  await expect(kpis).toBeVisible();
  expect(await kpis.locator('[data-testid^="kpi-"]').evaluateAll((l) => l.map((e) => e.getAttribute("data-testid")))).toEqual(KPIS.map(([id]) => id));
  for (const [id, titulo] of KPIS) {
    const c = kpis.getByTestId(id);
    await expect(c.getByRole("heading", { name: titulo }), id).toBeVisible();
    const s = await c.evaluate((e) => { const x = getComputedStyle(e); return { borda: parseFloat(x.borderTopWidth), raio: parseFloat(x.borderTopLeftRadius), pad: parseFloat(x.paddingLeft) }; });
    expect(s.borda, id).toBeGreaterThanOrEqual(1);
    expect(s.raio, id).toBe(8);
    expect(s.pad, id).toBeGreaterThanOrEqual(16);
    const dd = c.locator("dl > div > dd");
    await expect(dd, id).toHaveCount(1);
    const g = await dd.evaluate((e) => { const x = getComputedStyle(e); return { px: parseFloat(x.fontSize), nums: x.fontVariantNumeric }; });
    if (id !== "kpi-ultima") expect(g.px, id).toBeGreaterThanOrEqual(24);
    expect(g.nums, id).toContain("tabular-nums");
  }
  await expect(kpis.getByTestId("kpi-arquivos").locator("dd")).toHaveText(String(api.files));
  await expect(kpis.getByTestId("kpi-linhas").locator("dd")).toHaveText(String(api.linesRead));
  await expect(kpis.getByTestId("kpi-ignoradas").locator("dd")).toHaveText(String(api.ignored));
});

test("I-2: a tabela de problemas mostra 30 linhas e recolhe as outras num <details> fechado com a contagem; o total é a soma", async ({ page, start }) => {
  const app = await start();
  await comProblemas(page, 35);
  await page.goto(app.url("/ingestao"));
  const cartao = page.getByTestId("ingest-problemas");
  await expect(cartao).toBeVisible();
  expect(await cartao.evaluate((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius))).toBe(8);
  await expect(cartao.locator("table thead th")).toHaveText(["Arquivo", "Linha", "Motivo"]);
  const visiveis = cartao.locator("table").first().locator("tbody tr");
  await expect(visiveis).toHaveCount(30);
  const resto = cartao.locator("details");
  await expect(resto).toHaveCount(1);
  await expect(resto).not.toHaveAttribute("open", "");
  await expect(resto.locator("summary")).toHaveText("Mais 5 itens");
  await resto.locator("summary").click();
  await expect(resto.locator("tbody tr")).toHaveCount(5);
  // 30 + 5 = 35 = o KPI de linhas ignoradas
  await expect(page.getByTestId("kpi-ignoradas").locator("dd")).toHaveText("35");
  await expect(cartao).toContainText("fx/arquivo-35.jsonl");
  await expect(cartao.getByText("Nenhum problema na última leitura")).toHaveCount(0);
});

test("I-3: sem problema, o vazio diz 'Nenhum problema na última leitura' com ✓ e não há tabela", async ({ page, start }) => {
  const app = await start();
  await comProblemas(page, 0);
  await page.goto(app.url("/ingestao"));
  const cartao = page.getByTestId("ingest-problemas");
  const vazio = cartao.getByTestId("estado");
  await expect(vazio).toBeVisible();
  await expect(vazio).toHaveAttribute("data-tipo", "vazio");
  await expect(vazio).toContainText("✓");
  await expect(vazio).toContainText("Nenhum problema na última leitura");
  await expect(cartao.locator("table")).toHaveCount(0);
});

test("I-4: carregando mostra o esqueleto do Estado e erro mostra 'Tentar de novo', que recarrega", async ({ page, start }) => {
  const app = await start();
  let falhar = true;
  let solta: () => void = () => {};
  const espera = new Promise<void>((r) => (solta = r));
  await page.route(/\/api\/ingest/, async (route) => {
    await espera;
    if (falhar) await route.fulfill({ status: 500, body: "x" });
    else await route.continue();
  });
  await page.goto(app.url("/ingestao"));
  await expect(page.getByTestId("estado")).toHaveAttribute("data-tipo", "carregando");
  await expect(page.getByTestId("esqueleto").first()).toBeVisible();
  solta();
  await expect(page.getByTestId("estado")).toHaveAttribute("data-tipo", "erro");
  falhar = false;
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByTestId("ingest-kpis")).toBeVisible();
});

test("I-5: com problemas, o cartão passa o axe e tem alvos de 44 px a 390, nos dois temas, sem rolagem horizontal", async ({ browser, start }) => {
  const app = await start();
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  for (const scheme of ["light", "dark"] as const) {
    for (const w of [1440, 390]) {
      const context = await browser.newContext({ colorScheme: scheme, viewport: { width: w, height: 900 } });
      const page = await context.newPage();
      await comProblemas(page, 35);
      await page.goto(app.url("/ingestao"));
      await expect(page.getByTestId("ingest-problemas")).toBeVisible();
      for (const bloco of ['[data-testid="ingest-kpis"]', '[data-testid="ingest-problemas"]']) {
        const { violations, passes } = await new AxeBuilder({ page }).include(bloco).withRules(["color-contrast"]).analyze();
        expect(passes.length + violations.length, `${scheme} ${w} ${bloco}`).toBeGreaterThan(0);
        expect(violations.flatMap((v) => v.nodes.map((n) => n.html)), `${scheme} ${w} ${bloco}`).toEqual([]);
        const piso = w === 390 ? 44 : 24;
        const pequenos = await page.evaluate(([b, min]) => [...document.querySelectorAll(`${b} :is(button:not(.num), summary, a[href])`)].map((e) => ({ id: e.outerHTML.slice(0, 50), r: e.getBoundingClientRect() })).filter((x) => x.r.width < (min as number) - 0.5 || x.r.height < (min as number) - 0.5).map((x) => `${x.id} ${Math.round(x.r.width)}x${Math.round(x.r.height)}`), [bloco, piso] as const);
        expect(pequenos, `${scheme} ${w} ${bloco} alvos`).toEqual([]);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${scheme} ${w} largura`).toBe(true);
      await context.close();
    }
  }
});
