// F6b lista-densa: a linha da execução é um alvo único (clique em qualquer ponto e Enter abrem), com o título sem sublinhado em repouso, ≤ 72 px a 1440 e ≥ 9 linhas à vista a 1440x900.
import type { Page } from "@playwright/test";
import { expect, respostaDeLista, test, type App } from "./app";

/** 30 execuções fictícias, com selos de worker, juiz, acima de 200k e status, como na lista real. */
async function muitas(page: Page) {
  await page.route("**/api/runs*", async (route) => {
    // o teste pode acabar (e o servidor cair) com um pedido ainda no ar
    const resposta = await route.fetch({ url: route.request().url().split("?")[0] }).catch(() => null);
    if (!resposta) return;
    const body = await resposta.json();
    const seed = body.runs.find((r: any) => !r.child && r.kind === "main");
    const runs = Array.from({ length: 30 }, (_, i) => ({
      ...seed,
      id: seed.id + i * 1000,
      externalId: `ex-${i}`,
      label: `Execução ${String(i).padStart(2, "0")}`,
      repo: "painel",
      source: "claude-code",
      status: (["failed", "running", "done", "idle", "unknown"] as const)[i % 5],
      startedAt: new Date(Date.UTC(2026, 11, 1, 12) - i * 3_600_000).toISOString(),
      workers: 2,
      judges: 1,
      over200k: 2,
      nanoUsd: 1_234_560_000_000,
    }));
    await route.fulfill({ json: respostaDeLista(route.request().url(), body, runs) }).catch(() => {});
  });
}
const itens = (page: Page) => page.getByTestId("run-item").filter({ visible: true });
const abrir = async (browser: any, app: App, w: number, h = 900) => {
  const page: Page = await (await browser.newContext({ colorScheme: "light", viewport: { width: w, height: h } })).newPage();
  await muitas(page);
  await page.goto(app.url("/execucoes"));
  await expect(itens(page).first()).toBeVisible();
  await page.mouse.move(0, 0);
  return page;
};

test("LD-1: a 1440 cada linha tem 72 px ou menos", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1440);
  const alturas = await itens(page).evaluateAll((es) => es.map((e) => e.getBoundingClientRect().height));
  expect(alturas.length).toBeGreaterThanOrEqual(30);
  expect(Math.max(...alturas), `maior linha ${Math.max(...alturas)} px`).toBeLessThanOrEqual(72);
});

test("LD-2: a 1440x900 pelo menos 9 linhas ficam inteiras à vista", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1440, 900);
  const inteiras = await itens(page).evaluateAll((es) => es.filter((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }).length);
  expect(inteiras, `${inteiras} linhas inteiras à vista`).toBeGreaterThanOrEqual(9);
});

test("LD-3: o título não tem sublinhado em repouso nem com o foco, e a linha sublinha o título no hover", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1440);
  const linha = (i: number) => itens(page).nth(i).getByTestId("run-nome").evaluate((a) => getComputedStyle(a).textDecorationLine);
  for (let i = 0; i < 3; i++) expect(await linha(i), `repouso ${i}`).toBe("none");
  await itens(page).first().getByTestId("run-nome").focus();
  expect(await linha(0), "com foco").toBe("none");
  await page.mouse.move(0, 0);
  const caixa = (await itens(page).nth(1).boundingBox())!;
  await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  expect(await linha(1), "hover na linha").toBe("underline");
});

test("LD-4: um clique em qualquer ponto da linha (fora do custo) abre a execução, e Enter no título também", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1440);
  const id = await itens(page).nth(2).getAttribute("data-run-id");
  for (const [fx, fy] of [[0.02, 0.5], [0.3, 0.2], [0.5, 0.8], [0.45, 0.5]]) {
    await page.goto(app.url("/execucoes"));
    await expect(itens(page).nth(2)).toBeVisible();
    await page.mouse.move(0, 0);
    const b = (await itens(page).nth(2).boundingBox())!;
    await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy);
    await expect(page, `clique em ${fx},${fy}`).toHaveURL(new RegExp(`[?&]run=${id}(&|$)`));
  }
  await page.goto(app.url("/execucoes"));
  await itens(page).nth(2).getByTestId("run-nome").focus();
  await page.keyboard.press("Enter");
  await expect(page, "Enter").toHaveURL(new RegExp(`[?&]run=${id}(&|$)`));
});

test("LD-5: com o foco do teclado a linha inteira mostra anel de 2 px, e só ela", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1440);
  await page.keyboard.press("Tab"); // a última entrada passa a ser o teclado: o foco por script mostra :focus-visible
  await itens(page).first().getByTestId("run-nome").focus();
  const aneis = await itens(page).evaluateAll((es) => es.map((e) => parseFloat(getComputedStyle(e).outlineWidth) * (getComputedStyle(e).outlineStyle === "none" ? 0 : 1)));
  expect(aneis[0], "linha focada").toBeGreaterThanOrEqual(2);
  expect(aneis.slice(1).every((n) => n === 0), "só a focada").toBe(true);
});

test("LD-6: a 390 a linha segue com alvo de 44 px e o clique em qualquer ponto abre a execução", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 390);
  const nome = (await itens(page).first().getByTestId("run-nome").boundingBox())!;
  expect(nome.height).toBeGreaterThanOrEqual(44);
  const id = await itens(page).first().getAttribute("data-run-id");
  const b = (await itens(page).first().boundingBox())!;
  await page.mouse.click(b.x + b.width * 0.4, b.y + b.height * 0.7);
  await expect(page).toHaveURL(new RegExp(`[?&]run=${id}(&|$)`));
});
