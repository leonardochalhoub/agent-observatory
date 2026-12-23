// F6g sobras-dados: Ingestão sem caminho absoluto, zero sem repetir o rótulo, tabela de problemas no estilo da Tabela; FinOps com espaço no aviso e cinco KPIs numa fileira.
import type { Page } from "@playwright/test";
import { expect, openFinops, test } from "./app";

const COMPLETO = "/home/fulano/.claude/projects/-home-fulano-orca-workspaces-agent-observatory-pollock/a1b2c3d4-0000-4000-8000-0000000610e8.jsonl";

async function ingestao(page: Page, patch: Record<string, unknown>) {
  await page.route(/\/api\/ingest/, async (route) => {
    const body = await (await route.fetch()).json();
    await route.fulfill({ json: { ...body, ...patch } }).catch(() => {});
  });
}

test("SD-1: o caminho mostra projeto/…fim.jsonl, o completo fica no title e nenhum texto visível tem /home/", async ({ page, start }) => {
  const app = await start();
  await ingestao(page, { ignored: 2, issues: [{ path: COMPLETO, line: 3, reason: "linha 3 inválida" }, { path: "fx/arquivo-1.jsonl", line: 9, reason: "linha 9 inválida" }] });
  await page.goto(app.url("/ingestao"));
  const codes = page.getByTestId("ingest-problemas").locator("tbody code");
  await expect(codes).toHaveCount(2);
  await expect(codes.nth(0)).toHaveText("agent-observatory-pollock/…0610e8.jsonl");
  await expect(codes.nth(0)).toHaveAttribute("title", COMPLETO);
  await expect(codes.nth(1)).toHaveText("fx/arquivo-1.jsonl");
  await expect(codes.nth(1)).toHaveAttribute("title", "fx/arquivo-1.jsonl");
  expect(await page.evaluate(() => document.body.innerText)).not.toContain("/home/");
});

test("SD-2: a explicação do zero não repete o texto do rótulo", async ({ page, start }) => {
  const app = await start();
  await ingestao(page, { files: 0, linesRead: 0, ignored: 0, issues: [] });
  await page.goto(app.url("/ingestao"));
  await expect(page.getByTestId("kpi-linhas")).toBeVisible();
  const r = await page.evaluate(() =>
    ["kpi-arquivos", "kpi-linhas", "kpi-ignoradas"].map((id) => {
      const c = document.querySelector(`[data-testid="${id}"]`)!;
      const rotulo = (c.querySelector("h3")?.textContent ?? "").toLowerCase();
      return { id, rotulo, texto: (c.querySelector("p")?.textContent ?? "").toLowerCase(), title: (c.getAttribute("title") ?? "").toLowerCase() };
    }));
  for (const k of r) {
    expect(k.texto.length, `${k.id} com explicação`).toBeGreaterThan(5);
    expect(k.texto, k.id).not.toContain(k.rotulo);
    expect(k.title, k.id).not.toContain(k.rotulo);
  }
  expect(r[1].texto).toBe("nada novo desde a última leitura");
});

test("SD-3: a tabela de problemas tem cabeçalho de rótulo e nenhuma borda vertical", async ({ page, start }) => {
  const app = await start();
  await ingestao(page, { ignored: 1, issues: [{ path: "fx/a.jsonl", line: 1, reason: "x" }] });
  await page.goto(app.url("/ingestao"));
  const r = await page.getByTestId("ingest-problemas").evaluate((c) => {
    const cor = (v: string) => { const e = document.createElement("i"); e.style.color = `var(${v})`; document.body.append(e); const x = getComputedStyle(e).color; e.remove(); return x; };
    const lados = (e: Element) => { const s = getComputedStyle(e); return [s.borderLeftWidth, s.borderRightWidth].map(parseFloat); };
    const th = c.querySelector("thead th")!;
    return { muted: cor("--color-muted"), th: { px: parseFloat(getComputedStyle(th).fontSize), cor: getComputedStyle(th).color, lados: lados(th) }, tds: [...c.querySelectorAll("tbody td")].map(lados) };
  });
  expect(r.th.px).toBe(12);
  expect(r.th.cor).toBe(r.muted);
  expect(r.th.lados).toEqual([0, 0]);
  for (const l of r.tds) expect(l).toEqual([0, 0]);
});

test("SD-4: o aviso do cost-state não tem ponto colado à palavra seguinte", async ({ page, start }) => {
  const app = await start({});
  await page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
    const body = await (await route.fetch()).json();
    body.quality.costState = { over: { runs: 1, usd: 0.5, tokens: 100 }, behind: { runs: 0, usd: 0 }, above: { runs: 0, usd: 0 }, rows: [{ id: "x", project: "p", models: [], usd: 0.5, tokens: 100, live: false, costState: "x.jsonl:2", transcript: null }], rowsTotal: 1 };
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  const aviso = page.locator("ul.quality li", { hasText: "cost-state" });
  await expect(aviso).toHaveCount(1);
  const texto = (await aviso.textContent()) ?? "";
  expect(texto).toContain("Claude Code.");
  expect(texto.match(/\.\p{L}/gu) ?? []).toEqual([]);
});

test("SD-5: a 1440 os cartões do topo do FinOps ficam numa fileira só, e os quatro de Mais números noutra", async ({ browser, start }) => {
  const app = await start();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await openFinops(page, app);
  await expect(page.getByTestId("finops-kpis")).toBeVisible();
  for (const [fileira, minimo] of [["finops-kpis", 2], ["finops-mais-numeros", 4]] as const) {
    const tops = await page.getByTestId(fileira).locator(".kpi").evaluateAll((l) => l.map((e) => (e as HTMLElement).offsetTop));
    expect(tops.length, fileira).toBeGreaterThanOrEqual(minimo);
    expect(new Set(tops).size, `${fileira} offsetTop: ${tops}`).toBe(1);
  }
  await context.close();
});
