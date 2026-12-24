import type { Page } from "@playwright/test";
import { expect, test } from "./app";

// segura a resposta até soltar(), para ver o estado de carregamento
const segura = async (page: Page, glob: string) => {
  let solta: () => void = () => {};
  const espera = new Promise<void>((r) => (solta = r));
  await page.route(glob, async (route) => {
    await espera;
    await route.continue();
  });
  return solta;
};
const estado = (page: Page, tipo: string) => page.locator(`[data-testid="estado"][data-tipo="${tipo}"]`).first();
const soltos = (page: Page) => page.getByText(/^Carregando…$/).count();

test("E1: carregando mostra esqueleto sólido, sem animação e sem texto solto, em todas as telas", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("sup-main");
  const casos: [string, string][] = [
    ["/execucoes", "**/api/runs*"], ["/ingestao", "**/api/ingest*"], ["/finops", "**/api/finops*"],
    [`/?run=${id}`, `**/api/runs/${id}/tree`],
  ];
  for (const [path, glob] of casos) {
    const solta = await segura(page, glob);
    await page.goto(app.url(path));
    const e = estado(page, "carregando");
    await expect(e, path).toBeVisible();
    await expect(e).toHaveAttribute("aria-busy", "true");
    const linhas = e.getByTestId("esqueleto");
    expect(await linhas.count(), path).toBeGreaterThanOrEqual(3);
    const css = await linhas.first().evaluate((l) => { const s = getComputedStyle(l); return [s.backgroundColor, s.animationName, s.transitionDuration]; });
    expect(css[0], path).not.toBe("rgba(0, 0, 0, 0)");
    expect(css.slice(1)).toEqual(["none", "0s"]);
    expect(await soltos(page), path).toBe(0);
    solta();
    await expect(estado(page, "carregando")).toHaveCount(0);
    await page.unroute(glob);
  }
});

test("E2 e E3: erro mostra a mensagem e Tentar de novo, que busca de novo e tira o erro", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("sup-main");
  const casos: [string, string, string][] = [
    ["/execucoes", "**/api/runs*", "run-item"], ["/ingestao", "**/api/ingest*", "fontes-situacao"], ["/finops", "**/api/finops*", "finops-total"],
    [`/?run=${id}`, `**/api/runs/${id}/tree`, "graph"],
  ];
  for (const [path, glob, pronto] of casos) {
    let falha = true;
    let pedidos = 0;
    await page.route(glob, (route) => { pedidos++; return falha ? route.fulfill({ status: 500, body: "{}" }) : route.continue(); });
    await page.goto(app.url(path));
    const e = estado(page, "erro");
    await expect(e, path).toBeVisible();
    await expect(e).toContainText("Não foi possível carregar");
    await expect(e).toHaveAttribute("role", "alert");
    expect(await soltos(page)).toBe(0);
    const antes = pedidos;
    falha = false;
    await e.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(estado(page, "erro"), path).toHaveCount(0);
    expect(pedidos).toBeGreaterThan(antes);
    await expect(page.getByTestId(pronto).first(), path).toBeVisible();
    await page.unroute(glob);
  }
});

test("E4: vazio mostra frase curta e uma ação (lista vazia e execução inexistente)", async ({ page, start }) => {
  const app = await start();
  await page.route("**/api/runs*", (route) => route.fulfill({ json: { runs: [], count: 0, all: 0 } }));
  await page.goto(app.url("/execucoes"));
  const e = estado(page, "vazio");
  await expect(e).toContainText("Nenhuma execução registrada.");
  await expect(e.getByRole("button", { name: "Atualizar" })).toBeVisible();
  await page.unroute("**/api/runs*");
  await page.goto(app.url("/?run=999999"));
  const v = estado(page, "vazio");
  await expect(v).toContainText("Execução não encontrada.");
  await expect(v.getByRole("link", { name: "Voltar às execuções" })).toHaveAttribute("href", "/execucoes");
});

test("E5: conexão caída vira 'Sem atualizar' na pílula com o botão Tentar agora, que abre nova conexão", async ({ page, start }) => {
  const app = await start();
  let pedidos = 0;
  await page.route("**/api/stream", (route) => { pedidos++; return route.abort(); });
  await page.goto(app.url("/execucoes"));
  const aviso = page.locator(".ao-pilula");
  // a segunda queda seguida (1 s depois da primeira) já é "parado"
  await expect(aviso).toHaveAttribute("data-estado", "parado");
  await expect(aviso).toContainText("Sem atualizar");
  const antes = pedidos;
  await page.getByRole("button", { name: "Tentar atualizar agora" }).click();
  await expect.poll(() => pedidos, { timeout: 800 }).toBeGreaterThan(antes);
  const tam = await aviso.evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  expect(tam).toBeGreaterThanOrEqual(12);
  expect(tam).toBeLessThanOrEqual(14);
});

test("E6: com a conexão boa não há aviso de reconexão nem botão", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/execucoes"));
  await expect(page.locator(".ao-pilula")).toHaveAttribute("data-estado", "vivo");
  await expect(page.getByRole("button", { name: "Tentar atualizar agora" })).toHaveCount(0);
});
