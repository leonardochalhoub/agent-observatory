// Aba Tabela no navegador: cabeçalho ordena por clique, Enter e espaço; aria-sort acompanha; Tab chega às três linhas; números com "ver a fonte".
import { expect, openRun, test } from "./app";

test("TB-1 cabeçalho ordena por Enter e espaço com aria-sort; Tab alcança as linhas; número abre a fonte", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "sup-main");
  await page.getByTestId("tab-tabela").click();
  await expect(page.getByTestId("tab-tabela")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("table tbody tr")).toHaveCount(3);

  const custo = page.locator("table thead th").filter({ hasText: "Equivalente" }).first();
  const botao = custo.getByRole("button");
  await expect(custo).toHaveAttribute("aria-sort", "none");
  await botao.click();
  await expect(custo).toHaveAttribute("aria-sort", "ascending");
  await botao.focus();
  await page.keyboard.press("Enter");
  await expect(custo).toHaveAttribute("aria-sort", "descending");
  await page.keyboard.press("Space");
  await expect(custo).toHaveAttribute("aria-sort", "none");

  // Tab a partir do cabeçalho alcança as três linhas, pela ordem visual
  await botao.focus();
  const reached = new Set<number>();
  for (let i = 0; i < 80 && reached.size < 3; i++) {
    await page.keyboard.press("Tab");
    const row = await page.evaluate(() => {
      const tr = document.activeElement?.closest("tbody tr");
      return tr ? [...document.querySelectorAll("table tbody tr")].indexOf(tr) : -1;
    });
    if (row >= 0) reached.add(row);
  }
  expect([...reached].sort()).toEqual([0, 1, 2]);

  // número de procedência: botão "ver a fonte" com data-metric e data-field
  const money = page.locator('table tbody td[data-field="usd"] button[data-metric]').first();
  await expect(money).toHaveAttribute("aria-description", "ver a fonte");
  await money.click();
  await expect(page.getByTestId("provenance")).toBeVisible();
  await expect(page.getByTestId("provenance")).toContainText("Regra:");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("provenance")).toBeHidden();
});
