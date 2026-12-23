// F3 execucao-cabecalho: o cabeçalho da execução num cartão (título, projeto, tempo, contagem, total, voltar e abas).
import { expect, test, type App } from "./app";
import type { Page } from "@playwright/test";

const LONGO = "TituloSemEspacoNenhum".repeat(10);
/** Pedido da execução aberta: /api/runs com id (e limit). */
const daExecucao = (u: URL) => u.pathname === "/api/runs" && u.searchParams.has("id");
const cartao = (page: Page) => page.getByTestId("run-cabecalho");

async function ir(page: Page, app: App) {
  await page.goto(app.url(`/?run=${app.runId("sup-main")}`));
  await expect(cartao(page)).toContainText("supervisor");
}

test("H-1: o cartão traz título, projeto, tempo, '1 supervisor · N workers · N juízes', total de tokens e equivalente", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("sup-main");
  const r = (await app.json("/api/runs")).runs.find((x: any) => x.id === id);
  const tree = await app.json(`/api/runs/${id}/tree`);
  await ir(page, app);
  const c = cartao(page);
  await expect(c.getByTestId("cab-titulo")).toHaveText(r.label);
  await expect(c.getByTestId("cab-projeto")).toContainText(r.repo);
  await expect(c.getByTestId("cab-tempo")).toContainText(/\d{2}\/\d{2}\/\d{4}/);
  const um = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`;
  await expect(c.getByTestId("cab-contagem")).toHaveText(`1 supervisor · ${um(r.workers, "worker", "workers")} · ${um(r.judges, "juiz", "juízes")}`);
  await expect(c.getByTestId("cab-total")).toContainText(`${tree.total.tokens.total.toLocaleString("pt-BR")} tokens`);
  await expect(c.getByTestId("cab-total")).toContainText(`US$ ${(tree.total.nanoUsd / 1e9).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  expect(await c.evaluate((e) => ({ r: parseFloat(getComputedStyle(e).borderTopLeftRadius), b: parseFloat(getComputedStyle(e).borderTopWidth) }))).toEqual({ r: 8, b: 1 });
});

test("H-2: '← Execuções' é um botão ghost dentro do cartão e volta para a lista", async ({ page, start }) => {
  const app = await start();
  await ir(page, app);
  const voltar = cartao(page).getByRole("link", { name: "← Execuções" });
  await expect(voltar).toBeVisible();
  const s = await voltar.evaluate((e) => ({ fundo: getComputedStyle(e).backgroundColor, sub: getComputedStyle(e).textDecorationLine, h: e.getBoundingClientRect().height }));
  expect(s.fundo).toBe("rgba(0, 0, 0, 0)");
  expect(s.sub).toBe("none");
  expect(s.h).toBeGreaterThanOrEqual(24);
  await voltar.click();
  await expect(page).toHaveURL(/\/execucoes$/);
});

test("H-3: as abas ficam no cartão como um grupo de botões com a atual marcada, e as setas continuam trocando", async ({ page, start }) => {
  const app = await start();
  await ir(page, app);
  const lista = cartao(page).getByRole("tablist", { name: "Detalhe da execução" });
  const abas = lista.getByRole("tab");
  await expect(abas).toHaveText(["Arquitetura", "Linha do tempo", "Tabela"]);
  const fundo = (i: number) => abas.nth(i).evaluate((e) => getComputedStyle(e).backgroundColor);
  await expect(abas.nth(0)).toHaveAttribute("aria-selected", "true");
  expect(await fundo(0)).not.toBe(await fundo(1));
  await abas.nth(0).focus();
  await page.keyboard.press("ArrowRight");
  await expect(abas.nth(1)).toHaveAttribute("aria-selected", "true");
  expect(await fundo(1)).not.toBe(await fundo(0));
  await expect(page.locator("#painel-linha")).toBeVisible();
});

test("H-4: título e projeto sem espaço e totais enormes não passam da borda do cartão a 390 e a 1440 px", async ({ browser, start }) => {
  const app = await start();
  const id = app.runId("sup-main");
  for (const w of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width: w, height: 900 } });
    const page = await context.newPage();
    // F5e: a execução aberta pede /api/runs?id=N&limit=1 (antes a lista inteira)
    await page.route(daExecucao, async (route) => {
      const body = await (await route.fetch()).json();
      for (const r of body.runs) if (r.id === id) Object.assign(r, { label: LONGO, repo: LONGO, workers: 999_999, judges: 123_456 });
      await route.fulfill({ json: body }).catch(() => {});
    });
    await page.route(`**/api/runs/${id}/tree`, async (route) => {
      const body = await (await route.fetch()).json();
      body.total.tokens.total = 9_876_543_210_987;
      body.total.nanoUsd = 123_456_789_012_000;
      await route.fulfill({ json: body }).catch(() => {});
    });
    await ir(page, app);
    await expect(cartao(page)).toContainText("9.876.543.210.987");
    const m = await cartao(page).evaluate((c) => ({ direita: c.getBoundingClientRect().right, janela: window.innerWidth, fora: Math.max(...[...c.querySelectorAll("*")].map((e) => e.getBoundingClientRect().right)) - c.getBoundingClientRect().right }));
    expect(m.direita, `${w} cartão dentro da janela`).toBeLessThanOrEqual(m.janela);
    expect(m.fora, `${w} conteúdo fora do cartão`).toBeLessThanOrEqual(0.5);
    await context.close();
  }
});

test("H-5: enquanto carrega há esqueleto; erro mostra Tentar de novo; execução inexistente não mostra título", async ({ page, start }) => {
  const app = await start();
  await page.route(daExecucao, () => {});
  await page.goto(app.url(`/?run=${app.runId("sup-main")}`));
  await expect(page.locator(".zona-centro").getByTestId("estado").filter({ has: page.getByTestId("esqueleto") }).first()).toBeVisible();
  await page.unroute(daExecucao);
  await page.goto(app.url("/?run=999999"));
  await expect(page.getByText("Execução não encontrada.")).toBeVisible();
  await expect(page.getByTestId("cab-titulo")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "← Execuções" })).toBeVisible();
});

test("H-6: a 390 px o voltar e as abas têm 44 px de altura ou mais", async ({ browser, start }) => {
  const app = await start();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await ir(page, app);
  for (const loc of [cartao(page).getByRole("link", { name: "← Execuções" }), ...(await cartao(page).getByRole("tab").all())])
    expect((await loc.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await context.close();
});

test("H-7: o total e o equivalente do cabeçalho apontam a fonte; numa execução de um nó só o total não se repete", async ({ page, start }) => {
  const app = await start();
  await ir(page, app);
  const numeros = cartao(page).getByTestId("cab-total").locator("button[data-metric]");
  await expect(numeros).toHaveCount(2);
  await numeros.last().click();
  await expect(page.getByTestId("provenance")).toContainText(/:\d+/);
  await page.goto(app.url(`/?run=${app.runId("solo-main")}`));
  // conversa sem delegação: a contagem diz o papel verdadeiro, não "1 supervisor"
  await expect(cartao(page)).toContainText("1 agente");
  await expect(cartao(page).getByTestId("cab-total")).toHaveCount(0);
});
