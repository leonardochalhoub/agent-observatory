import { expect, openFinops, test } from "./app";

// Gráficos da FinOps (regra do dono): hover mostra séries e total; clique no dia filtra esse dia;
// legenda liga e desliga séries; eixo Y começa em 0; custo antes de tokens. Dados sintéticos (fixtures).
const TOKENS = 1; // ordem dos gráficos: 0 = custo (equivalente em API), 1 = tokens

test("GI-1 passar o mouse numa barra mostra as séries ligadas, o total e os valores da tabela da linha", async ({ page, start }) => {
  const app = await start({});
  await openFinops(page, app);
  await page.getByTestId("period-semana").click();
  const chart = page.locator(".recharts-wrapper").nth(TOKENS);
  await chart.locator(".recharts-bar-rectangle").first().hover();
  const tip = page.locator(".recharts-tooltip-wrapper:visible");
  await expect(tip).toHaveCount(1);
  for (const name of ["Entrada", "Saída", "Escrita de cache", "Leitura de cache", "Total"]) await expect(tip, name).toContainText(name);
  // o valor de entrada no tooltip é o da linha 1 da tabela de tokens (mesma fonte, mesmo número)
  const cell = (await page.locator("tbody tr").filter({ has: page.locator("td") }).first().locator("td").first().innerText()).replace(/\s*parcial.*$/s, "").trim();
  expect(cell).not.toBe("");
  await expect(tip).toContainText(cell);
});

test("GI-2 clicar numa barra filtra esse dia: De e Até iguais, o rótulo do período mostra o dia e nenhuma pílula fica ativa", async ({ page, start }) => {
  const app = await start({});
  await openFinops(page, app);
  await page.getByTestId("period-semana").click();
  const bucket = await page.locator("tbody th[scope='row']").nth(1).innerText(); // rótulo da barra 2 (dd/mm)
  await page.locator(".recharts-wrapper").nth(0).locator(".recharts-bar-rectangle").nth(1).click();
  const from = await page.getByTestId("period-from").inputValue();
  const to = await page.getByTestId("period-to").inputValue();
  expect(from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(to).toBe(from);
  await expect(page.getByTestId("period-label")).toContainText(bucket.trim().slice(0, 5));
  for (const key of ["dia", "semana", "mes", "6meses"]) await expect(page.getByTestId(`period-${key}`)).toHaveAttribute("aria-pressed", "false");
});

test("GI-3 legenda liga e desliga uma série: some do gráfico e do tooltip; ligar de volta a devolve; Y continua a partir de 0", async ({ page, start }) => {
  const app = await start({});
  await openFinops(page, app);
  await page.getByTestId("period-semana").click();
  const chart = page.locator(".recharts-wrapper").nth(TOKENS);
  const legend = page.locator("ul.legend").nth(TOKENS);
  const entrada = legend.getByRole("button", { name: "Entrada" });
  await expect(entrada).toHaveAttribute("aria-pressed", "true");
  await entrada.click();
  await expect(entrada).toHaveAttribute("aria-pressed", "false");
  await chart.locator(".recharts-bar-rectangle").first().hover();
  await expect(page.locator(".recharts-tooltip-wrapper:visible")).not.toContainText("Entrada");
  const ticks = await chart.locator(".recharts-yAxis-tick-labels text").allInnerTexts();
  expect(ticks).toContain("0");
  await entrada.click();
  await expect(entrada).toHaveAttribute("aria-pressed", "true");
  await chart.locator(".recharts-bar-rectangle").first().hover();
  await expect(page.locator(".recharts-tooltip-wrapper:visible")).toContainText("Entrada");
});

test("GI-4 com todas as séries desligadas diz que nenhuma está ligada, e religar uma volta o gráfico", async ({ page, start }) => {
  const app = await start({});
  await openFinops(page, app);
  await page.getByTestId("period-semana").click();
  const legend = page.locator("ul.legend").nth(TOKENS);
  for (const name of ["Entrada", "Saída", "Escrita de cache", "Leitura de cache"]) await legend.getByRole("button", { name }).click();
  await expect(page.getByText("Nenhuma série ligada")).toBeVisible();
  await expect(page.locator(".recharts-wrapper").nth(TOKENS).locator(".recharts-bar-rectangle")).toHaveCount(0);
  await legend.getByRole("button", { name: "Saída" }).click();
  await expect(page.getByText("Nenhuma série ligada")).toHaveCount(0);
  await expect(page.locator(".recharts-wrapper").nth(TOKENS).locator(".recharts-bar-rectangle").first()).toBeVisible();
});

test("GI-5 o gráfico de custo vem antes do de tokens", async ({ page, start }) => {
  const app = await start({});
  await openFinops(page, app);
  const titles = await page.locator("h2").allInnerTexts();
  const cost = titles.indexOf("Equivalente em API (estimativa) por intervalo");
  const tokens = titles.indexOf("Tokens por intervalo");
  expect(cost).toBeGreaterThanOrEqual(0);
  expect(tokens).toBeGreaterThanOrEqual(0);
  expect(cost).toBeLessThan(tokens);
});
