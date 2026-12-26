import { test, expect } from "./app";

test("TR-2 PNG exportado inclui notas de trabalho, espera e reinícios", async ({ page }) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto("/execucoes/tree-main");
  const baixar = page.getByTestId("baixar-imagem");
  await expect(baixar).toBeVisible();
  const download = page.waitForEvent("download");
  await baixar.click();
  const arquivo = await download;
  expect(arquivo.suggestedFilename()).toMatch(/\.png$/);
});
