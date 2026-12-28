// IV-1: quadro com resumo de vagas cabe em desktop e celular nos três idiomas e temas.
// Toda a resposta da rota é inventada; relógio fixo para manter a cena reproduzível.
import { expect, test } from "./app";
import { AGORA, cena, quadroFalso } from "./dashboard-cena";
import { abreTelaEm } from "./idioma-tela";
import type { Idioma } from "./idiomas";

const VAGAS = {
  limite: 8,
  ocupadas: 5,
  vazias: [{ desde: "2026-12-22T21:38:00.000Z", atrasada: true }, { desde: "2026-12-22T21:52:00.000Z", atrasada: false }],
  motivo: "aguardando",
  motivoDesde: "2026-12-22T21:53:00.000Z",
};
const comVagas = (periodo: string) => ({ ...quadroFalso(periodo), vagas: VAGAS });

for (const tema of ["light", "dark"] as const) {
  test(`IV-1: 1272 × 649, resumo de vagas visível e sem rolagem vertical em pt/es/en, tema ${tema}`, async ({ browser, start }) => {
    const app = await start();
    for (const idioma of ["pt", "es", "en"] as const) {
      const page = await abreTelaEm(browser, app.url("/"), idioma, {
        prepara: async (p) => {
          await p.setViewportSize({ width: 1272, height: 649 });
          await p.emulateMedia({ colorScheme: tema });
          await p.clock.setFixedTime(new Date(AGORA));
          await cena(p, { quadro: comVagas });
        },
        pronta: (p) => expect(p.getByTestId("vagas-resumo")).toBeVisible(),
      });
      await expect(page.getByTestId("quadro-vagas")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollHeight), `${tema}/${idioma}: altura máxima`).toBeLessThanOrEqual(649);
      if (idioma === "pt") {
        const titulo = await page.locator(".quadro-cab h2").first().boundingBox();
        const resumo = await page.getByTestId("vagas-resumo").boundingBox();
        expect(resumo!.y, `${tema}: resumo alinhado ao título`).toBeCloseTo(titulo!.y, 0);
      }
      await page.context().close();
    }
  });
}

test("IV-1: 390 × 844, sem sobra lateral e com resumo de vagas visível em pt/es/en", async ({ browser, start }) => {
  const app = await start();
  for (const idioma of ["pt", "es", "en"] as const) {
    const page = await abreTelaEm(browser, app.url("/"), idioma, {
      prepara: async (p) => {
        await p.setViewportSize({ width: 390, height: 844 });
        await p.clock.setFixedTime(new Date(AGORA));
        await cena(p, { quadro: comVagas });
      },
      pronta: (p) => expect(p.getByTestId("vagas-resumo")).toBeVisible(),
    });
    await expect(page.getByTestId("quadro-vagas")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${idioma}: largura da página`).toBeLessThanOrEqual(390);
    await page.context().close();
  }
});
