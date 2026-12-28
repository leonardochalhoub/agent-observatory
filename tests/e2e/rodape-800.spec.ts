// retoque da folha 6 (SPEC_F79 parte 6): a 800 px o rodapé quebra a linha da versão antes de passar da tela.
// Espanhol era o caso: "actualizado el 24/12/2026 13:42" passava 16 px da borda. Dados: a versão da prévia.
import { expect, test } from "./app";
import { abreTelaEm } from "./idioma-tela";
import type { Idioma } from "./idiomas";

test("RB-1: a 800 px, o rodapé cabe na tela nos três idiomas e a linha da versão não passa da borda", async ({ browser, start }) => {
  const app = await start();
  const idiomas: Idioma[] = ["pt", "es", "en"];
  for (const i of idiomas) {
    const page = await abreTelaEm(browser, app.url("/"), i, {
      pronta: (p) => expect(p.getByTestId("rodape")).toBeVisible(),
    }, [800, 700] as const);
    const medida = await page.getByTestId("rodape").evaluate((rodape) => {
      const versao = rodape.querySelector(".rodape-versao")!.getBoundingClientRect();
      return {
        direita: Math.round(versao.right),
        larguraDaPagina: document.documentElement.scrollWidth,
        janela: innerWidth,
        cortado: [...rodape.querySelectorAll<HTMLElement>("*")].some((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== "visible"),
      };
    });
    expect(medida.direita, `${i}: a linha da versão passa da borda`).toBeLessThanOrEqual(medida.janela);
    expect(medida.larguraDaPagina, `${i}: a página rola de lado`).toBeLessThanOrEqual(medida.janela);
    expect(medida.cortado, `${i}: algo cortado no rodapé`).toBe(false);
    await page.context().close();
  }
});
