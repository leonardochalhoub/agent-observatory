// F6h: os Passos vêm com os grupos recolhidos (passos-grupos) e 30 linhas à vista (passos-trilho-controles); o teste que lê tudo abre antes.
import type { Page } from "@playwright/test";

const maisBotao = (page: Page) => page.getByRole("button", { name: /^Mostrar mais/ });

/** Clica em "Mostrar mais" até a lista dos Passos inteira estar na tabela (30 linhas por vez). */
export async function mostrarTudo(page: Page) {
  await page.getByTestId("span").first().waitFor({ timeout: 3000 }).catch(() => {}); // os passos chegam depois da página
  const mais = maisBotao(page);
  for (let i = 0; i < 100 && (await mais.count()) > 0; i++) await mais.first().click();
}

/** Abre todos os grupos recolhidos dos Passos e mostra todas as linhas (abrir um grupo pode revelar outros e mais linhas). */
export async function abrirGrupos(page: Page) {
  await page.getByTestId("span").first().waitFor({ timeout: 3000 }).catch(() => {}); // os passos chegam depois da página; telas sem Passos seguem
  const fechados = page.locator('.passos .grupo-btn[aria-expanded="false"]');
  for (let i = 0; i < 200; i++) {
    if ((await maisBotao(page).count()) > 0) await maisBotao(page).first().click();
    else if ((await fechados.count()) > 0) await fechados.first().click();
    else break;
  }
}
