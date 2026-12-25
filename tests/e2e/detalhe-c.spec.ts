// Abas Decisões e Tokens do painel detail (folha detalhe-c).
import { expect, expectAbsent, expectTokens, field, node, openDetailTab, openRun, panelOf, test } from "./app";

test("C-1 o painel tem as abas Resumo, Contexto, Entrada e saída, Decisões e Tokens, nessa ordem", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  await expect(page.getByTestId("detail-tab-decisoes")).toContainText("Decisões");
  await expect(page.getByTestId("detail-tab-tokens")).toContainText("Tokens");
  const labels = await page.locator('[data-testid="detail"] [role="tab"]').allInnerTexts();
  expect(labels.map((t) => t.trim())).toEqual(["Resumo", "Contexto", "E/S", "Decisões", "Tokens"]);
});

test("C-2 a aba Tokens mostra entrada, saída, escrita e leitura de cache, total e o modelo da chamada", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  const tokens = await openDetailTab(page, "tokens");
  for (const [name, value] of [["input", 100], ["output", 1000], ["cache_write", 7000], ["cache_read", 65000], ["total", 73100]] as const)
    await expectTokens(field(tokens, name), value, name);
  await expect(tokens).toContainText("Sonnet 5.5"); // nome curto em negrito; o técnico fica no title (F79 parte 6)
  await expect(field(tokens, "usd")).toBeVisible();
});

test("C-3 agente sem uso mostra cada campo de tokens como sem dado, nunca zero", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  await node(page, "agent-tree-w2").click();
  const tokens = await openDetailTab(page, "tokens");
  for (const name of ["input", "output", "cache_write", "cache_read", "total"]) await expectAbsent(field(tokens, name), name);
});

test("C-4 a aba Decisões mostra quem decidiu, o quê, o porquê e a fonte de cada decisão", async ({ page, start }) => {
  const app = await start();
  await page.route("**/api/runs/*/agentes/*", async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({
      json: {
        ...data,
        decisoes: [{ tipo: "registrada", texto: "Bruno: aprovou o passo · porquê: sem falha", fonte: "decisions.jsonl:12", instante: null, cortada: false }],
      },
    });
  });
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  const decisoes = await openDetailTab(page, "decisoes");
  await expect(decisoes).toContainText("Bruno");
  await expect(decisoes).toContainText("aprovou o passo");
  await expect(decisoes).toContainText("sem falha");
  await expect(decisoes).toContainText("decisions.jsonl:12");
});
