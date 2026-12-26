import { test, expect } from "./app";

test("TR-1 cabeçalho do grupo usa primeiro trabalho, fim e pedido em separado", async ({ page }) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto("/execucoes/tree-main");
  await expect(page.getByTestId("cab-tempo")).toContainText("Início real");
  await expect(page.getByTestId("cab-tempo")).toContainText("Pedido");
  await expect(page.getByTestId("cab-tempo")).toContainText("Decorrido");
});
