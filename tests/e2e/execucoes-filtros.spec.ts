// F3: no bloco de filtros das Execuções, o rótulo "Buscar" fica inteiro numa linha (dados fictícios da fixture).
import { expect, test } from "./app";

for (const largura of [390, 1440]) {
  test(`R-1: rótulo "Buscar" numa linha só a ${largura} px, sem rolagem horizontal`, async ({ page, start }) => {
    await page.setViewportSize({ width: largura, height: 900 });
    const app = await start();
    await page.goto(app.url("/execucoes"));
    const label = page.getByTestId("run-filtros").locator("label").first();
    await expect(label.locator('input[type="search"]')).toBeVisible();
    const linhas = await label.evaluate((el) => {
      const texto = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent!.trim())!;
      const r = document.createRange();
      r.selectNodeContents(texto);
      return new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size;
    });
    expect(linhas).toBe(1);
    const campo = await label.locator("input").boundingBox();
    expect(campo!.width).toBeGreaterThanOrEqual(120);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largura);
  });
}
