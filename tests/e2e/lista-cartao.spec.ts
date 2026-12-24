// F6e lista-cartao: com título e nome de projeto longos o item da lista não quebra texto em coluna estreita:
// título em 1 linha com reticências, projeto e harness em 1 linha, selos e custo à direita, data curta; ≤ 72 px a 1440.
import type { Page } from "@playwright/test";
import { expect, respostaDeLista, test, type App } from "./app";

const LONGO = "Revisar a tela de execuções e ajustar o cartão da lista para que o título muito comprido nunca quebre em várias linhas estreitas";
const SEM_ESPACO = "caminho/muito/longo/sem/espaco/para/provar/que/o/titulo/nao/quebra/letra/por/letra/em/coluna/estreita/nenhuma";
const PROJETO = "projeto-fficticio-com-nome-extremamente-comprido-para-teste-de-reticencias";

/** 30 execuções fictícias com títulos e projetos longos e os 4 selos (worker, juiz, acima de 200k, status). */
async function longas(page: Page) {
  await page.route("**/api/runs*", async (route) => {
    const resposta = await route.fetch({ url: route.request().url().split("?")[0] }).catch(() => null);
    if (!resposta) return;
    const body = await resposta.json();
    const seed = body.runs.find((r: any) => !r.child && r.kind === "main");
    const runs = Array.from({ length: 30 }, (_, i) => ({
      ...seed,
      id: seed.id + i * 1000,
      externalId: `ex-${i}`,
      label: i % 3 === 0 ? SEM_ESPACO : i % 3 === 1 ? LONGO : `Execução curta ${i}`,
      repo: i % 2 === 0 ? PROJETO : "painel",
      source: "claude-code",
      status: (["failed", "running", "done", "idle", "unknown"] as const)[i % 5],
      startedAt: new Date(Date.UTC(2026, 11, 18, 23) - i * 3_600_000).toISOString(),
      workers: 12,
      judges: 3,
      over200k: 2,
      nanoUsd: 1_234_560_000_000,
    }));
    await route.fulfill({ json: respostaDeLista(route.request().url(), body, runs) }).catch(() => {});
  });
}
const itens = (page: Page) => page.getByTestId("run-item").filter({ visible: true });
type Onde = "lista" | "zona";
/** "lista": a página Execuções (lista larga); "zona": a coluna estreita de 280 a 320 px da execução aberta, a 1440 (três zonas). */
const abrir = async (browser: any, app: App, w: number, h = 900, mock = true, onde: Onde = "lista") => {
  const page: Page = await (await browser.newContext({ colorScheme: "light", viewport: { width: w, height: h } })).newPage();
  if (mock) await longas(page);
  await page.goto(app.url("/execucoes"));
  await expect(itens(page).first()).toBeVisible();
  if (onde === "zona") {
    const id = await itens(page).first().getAttribute("data-run-id");
    await page.goto(app.url(`/?run=${id}`));
    await expect(page.locator(".zona-lista").getByTestId("run-item").first()).toBeVisible();
  }
  await page.mouse.move(0, 0);
  return page;
};
const ONDES: Onde[] = ["lista", "zona"];
/** Elementos de texto do item: título, projeto, data, custo e cada selo. */
const TEXTOS = '[data-testid="run-nome"], [data-testid="run-projeto"], [data-testid="run-data"], [data-testid="run-custo"], .badge';
/** Linhas de texto de cada elemento, medidas com Range (a altura do contêiner não diz quantas linhas há). */
const medir = (page: Page) =>
  itens(page).evaluateAll((es, sel) => es.flatMap((item) => [...item.querySelectorAll(sel)].map((e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    const linhas = new Set([...r.getClientRects()].filter((c) => c.width > 0).map((c) => Math.round(c.top))).size;
    return { id: item.getAttribute("data-run-id"), quem: (e.getAttribute("data-testid") ?? e.className) as string, linhas, largura: e.getBoundingClientRect().width, texto: (e.textContent ?? "").trim().length };
  })), TEXTOS);

for (const onde of ONDES) test(`LC-1 (${onde}): a 1440, com títulos e projetos longos, todo item tem 72 px ou menos`, async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1440, 900, true, onde);
  const alturas = await itens(page).evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().height)));
  expect(alturas.length).toBeGreaterThanOrEqual(30);
  expect(Math.max(...alturas), `maior item ${Math.max(...alturas)} px`).toBeLessThanOrEqual(72);
});

for (const onde of ONDES) test(`LC-2 (${onde}): a 1440 nenhum texto do item passa de 1 linha (Range) nem fica com menos de 48 px de largura`, async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1440, 900, true, onde);
  const m = await medir(page);
  const varias = m.filter((x) => x.linhas > 1);
  expect(varias.length, `textos com mais de 1 linha: ${JSON.stringify(varias.slice(0, 3))}`).toBe(0);
  const estreitos = m.filter((x) => x.texto > 0 && x.largura < 48);
  expect(estreitos.length, `textos com menos de 48 px: ${JSON.stringify(estreitos.slice(0, 3))}`).toBe(0);
});

for (const onde of ONDES) test(`LC-3 (${onde}): a 1440x900 pelo menos 9 itens ficam inteiros à vista`, async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1440, 900, true, onde);
  const inteiros = await itens(page).evaluateAll((es) => es.filter((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }).length);
  expect(inteiros, `${inteiros} itens inteiros à vista`).toBeGreaterThanOrEqual(9);
});

test("LC-4: o título, o projeto e a data levam o texto inteiro no title; a data é curta (dd/mm hh:mm)", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1440);
  const primeiro = itens(page).first();
  const nome = primeiro.getByTestId("run-nome");
  await expect(nome).toHaveAttribute("title", (await nome.innerText()).trim());
  const projeto = primeiro.getByTestId("run-projeto");
  await expect(projeto).toHaveAttribute("title", /\S/);
  expect(((await projeto.getAttribute("title")) ?? "").length).toBeGreaterThanOrEqual(((await projeto.innerText()) ?? "").trim().length);
  const data = primeiro.getByTestId("run-data");
  await expect(data).toHaveText(/^\d{2}\/\d{2} \d{2}:\d{2}$/);
  await expect(data).toHaveAttribute("title", /^\d{2}\/\d{2}\/\d{4}/);
});

test("LC-5: a 390 o item cabe na largura e a página não rola na horizontal", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 390, 844);
  expect(await page.evaluate(() => document.documentElement.scrollWidth), "scrollWidth").toBeLessThanOrEqual(390);
  const fora = await itens(page).evaluateAll((es) => es.filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5 || e.scrollWidth > e.clientWidth + 1).length);
  expect(fora, `${fora} itens passam da largura`).toBe(0);
});

test("LC-6 (guarda): na lista real o item continua com 72 px ou menos a 1440 e a linha toda abre a execução", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1440, 900, false);
  const alturas = await itens(page).evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().height)));
  expect(Math.max(...alturas)).toBeLessThanOrEqual(72);
  const id = await itens(page).first().getAttribute("data-run-id");
  const b = (await itens(page).first().boundingBox())!;
  await page.mouse.click(b.x + b.width * 0.3, b.y + b.height * 0.5);
  await expect(page).toHaveURL(new RegExp(`[?&]run=${id}(&|$)`));
});

test("LC-7 (guarda): na coluna estreita os selos mantêm o texto completo no nome acessível (worker, juiz, acima de 200k e status)", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1440, 900, true, "zona");
  const selos = (await page.locator(".zona-lista").getByTestId("run-item").first().getByTestId("run-selos").textContent()) ?? "";
  for (const t of [/12 WORKERS/, /3 JUÍZES/, /2 acima de 200k/, /falhou/]) expect(selos).toMatch(t);
});
