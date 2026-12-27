import { expect, test } from "./app";

const coluna = (page: import("@playwright/test").Page) => page.getByTestId("coluna-concluida");
const numeros = (page: import("@playwright/test").Page) => coluna(page).getByTestId("quadro-item").evaluateAll((itens) => itens.map((item) => Number((item as HTMLElement).dataset.item)));

// A-1: as telas recebem a mesma lista do endpoint real; o botão expande a coluna inteira.
test("T376-A-1: concluídas ficam na mesma ordem no Dashboard e no quadro Agile", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 900 });
  await page.goto(app.url("/"));
  const dashboard = coluna(page);
  await expect(dashboard.getByTestId("quadro-item").first()).toBeVisible();
  const doDashboard = await numeros(page);
  const mais = dashboard.getByTestId("coluna-mais");
  if (await mais.count()) await mais.click();
  await expect.poll(() => dashboard.getByTestId("quadro-item").count()).toBeGreaterThanOrEqual(doDashboard.length);
  const completa = await numeros(page);
  expect(completa.slice(0, doDashboard.length)).toEqual(doDashboard);

  await page.getByRole("link", { name: "Agile" }).click();
  await expect(page).toHaveURL(/agile/);
  const agile = page.locator("section.quadro-coluna[data-coluna=concluida]");
  await expect(agile.locator("[data-testid=quadro-cartao]").first()).toBeVisible();
  const idsAgile = await agile.locator("[data-testid=quadro-cartao]").evaluateAll((els) => els.map((el) => Number((el as HTMLElement).dataset.numero)));
  expect(idsAgile.slice(0, completa.length)).toEqual(completa);
  await expect(page.locator(".sprint-barra")).toHaveCount(0);
});

// A-3: reordenar Planejada não dá autoria à Concluída; sua ordem automática continua recuperável.
test("T376-A-3: a ordem manual é por coluna e Concluída volta à ordem automática", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 1600 });
  await page.goto(app.url("/"));
  const planejada = page.getByTestId("coluna-planejada");
  await expect(planejada.getByTestId("quadro-item").nth(1)).toBeVisible();
  const alvo = planejada.getByTestId("quadro-item").nth(1);
  const primeiro = planejada.getByTestId("quadro-item").first();
  const a = (await alvo.boundingBox())!;
  const b = (await primeiro.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2, b.y + 4, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => page.getByTestId("coluna-ordem").count()).toBeGreaterThan(0);
  const concluida = coluna(page);
  const selo = concluida.getByTestId("coluna-ordem").getByRole("button");
  await expect(selo).toHaveAccessibleName("Ordem dos bots");
  const original = await numeros(page);
  if (await selo.count()) {
    await selo.click();
    await expect(selo).toHaveAccessibleName(/ordem dos bots/i);
  }
  expect(await numeros(page)).toEqual(original);
});
