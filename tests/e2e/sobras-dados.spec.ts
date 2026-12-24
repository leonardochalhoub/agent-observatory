// F6g sobras-dados: Ingestão sem caminho absoluto, zero explicado sem repetir o rótulo, lista e cabeçalho sem borda vertical; FinOps com espaço no aviso e cinco KPIs numa fileira.
import { expect, openFinops, test } from "./app";
import { comLeitura } from "./fontes-leitura";

const COMPLETO = "~/.claude/projects/projetos-loja-aurora-vitrine/a1b2c3d4-0000-4000-8000-0000000610e8.jsonl";
const aviso = (exemplos: { arquivo: string; linha: number }[]) => ({ id: "quebrada", tipo: "quebrada" as const, nome: null, linhas: exemplos.length, desde: null, efeito: "sem-dado" as const, exemplos });

test("SD-1: o caminho sai cortado no meio, o completo fica no title e nenhum texto visível tem /home/", async ({ page, start }) => {
  const app = await start();
  await comLeitura(page, { avisos: [aviso([{ arquivo: COMPLETO, linha: 3 }, { arquivo: "fx/arquivo-1.jsonl", linha: 9 }])] });
  await page.goto(app.url("/ingestao"));
  await page.getByTestId("fontes-avisos").locator("summary").click();
  await page.getByRole("button", { name: "Ver arquivo e linha" }).click();
  const codes = page.getByTestId("fontes-exemplo").locator("code");
  await expect(codes).toHaveCount(2);
  await expect(codes.nth(0)).toHaveText("projetos-l…aurora-vitrine/a1b2c3…0610e8.jsonl:3");
  await expect(codes.nth(0)).toHaveAttribute("title", COMPLETO);
  await expect(codes.nth(1)).toHaveText("fx/arquivo-1.jsonl:9");
  await expect(codes.nth(1)).toHaveAttribute("title", "fx/arquivo-1.jsonl");
  expect(await page.evaluate(() => document.body.innerText)).not.toContain("/home/");
});

test("SD-2: sem aviso, a explicação do zero não repete o texto do rótulo", async ({ page, start }) => {
  const app = await start();
  await comLeitura(page);
  await page.goto(app.url("/ingestao"));
  const bloco = page.getByTestId("fontes-avisos");
  await expect(bloco.locator("summary")).toContainText("nenhum");
  await bloco.locator("summary").click();
  await expect(bloco.locator("p")).toHaveText("Nenhum aviso: todas as linhas lidas foram entendidas.");
  await expect(bloco.locator("p")).not.toContainText("Avisos da leitura");
});

test("SD-3: o cabeçalho das fontes é um rótulo de 12 px em cinza e nada tem borda vertical", async ({ page, start }) => {
  const app = await start();
  await comLeitura(page);
  await page.goto(app.url("/ingestao"));
  await expect(page.getByTestId("fontes-lista")).toBeVisible();
  const r = await page.getByTestId("fontes-lista").evaluate((c) => {
    const cor = (v: string) => { const e = document.createElement("i"); e.style.color = `var(${v})`; document.body.append(e); const x = getComputedStyle(e).color; e.remove(); return x; };
    const lados = (e: Element) => { const s = getComputedStyle(e); return [s.borderLeftWidth, s.borderRightWidth].map(parseFloat); };
    const cabeca = c.firstElementChild!;
    return { muted: cor("--color-muted"), px: parseFloat(getComputedStyle(cabeca).fontSize), cor: getComputedStyle(cabeca).color, linhas: [cabeca, ...c.querySelectorAll("details, summary, summary > span")].map(lados) };
  });
  expect(r.px).toBe(12);
  expect(r.cor).toBe(r.muted);
  for (const l of r.linhas) expect(l).toEqual([0, 0]);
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
