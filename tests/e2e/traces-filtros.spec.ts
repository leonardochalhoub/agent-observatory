// F15a folha 5 (traces-filtros): filtros Papel, "Só com erro" e busca na aba Traces, com pílulas, contador, URL e estado vazio. Dados sintéticos pela rota mockada.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const PAPEIS = ["supervisor", "worker", "sub-worker", "juiz", "agente"];
const TODAS = Array.from({ length: 40 }, (_, i) => ({
  id: 9100 + i, name: `Agente ${i % 7 === 0 ? "alfa" : "beta"} ${i}`, papel: PAPEIS[i % 5], especialista: i % 5 === 3 ? null : `especialista-${i}`, project: "projeto-x",
  model: "claude-sonnet-5-5", effort: "low", temperature: "1,0 · padrão fixo da API", startedAt: new Date(Date.UTC(2026, 11, 13, 12) - i * 3_600_000).toISOString(), endedAt: null,
  durationMs: 1000, tokens: 1000 + i, nanoUsd: 1_000_000, spans: 5, tools: 2, errors: i % 4 === 0 ? 1 : 0, status: "done",
}));
async function cena(page: Page, pedidos: string[] = []) {
  await page.route("**/api/traces*", (route) => {
    const url = route.request().url();
    pedidos.push(new URL(url).search);
    const q = new URL(url).searchParams;
    const papeis = q.get("papel")?.split(",");
    const texto = q.get("q")?.toLowerCase();
    const filtradas = TODAS.filter((r) => (!papeis || papeis.includes(r.papel)) && (q.get("erro") !== "1" || r.errors > 0) && (!texto || r.name.toLowerCase().includes(texto)));
    const offset = Number(q.get("offset") ?? 0);
    const limit = Number(q.get("limit") ?? 30);
    return route.fulfill({ json: { total: TODAS.length, count: filtradas.length, rows: filtradas.slice(offset, offset + limit), stats: { traces: filtradas.length, spans: 0, tokens: 0, nanoUsd: 0, durationMs: 0, tools: 0, errors: 0 } } });
  });
}
const linhas = (page: Page) => page.getByTestId("trace-linha");
const contador = (page: Page) => page.getByTestId("traces-contador");
/** A página já responde ao teclado e ao mouse: antes da primeira lista, o que se marca se perde. */
const pronta = (page: Page) => expect(contador(page)).toHaveText("30 de 40 traces", { timeout: 15_000 });

test("TF-1: a barra de filtros tem Papel, Só com erro e Buscar, cada um com rótulo visível", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces"));
  const sel = page.getByLabel("Papel", { exact: true });
  await expect(sel.locator("option")).toHaveText(["Todos os papéis", "SUPERVISOR", "WORKER", "SUB-WORKER", "JUIZ", "Agente"]);
  await expect(page.getByLabel("Só com erro", { exact: true })).not.toBeChecked();
  await expect(page.getByLabel("Buscar")).toHaveValue("");
  await expect(contador(page)).toHaveText("30 de 40 traces");
});

test("TF-2: escolher um papel pede `papel=`, põe `?papel=` na URL, mostra a pílula e o contador N de M", async ({ page, start }) => {
  const app = await start();
  const pedidos: string[] = [];
  await cena(page, pedidos);
  await page.goto(app.url("/traces"));
  await pronta(page);
  await page.getByLabel("Papel", { exact: true }).selectOption("juiz");
  await expect(linhas(page)).toHaveCount(8);
  await expect(page).toHaveURL(/\/traces\?papel=juiz$/);
  expect(pedidos.some((p) => p.includes("papel=juiz"))).toBe(true);
  await expect(page.getByTestId("trace-pilula")).toHaveText(["Papel: JUIZ"]);
  await expect(contador(page)).toHaveText("8 de 8 traces");
  for (const papel of await page.getByTestId("trace-papel").allTextContents()) expect(papel).toBe("JUIZ");
});

test("TF-3: abrir `/traces?papel=juiz&erro=1&q=beta` direto já vem filtrado, com os controles e as pílulas, e sobrevive a recarregar", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces?papel=juiz&erro=1&q=beta"));
  await expect(page.getByLabel("Papel", { exact: true })).toHaveValue("juiz");
  await expect(page.getByLabel("Só com erro", { exact: true })).toBeChecked();
  await expect(page.getByLabel("Buscar")).toHaveValue("beta");
  await expect(page.getByTestId("trace-pilula")).toHaveText(["Papel: JUIZ", "Só com erro", "Busca: beta"]);
  const n = await linhas(page).count();
  expect(n).toBeGreaterThan(0);
  await page.reload();
  await expect(linhas(page)).toHaveCount(n);
  await expect(page.getByTestId("trace-pilula")).toHaveCount(3);
});

test("TF-4: Só com erro funciona pelo teclado (Espaço) e põe `erro=1` na URL", async ({ page, start }) => {
  const app = await start();
  const pedidos: string[] = [];
  await cena(page, pedidos);
  await page.goto(app.url("/traces"));
  await pronta(page);
  await page.getByLabel("Só com erro", { exact: true }).focus();
  await page.keyboard.press("Space");
  await expect(page).toHaveURL(/\/traces\?erro=1$/);
  expect(pedidos.some((p) => p.includes("erro=1"))).toBe(true);
  await expect(contador(page)).toHaveText("10 de 10 traces");
  await page.getByLabel("Papel", { exact: true }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page).toHaveURL(/papel=supervisor/);
});

test("TF-5: a busca pede `q=`, põe `q` na URL e filtra pelo nome", async ({ page, start }) => {
  const app = await start();
  const pedidos: string[] = [];
  await cena(page, pedidos);
  await page.goto(app.url("/traces"));
  await pronta(page);
  await page.getByLabel("Buscar").fill("alfa");
  await expect(page).toHaveURL(/\/traces\?q=alfa$/);
  await expect.poll(() => pedidos.some((p) => p.includes("q=alfa"))).toBe(true);
  await expect(linhas(page)).toHaveCount(6);
  await expect(contador(page)).toHaveText("6 de 6 traces");
});

test("TF-6: remover uma pílula tira só aquele filtro; Limpar filtros tira todos e volta a `/traces`", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces?papel=juiz&erro=1"));
  await page.getByRole("button", { name: "Remover filtro Papel" }).click();
  await expect(page).toHaveURL(/\/traces\?erro=1$/);
  await expect(page.getByTestId("trace-pilula")).toHaveText(["Só com erro"]);
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page).toHaveURL(/\/traces$/);
  await expect(page.getByTestId("trace-pilula")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Limpar filtros" })).toHaveCount(0);
  await expect(contador(page)).toHaveText("30 de 40 traces");
});

test("TF-7: sem resultado o texto é `Nenhum trace para estes filtros.` com o botão Limpar filtros", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces?q=nao-existe-mesmo"));
  await expect(page.getByTestId("traces-vazio")).toHaveText(/Nenhum trace para estes filtros\./);
  await expect(contador(page)).toHaveText("0 de 0 traces");
  await page.getByTestId("traces-vazio").getByRole("button", { name: "Limpar filtros" }).click();
  await expect(linhas(page)).toHaveCount(30);
});

test("TF-8: a ordenação também vai para a URL e convive com os filtros", async ({ page, start }) => {
  const app = await start();
  const pedidos: string[] = [];
  await cena(page, pedidos);
  await page.goto(app.url("/traces?papel=worker"));
  await page.getByRole("columnheader", { name: "Tokens" }).getByRole("button").click();
  await expect(page).toHaveURL(/papel=worker/);
  await expect(page).toHaveURL(/sort=tokens/);
  await expect(page).toHaveURL(/dir=desc/);
  expect(pedidos.some((p) => p.includes("papel=worker") && p.includes("sort=tokens"))).toBe(true);
});

test("TF-9: a 390 os controles de filtro têm 44 px de altura e a página não rola de lado", async ({ browser, start }) => {
  const app = await start();
  const page = await (await browser.newContext({ colorScheme: "light", viewport: { width: 390, height: 800 } })).newPage();
  await cena(page);
  await page.goto(app.url("/traces?papel=juiz"));
  await page.getByRole("button", { name: "Filtros (1)", exact: true }).click();
  for (const alvo of [page.getByLabel("Papel", { exact: true }), page.getByLabel("Buscar"), page.locator("label", { hasText: "Só com erro" }), page.getByRole("button", { name: "Limpar filtros" }), page.getByRole("button", { name: "Remover filtro Papel" })]) {
    expect((await alvo.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("TF-10: axe sem violação de contraste com filtros ativos, nos 2 temas, a 1440 e a 390", async ({ browser, start }) => {
  const app = await start();
  for (const [tema, largura] of [["light", 1440], ["dark", 1440], ["light", 390], ["dark", 390]] as const) {
    const page = await (await browser.newContext({ colorScheme: tema, viewport: { width: largura, height: 900 } })).newPage();
    await cena(page);
    await page.goto(app.url("/traces?papel=juiz&erro=1&q=beta"));
    if (largura === 390) await page.getByRole("button", { name: "Filtros (3)", exact: true }).click();
    await expect(page.getByTestId("trace-pilula").first()).toBeVisible();
    const { violations, passes } = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(passes.length + violations.length, `${tema} ${largura}: axe avaliou texto`).toBeGreaterThan(0);
    expect(violations.map((v) => v.id), `${tema} ${largura}`).toEqual([]);
  }
});
