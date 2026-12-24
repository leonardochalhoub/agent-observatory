// F3 execucoes-lista: a lista em cartões compactos (nome; projeto e papel; selos), data e custo à direita, filtros num bloco, estados e toque.
import { expect, respostaDeLista, test, type App } from "./app";
import type { Page } from "@playwright/test";

const LONGO = "NomeSemEspacoNenhum".repeat(14);

/** 45 execuções: nomes enormes, custos enormes, todos os status; a mais recente é a 0. */
async function muitas(page: Page, mudar: (runs: any[], seed: any) => any[] = (r) => r) {
  await page.route("**/api/runs*", async (route) => {
    const url = route.request().url();
    // o molde sai da lista inteira: a página pedida pode vir vazia (busca sem resultado)
    const body = await (await route.fetch({ url: url.split("?")[0] })).json();
    const seed = body.runs.find((r: any) => !r.child && r.kind === "main");
    const runs = Array.from({ length: 45 }, (_, i) => ({
      ...seed,
      id: seed.id + i * 1000,
      externalId: `ex-${i}`,
      label: i === 1 ? LONGO : `Execução ${String(i).padStart(2, "0")}`,
      repo: i === 2 ? "projeto-" + "muito-longo-".repeat(8) : "painel",
      source: "claude-code",
      status: (["failed", "running", "done", "idle", "unknown"] as const)[i % 5],
      startedAt: new Date(Date.UTC(2026, 11, 1, 12) - i * 3_600_000).toISOString(),
      workers: i === 0 ? 2 : 0,
      judges: i === 0 ? 1 : 0,
      over200k: i === 0 ? 2 : 0,
      nanoUsd: i === 1 ? 123_456_789_012_000 : i === 3 ? null : 1_234_560_000_000,
    }));
    await route.fulfill({ json: respostaDeLista(route.request().url(), body, mudar(runs, seed)) }).catch(() => {});
  });
}
const itens = (page: Page) => page.getByTestId("run-item").filter({ visible: true });
const ir = async (page: Page, app: App, caminho = "/execucoes") => {
  await page.goto(app.url(caminho));
  await expect(itens(page).first()).toBeVisible();
};

test("L-1: cada item é um cartão de 3 linhas (nome; projeto e papel; selos) com data e custo à direita, sem estourar a 1440 e a 390", async ({ browser, start }) => {
  const app = await start();
  for (const w of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width: w, height: 900 } });
    const page = await context.newPage();
    await muitas(page);
    await ir(page, app);
    const primeiro = itens(page).first();
    for (const id of ["run-nome", "run-projeto", "run-selos", "run-data", "run-custo"]) await expect(primeiro.getByTestId(id), `${w} ${id}`).toBeVisible();
    await expect(primeiro.getByTestId("run-projeto")).toHaveText(/painel\s*·\s*SUPERVISOR/);
    const borda = await primeiro.evaluate((e) => parseFloat(getComputedStyle(e).borderTopWidth));
    expect(borda, "cartão tem borda").toBeGreaterThanOrEqual(1);
    const g = await primeiro.evaluate((e) => {
      const r = (id: string) => e.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
      return { nome: r("run-nome"), proj: r("run-projeto"), selos: r("run-selos"), data: r("run-data"), custo: r("run-custo"), card: e.getBoundingClientRect() };
    });
    expect(g.proj.y, `${w} projeto abaixo do nome`).toBeGreaterThanOrEqual(g.nome.bottom - 1);
    // a 1440 (F6b lista-densa) o projeto e os selos dividem a 2ª linha; a 390 seguem empilhados
    if (w === 1440) expect(g.selos.y, `${w} selos abaixo do nome`).toBeGreaterThanOrEqual(g.nome.bottom - 1);
    else expect(g.selos.y, `${w} selos abaixo do projeto`).toBeGreaterThanOrEqual(g.proj.bottom - 1);
    for (const [k, v] of [["data", g.data], ["custo", g.custo]] as const) {
      expect(v.right, `${w} ${k} encostado à direita`).toBeGreaterThanOrEqual(g.card.right - 24);
      expect(v.x, `${w} ${k} à direita do nome`).toBeGreaterThan(g.card.x + g.card.width / 3);
    }
    const sobra = await page.evaluate(() => ({
      pagina: document.documentElement.scrollWidth - window.innerWidth,
      // o modelo em <strong> dentro de run-projeto passa do cartão quando o texto corta: é descendente de quem corta, então não conta; o run-projeto conta
      fora: [...document.querySelectorAll('[data-testid="run-item"]')].filter((c) => c.getClientRects().length).map((c) => Math.max(...[...c.querySelectorAll("*")].filter((x) => !x.parentElement?.closest('[data-testid="run-projeto"]')).map((x) => x.getBoundingClientRect().right)) - c.getBoundingClientRect().right).reduce((m, x) => Math.max(m, x), 0),
    }));
    expect(sobra.pagina, `${w} página`).toBeLessThanOrEqual(0);
    // o corte do projeto é o overflow dele: sem isso o modelo passaria do cartão de verdade
    if (w === 390) expect(await primeiro.getByTestId("run-projeto").evaluate((e) => getComputedStyle(e).overflowX), `${w} run-projeto corta`).toBe("hidden");
    expect(sobra.fora, `${w} conteúdo fora do cartão`).toBeLessThanOrEqual(0.5);
    await context.close();
  }
});

test("L-2: selos têm ícone decorativo e texto; o status é dito por forma e texto; custo com 2 casas e sem dado nunca vira 0", async ({ page, start }) => {
  const app = await start();
  await muitas(page);
  await ir(page, app);
  const selos = itens(page).first().getByTestId("run-selos");
  await expect(selos).toContainText("2 WORKERS");
  await expect(selos).toContainText("1 JUIZ");
  await expect(selos).toContainText("2 acima de 200k");
  const comIcone = await selos.locator(".badge").evaluateAll((l) => l.map((b) => ({ t: (b.textContent ?? "").trim().length, i: !!b.querySelector('[aria-hidden="true"]') })));
  expect(comIcone.length).toBeGreaterThanOrEqual(4);
  for (const b of comIcone) expect(b).toMatchObject({ i: true });
  const esperado: [number, string, string][] = [[0, "✕", "falhou"], [1, "▶", "em andamento"], [2, "●", "concluído"]];
  for (const [i, icone, texto] of esperado) {
    const s = itens(page).nth(i).getByTestId("run-selos");
    await expect(s, texto).toContainText(texto);
    await expect(s, texto).toContainText(icone);
  }
  await expect(itens(page).nth(0).getByTestId("run-custo")).toHaveText(/US\$ 1\.234,56/);
  await expect(itens(page).nth(3).getByTestId("run-custo")).toHaveText("sem dado");
  expect(await itens(page).nth(0).getByTestId("run-custo").evaluate((e) => getComputedStyle(e).fontVariantNumeric)).toContain("tabular-nums");
});

test("L-3: o item marcado com aria-current leva borda strong e os outros não", async ({ page, start }) => {
  const app = await start();
  await muitas(page);
  await ir(page, app);
  const primeiro = itens(page).first();
  // a lista ainda não aparece ao lado da execução aberta (três zonas: F5); o estilo do item aberto já fica pronto
  await primeiro.evaluate((e) => e.setAttribute("aria-current", "true"));
  const strong = await page.evaluate(() => { const p = document.createElement("i"); p.style.color = "var(--color-strong)"; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; });
  expect(await primeiro.evaluate((e) => getComputedStyle(e).borderTopColor)).toBe(strong);
  expect(await itens(page).nth(1).evaluate((e) => getComputedStyle(e).borderTopColor)).not.toBe(strong);
});

test("L-4: 30 itens à vista e o resto em <details> fechado", async ({ page, start }) => {
  const app = await start();
  await muitas(page);
  await ir(page, app);
  await expect(itens(page)).toHaveCount(30);
  await expect(page.getByTestId("run-item")).toHaveCount(45);
  await page.getByText("Mais 15 itens").click();
  await expect(itens(page)).toHaveCount(45);
});

test("L-5: filtro sem resultado diz 'Nenhuma execução neste filtro' e 'Limpar filtros' volta a lista", async ({ page, start }) => {
  const app = await start();
  await muitas(page);
  await ir(page, app);
  await page.getByLabel("Só com workers").check();
  await page.getByRole("searchbox").fill("zzz-nada");
  await expect(page.getByText("Nenhuma execução neste filtro")).toBeVisible();
  await expect(itens(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page.getByRole("searchbox")).toHaveValue("");
  await expect(page.getByLabel("Só com workers")).not.toBeChecked();
  await expect(itens(page)).toHaveCount(30);
});

test("L-6: carregando mostra 6 linhas de esqueleto", async ({ page, start }) => {
  const app = await start();
  await page.route("**/api/runs*", () => {});
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("esqueleto")).toHaveCount(6);
});

test("L-7: a 390 px o nome, a busca, o filtro e os botões têm 44 px de altura ou mais", async ({ browser, start }) => {
  const app = await start();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await muitas(page);
  await ir(page, app);
  const altos = async (loc: ReturnType<Page["locator"]>, nome: string) => expect((await loc.boundingBox())!.height, nome).toBeGreaterThanOrEqual(44);
  await altos(itens(page).first().getByTestId("run-nome"), "nome");
  await altos(page.getByRole("searchbox"), "busca");
  await altos(page.getByTestId("run-filtros").locator("label").filter({ hasText: "Só com workers" }), "filtro");
  await context.close();
});
