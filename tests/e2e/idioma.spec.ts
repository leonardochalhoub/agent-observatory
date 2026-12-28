import { expect, node, openFinops, openRun, test } from "./app";

test("E-PT lang pt-BR e rótulos principais em português", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/execucoes"));
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(page.getByTestId("run-item").first()).toBeVisible();
  for (const label of ["Execuções", "FinOps", "Ingestão"]) await expect(page.locator("body")).toContainText(label);
  await expect(page.getByTestId("tema")).toBeVisible();

  await openRun(page, app, "solo-main");
  await expect(page.getByTestId("tab-arquitetura")).toContainText("Arquitetura");
  await expect(page.getByTestId("tab-linha")).toContainText("Linha do tempo");
  await expect(page.getByTestId("tab-tabela")).toContainText("Tabela");
  await node(page, "solo-main").click();
  for (const [tab, label] of [["contexto", "Contexto"], ["io", "E/S"], ["decisoes", "Decisões"], ["tokens", "Tokens"]])
    await expect(page.getByTestId(`detail-tab-${tab}`)).toContainText(label!);

  await openFinops(page, app);
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  for (const [key, label] of [["dia", "Hoje"], ["semana", "Semana"], ["mes", "Mês"], ["6meses", "6 meses"]])
    await expect(page.getByTestId(`periodo-${key}`)).toHaveText(label!);
  await expect(page.locator("body")).toContainText("Equivalente em API (estimativa)");

  await page.goto(app.url("/ingestao"));
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(page.locator("main")).toContainText("Como o painel lê");
});
