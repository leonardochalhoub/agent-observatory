import { expect, test } from "./app";
import { MUITOS } from "../fixtures/agentes-desenho";
test("M390", async ({ browser, start }) => {
  const app = await start();
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.route("**/api/agentes**", (r) => r.fulfill({ json: { rows: MUITOS, catalogoLido: true } }));
  await page.goto(app.url("/agentes"));
  await expect(page.locator(".cartao-agente").first()).toBeVisible();
  for (const s of ["header","nav",".agentes-cab",".agentes-filtros",".rankings",".rankings-medida",".rankings-seletor",".ranking-caixa[data-ativo=true]",".ranking-fora",".agentes-busca",".agentes-lista",".cartao-agente"]) console.log(s, JSON.stringify(await page.locator(s).first().boundingBox().catch(()=>null)));
  await page.screenshot({ path: "/tmp/m390-308.png" });
});
