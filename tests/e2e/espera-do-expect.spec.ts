import { expect, test } from "@playwright/test";

// Sem servidor: a página é montada na hora. O elemento aparece em 6 s, acima do padrão de 5 s do expect;
// a espera vem de playwright.config.ts (expect.timeout: 15_000).
test("B-1 expect espera até 15 s: elemento que aparece em 6 s é visto", async ({ page }) => {
  await page.setContent(
    '<p id="tarde" hidden>pronto</p>' +
      '<script>setTimeout(() => { document.getElementById("tarde").hidden = false }, 6000)</script>',
  );
  await expect(page.locator("#tarde")).toBeVisible();
});
