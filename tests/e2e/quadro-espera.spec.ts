// Quem espera o teste do GitHub: a coluna Esperando sem ninguém esperando o dono diz só "esperam outra coisa", e o cartão em
// andamento com a espera mostra o texto no idioma da pessoa. Cena inventada, na janela 984 × 662.
import { expect, test } from "./app";
import { AGORA, cartao, cena, colunas, quadroFalso } from "./dashboard-cena";
import { abreTelaEm } from "./idioma-tela";
import type { Idioma } from "./idiomas";

const TEXTO: Record<Idioma, string> = { pt: "Esperando o teste do GitHub", es: "Esperando la prueba de GitHub", en: "Waiting for the GitHub test" };

test("QE-1: a 984 × 662, a coluna Esperando sem ninguém esperando o dono diz só \"esperam outra coisa\"", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 984, height: 662 });
  await page.clock.setFixedTime(new Date(AGORA));
  const esperando = Array.from({ length: 6 }, (_, i) => cartao(601 + i, `Atualizar a tabela ${i + 1}`, "esperando", "Esperando", 600 + i, { motivo: "Espera a tabela nova do fornecedor." }));
  await cena(page, { quadro: (p) => quadroFalso(p, colunas({ esperando })) });
  await page.goto(app.url("/"));
  await expect(page.locator('section[data-testid="coluna-esperando"]').getByTestId("coluna-resumo")).toHaveText("esperam outra coisa");
});

test("QE-2: o cartão em andamento com a espera mostra o texto no idioma da pessoa, em português, espanhol e inglês", async ({ browser, start }) => {
  const app = await start();
  for (const i of ["pt", "es", "en"] as const) {
    const page = await abreTelaEm(
      browser,
      app.url("/"),
      i,
      {
        prepara: async (p) => {
          await p.clock.setFixedTime(new Date(AGORA));
          await cena(p, { quadro: (q) => quadroFalso(q, colunas({ andamento: [cartao(611, "Publicar a versão nova", "andamento", TEXTO.pt, 20, { workers: 0 })] })) });
        },
        pronta: (p) => expect(p.locator('[data-numero="611"]')).toBeVisible(),
      },
      [984, 662],
    );
    await expect(page.locator('[data-numero="611"]').locator(".quadro-agora"), i).toHaveText(TEXTO[i]);
    await page.context().close();
  }
});
