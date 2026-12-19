// F6h passos-grupos: os grupos de Passos vêm recolhidos; o teste que lê os passos de dentro deles abre todos antes.
import type { Page } from "@playwright/test";

/** Abre todos os grupos recolhidos dos Passos (um por vez: abrir um grupo pode revelar outros). */
export async function abrirGrupos(page: Page) {
  await page.getByTestId("span").first().waitFor({ timeout: 3000 }).catch(() => {}); // os passos chegam depois da página; telas sem Passos seguem
  const fechados = page.locator('.passos .grupo-btn[aria-expanded="false"]');
  for (let i = 0; i < 200 && (await fechados.count()) > 0; i++) await fechados.first().click();
}
