// detalhe-titulo: no painel do agente, o título tem largura para não partir a palavra ao meio (inglês, 1272 px).
import { expect, node, test } from "./app";

test("TI-1: em inglês, a 1272 px, o título do painel do agente tem ao menos 200 px", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 800 } });
  await ctx.addCookies([{ name: "obs-idioma-escolhido", value: "en", url: app.url("/") }]);
  const page = await ctx.newPage();
  await page.goto(app.url(`/?run=${app.runId("sup-main")}`));
  await node(page, "sup-main").click();
  const titulo = page.getByTestId("detail").locator(".detalhe-cab h2");
  await expect(titulo).toBeVisible();
  expect((await titulo.boundingBox())!.width).toBeGreaterThanOrEqual(200);
  await ctx.close();
});
