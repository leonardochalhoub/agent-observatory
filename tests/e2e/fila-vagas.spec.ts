// F330: o quadro diz quantas vagas há e, para cada vazia, desde quando e por quê. Cena inventada, rotas trocadas.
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
  pt: { resumo: "5 de 7 vagas ocupadas", primeira: "Vaga livre há 22 min: a fila está abrindo a próxima", atraso: "passou de 1 minuto" },
  es: { resumo: "5 de 7 puestos ocupados", primeira: "Puesto libre hace 22 min: la cola está abriendo la siguiente", atraso: "pasó de 1 minuto" },
  en: { resumo: "5 of 7 slots taken", primeira: "Slot freed 22 min ago: the queue is opening the next one", atraso: "over 1 minute" },
};
const com = (vagas: unknown) => (p: string) => ({ ...quadroFalso(p), vagas });

test("FV-1: quantas vagas há e cada vazia com hora, motivo e atraso, em português, espanhol e inglês", async ({ browser, start }) => {
  const app = await start();
  for (const i of ["pt", "es", "en"] as const) {
    const page = await abreTelaEm(browser, app.url("/"), i, {
      prepara: async (p) => {
        await p.clock.setFixedTime(new Date(AGORA));
        await cena(p, { quadro: com(VAGAS) });
      },
      pronta: (p) => expect(p.getByTestId("quadro-vagas")).toBeVisible(),
    });
    const vagas = page.getByTestId("quadro-vagas");
    await expect(vagas.getByTestId("vagas-resumo"), i).toHaveText(TEXTO[i].resumo);
    const vazias = vagas.getByTestId("vaga-vazia");
    await expect(vazias, i).toHaveCount(2);
    await expect(vazias.nth(0), i).toContainText(TEXTO[i].primeira);
    await expect(vazias.nth(0).getByTestId("vaga-atrasada"), i).toContainText(TEXTO[i].atraso);
    await expect(vazias.nth(1).getByTestId("vaga-atrasada"), i).toHaveCount(0);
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
