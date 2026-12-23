import { expect, openRun, panelOf, respostaDeLista, test } from "./app";
import { abrirGrupos } from "./grupos";

test("o detalhe da execução tem as abas Arquitetura e Linha do tempo; a primeira, com o grafo e os passos no painel", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "sup-main");
  const panel = await panelOf(page, "tab-arquitetura");
  await expect(page.getByTestId("tab-arquitetura")).toHaveRole("tab");
  await expect(page.getByRole("tablist").getByRole("tab")).toHaveCount(3);
  await expect(page.getByTestId("tab-linha")).toHaveText("Linha do tempo");
  await expect(panel.getByTestId("graph")).toBeVisible();
  await expect(panel.getByTestId("span").first()).toBeVisible();
});

test("o passo de julgamento não repete veredito nem temperatura do cartão do juiz", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("sup-main");
  await page.route(`**/api/runs/${id}/spans`, async (route) => {
    const data = await (await route.fetch()).json();
    data.spans.push({ id: "j9", depth: 1, kind: "julgamento", name: "tipo sintético", startMs: null, durationMs: null, status: null, verdict: "UPHELD", temperature: 0.7 });
    await route.fulfill({ json: data });
  });
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByTestId("span").filter({ hasText: /^julgamento/ }).last().locator('td[data-coluna="nome"]')).toHaveText("tipo sintético");
});

test("agente com uma chamada só não repete no passo o custo do cartão", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("sup-main");
  const agent = (n: number, depth: number) => ({ id: `a${n}`, depth, kind: "agente", name: `agente ${n}`, startMs: null, durationMs: null, status: null });
  const call = (n: number, depth: number) => ({ id: `m${n}`, depth, kind: "modelo", name: `modelo ${n}`, startMs: null, durationMs: null, status: null, tokens: 10, nanoUsd: n * 1e9 });
  // o agente 1 tem duas chamadas; o filho dele, uma só
  await page.route(`**/api/runs/${id}/spans`, async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({ json: { ...data, spans: [agent(1, 0), call(1, 1), agent(2, 1), call(2, 2), call(3, 1)] } });
  });
  await page.goto(app.url(`/?run=${id}`));
  await abrirGrupos(page);
  const step = (n: number) => page.getByTestId("span").filter({ hasText: new RegExp(`^modelomodelo ${n}(?!\\d)`) });
  await expect(step(1)).toContainText("US$");
  await expect(step(3)).toContainText("US$");
  await expect(step(2).locator('td[data-coluna="tokens"]')).toHaveText("10");
  await expect(step(2)).not.toContainText(/US\$|custo/);
});

test("a lista diz 1 execução no singular", async ({ page, start }) => {
  const app = await start();
  await page.route("**/api/runs*", async (route) => {
    const data = await (await route.fetch()).json();
    const one = data.runs.find((r: any) => r.kind === "main" && !r.child);
    await route.fulfill({ json: respostaDeLista(route.request().url(), data, [one]) });
  });
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-count")).toHaveText("1 execução");
});
