// F109 A-1: vaga livre mantém o resumo de ocupação, mas não ganha linha no Quadro.
import { expect, test } from "./app";
import { AGORA, cena, quadroFalso } from "./dashboard-cena";
import { abreTelaEm } from "./idioma-tela";
import type { Idioma } from "./idiomas";

// 22 min e 8 min antes de AGORA (22:00Z): 21:38Z e 21:52Z
const VAGAS = {
  limite: 7,
  ocupadas: 5,
  vazias: [{ desde: "2026-12-22T21:38:00.000Z", atrasada: true }, { desde: "2026-12-22T21:52:00.000Z", atrasada: false }],
  motivo: "abrindo",
  motivoDesde: "2026-12-22T21:53:00.000Z",
};
const TEXTO: Record<Idioma, { resumo: string; primeira: string; atraso: string }> = {
  pt: { resumo: "5 de 7 vagas ocupadas" },
  es: { resumo: "5 de 7 puestos ocupados" },
  en: { resumo: "5 of 7 slots taken" },
};
const com = (vagas: unknown) => (p: string) => ({ ...quadroFalso(p), vagas });

test("FV-1: vaga livre não deixa linha nem espaço residual e preserva resumo, nos três idiomas", async ({ browser, start }) => {
  const app = await start();
  for (const i of ["pt", "es", "en"] as const) {
    const page = await abreTelaEm(browser, app.url("/"), i, {
      prepara: async (p) => {
        await p.clock.setFixedTime(new Date(AGORA));
        await cena(p, { quadro: com(VAGAS) });
      },
      pronta: (p) => expect(p.getByTestId("quadro-vagas")).toBeVisible(),
    });
    const resumo = page.getByTestId("vagas-resumo");
    await expect(resumo, i).toHaveText(TEXTO[i].resumo);
    await expect(page.getByTestId("vaga-vazia"), i).toHaveCount(0);
    await expect(page.getByTestId("quadro-vagas"), i).toBeVisible();
    await expect(page.locator('[data-testid="quadro-vagas"]')).toHaveCSS("margin-bottom", "0px");
    await expect(page.getByTestId("quadro-cartao").first(), i).toBeVisible();
    await page.context().close();
  }
});

test("FV-2: a 984 e a 390 as linhas aparecem sem a página rolar de lado; sem motivo nem hora, diz o que falta", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(new Date(AGORA));
  await cena(page, { quadro: com({ ...VAGAS, motivo: null, motivoDesde: null, vazias: [{ desde: null, atrasada: false }] }) });
  await page.goto(app.url("/"));
  for (const [width, height] of [[984, 662], [390, 780]] as const) {
    await page.setViewportSize({ width, height });
    await expect(page.getByTestId("vaga-vazia"), `${width}`).toHaveText("Vaga livre, sem a hora: motivo não registrado pela fila");
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), { message: `${width}` }).toBeLessThanOrEqual(0);
  }
});

test("FV-3: sem conta de vagas na resposta, o quadro não escreve nada sobre vaga", async ({ page, start }) => {
  const app = await start();
  await cena(page, { quadro: com(null) });
  await page.goto(app.url("/"));
  await expect(page.locator('[data-testid="quadro-cartao"]').first()).toBeVisible();
  await expect(page.getByTestId("quadro-vagas")).toHaveCount(0);
});
