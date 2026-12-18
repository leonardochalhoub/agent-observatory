import { expect, node, openRun, test } from "./app";

test("TZ-1 a 1440 px a lista tem 280 a 320 px sem o detalhe; com ele a lista some e o detalhe tem 380 px; o cabeçalho do detalhe fica fixo e só o corpo rola", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 420 } });
  const page = await ctx.newPage();
  await openRun(page, app, "tree-main");
  await expect(page.getByTestId("run-list")).toBeVisible();
  const lista = (await page.getByTestId("run-list").boundingBox())!;
  expect(lista.width).toBeGreaterThanOrEqual(280);
  expect(lista.width).toBeLessThanOrEqual(320);
  await node(page, "tree-main").click();
  await expect(page.getByTestId("run-list")).toBeHidden();
  const detalhe = (await page.getByTestId("detail").boundingBox())!;
  expect(Math.round(detalhe.width)).toBe(380);
  const cab = page.getByTestId("detail-cab");
  await expect(cab.locator("h2")).toBeVisible();
  await expect(cab.getByRole("button", { name: "Fechar", exact: true })).toBeVisible();
  const antes = (await cab.boundingBox())!.y;
  const pagina = await page.evaluate(() => window.scrollY);
  const corpo = page.getByTestId("detail-corpo");
  const rolou = await corpo.evaluate((e) => { e.scrollTop = 200; return [e.scrollTop, e.scrollHeight > e.clientHeight]; });
  expect(rolou).toEqual([200, true]);
  expect((await cab.boundingBox())!.y).toBe(antes);
  expect(await page.evaluate(() => window.scrollY)).toBe(pagina);
  await ctx.close();
});

test("TZ-2 a 390 px o detalhe é uma folha de 70 vh com role dialog, aria-modal e alça; Esc, Fechar e arrastar fecham", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await openRun(page, app, "tree-main");
  const abrir = async () => {
    // o toque pode cair no quadro em que o React Flow remede o nó: repete até o painel abrir
    await expect(async () => {
      await node(page, "tree-main").tap({ timeout: 2_000 });
      await expect(page.getByTestId("detail")).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 20_000 });
  };
  await abrir();
  const folha = page.getByTestId("detail");
  await expect(folha).toHaveAttribute("role", "dialog");
  await expect(folha).toHaveAttribute("aria-modal", "true");
  await expect(page.getByTestId("detail-alca")).toBeVisible();
  const b = (await folha.boundingBox())!;
  expect(Math.round(b.height)).toBe(Math.round(844 * 0.7));
  expect(Math.round(b.y + b.height)).toBe(844);
  await page.keyboard.press("Escape");
  await expect(folha).toHaveCount(0);
  await abrir();
  await folha.getByRole("button", { name: "Fechar", exact: true }).tap();
  await expect(folha).toHaveCount(0);
  await abrir();
  const a = (await page.getByTestId("detail-alca").boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + 150, { steps: 5 });
  await page.mouse.up();
  await expect(folha).toHaveCount(0);
  await ctx.close();
});

test("TZ-3 as abas do detalhe mudam com as setas, Home e End do teclado", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  await node(page, "tree-main").click();
  const aba = (id: string) => page.getByTestId(`detail-tab-${id}`);
  await aba("contexto").focus();
  await page.keyboard.press("ArrowRight");
  await expect(aba("io")).toBeFocused();
  await expect(aba("io")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(aba("tokens")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(aba("contexto")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowLeft");
  await expect(aba("tokens")).toBeFocused();
  await page.keyboard.press("Home");
  await expect(aba("contexto")).toBeFocused();
});
