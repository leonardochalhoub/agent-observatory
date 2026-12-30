// A data com hora cabe na própria coluna em Traces e nas Últimas operações do FinOps, nos três idiomas (em inglês ela leva AM ou PM).
import { expect, test } from "./app";

const TELAS = [["/traces", ".traces-tabela td.trace-hora"], ["/finops", '[data-testid="finops-operacoes"] td.quando']] as const;

test("CH-1: a 1272 px o texto da hora fica dentro da célula, com folga, sem encostar na coluna vizinha", async ({ browser, start }) => {
  const app = await start();
  for (const idioma of ["pt", "es", "en"]) {
    const contexto = await browser.newContext({ viewport: { width: 1272, height: 649 } });
    await contexto.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    const page = await contexto.newPage();
    for (const [rota, celulas] of TELAS) {
      await page.goto(app.url(`${rota}?periodo=geral`));
      await expect(page.locator(celulas).first()).toBeVisible();
      const fora = await page.locator(celulas).evaluateAll((tds) =>
        tds.flatMap((td) => {
          const celula = td.getBoundingClientRect();
          const estilo = getComputedStyle(td);
          const faixa = document.createRange();
          faixa.selectNodeContents(td.querySelector("time") ?? td.firstChild!);
          const texto = faixa.getBoundingClientRect();
          // 4 px de folga à direita, mais o respiro da vizinha: em 24 h o texto já usa 1 px do respiro de 8 px
          const cabe = texto.left >= celula.left + parseFloat(estilo.paddingLeft) - 0.5 && texto.right <= celula.right - 4;
          return cabe ? [] : [`${td.textContent}: ${Math.round(texto.width)} em ${Math.round(celula.width)}`];
        }),
      );
      expect(fora, `${idioma} ${rota}`).toEqual([]);
    }
    await contexto.close();
  }
});
