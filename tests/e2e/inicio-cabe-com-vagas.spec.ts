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
        const { tituloY, resumoY } = await page.locator(".quadro-cab").first().evaluate((cabecalho) => {
          const titulo = cabecalho.querySelector("h2")!;
          const resumo = cabecalho.querySelector('[data-testid="vagas-resumo"]')!;
          return { tituloY: titulo.getBoundingClientRect().y, resumoY: resumo.getBoundingClientRect().y };
        });
        expect(resumoY, `${tema}: resumo alinhado ao título`).toBeCloseTo(tituloY, 0);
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

// Folha B: seletores do contrato da faixa, a implementar no produto.
// `vigia-faixa` contém `vigia-agente` e `vigia-medidas`; as três métricas
// usam `vigia-vagas`, `vigia-cpu` e `vigia-ram`. O caso-base deve falhar
// até a UI consumir `maquina` e publicar esses seletores.
type Maquina = { cpuPct?: number; ramPct?: number; ramTotalGb?: number };
const amostra = (periodo: string, maquina?: Maquina) => ({
  ...quadroFalso(periodo),
  vagas: { limite: 7, ocupadas: 4, vazias: [] },
  ...(maquina === undefined ? {} : { maquina }),
});
const rotulos = {
  pt: { vagas: "4 de 7", ausente: "não registrado", ram: "63% / 32 GB" },
  es: { vagas: "4 de 7", ausente: "no registrado", ram: "no registrado" },
  en: { vagas: "4 of 7", ausente: "not recorded", ram: "0%" },
} as const;

for (const tema of ["light", "dark"] as const) {
  test(`Folha B B-1 B-2 B-4 B-5 B-6: faixa responsiva em PT/EN/ES, tema ${tema}`, async ({ browser, start }) => {
    const app = await start();
    for (const [largura, altura] of [[1272, 649], [390, 844]] as const) {
      for (const idioma of ["pt", "en", "es"] as const) {
        // Inglês prova zero real e CPU ausente; espanhol prova ausência dos dois campos.
        const maquina: Maquina | undefined = idioma === "pt"
          ? { cpuPct: 27, ramPct: 63, ramTotalGb: 32 }
          : idioma === "en" ? { ramPct: 0 } : undefined;
        const page = await abreTelaEm(browser, app.url("/"), idioma, {
          prepara: async (p) => {
            await p.setViewportSize({ width: largura, height: altura });
            await p.emulateMedia({ colorScheme: tema });
            await p.clock.setFixedTime(new Date(AGORA));
            // Fixture F297 sintética; deixa o teste da faixa independente do diretório local do Vigia.
            await p.route("**/api/vigia", (route) => route.fulfill({ json: {
              ligado: true, situacao: "olhando", desde: AGORA, ultimaAcao: null,
              custoHoje: 0, custoHora: null, ligando: false, batida: AGORA,
              custoTotal: 0, modelo: "claude-haiku-5-5", esforco: "low",
              analisesHoje: 0, pediramOrdem: 0, ordensHoje: 0, respondidas: 0, propostas: 0,
            } }));
            await cena(p, { quadro: (periodo) => amostra(periodo, maquina) });
          },
          pronta: (p) => expect(p.getByTestId("vigia-faixa")).toBeVisible(),
        });
        const faixa = page.getByTestId("vigia-faixa");
        await expect(faixa.getByTestId("vigia-vagas")).toHaveText(rotulos[idioma].vagas);
        await expect(faixa.getByTestId("vigia-cpu")).toHaveText(idioma === "pt" ? "27%" : rotulos[idioma].ausente);
        await expect(faixa.getByTestId("vigia-ram")).toHaveText(rotulos[idioma].ram);
        await expect(faixa.getByTestId("vigia-agente")).toContainText("Claude Haiku 5.5");
        const medidas = await faixa.getByTestId("vigia-medidas").evaluate((el) => {
          const grupos = [...el.children];
          const caixa = el.getBoundingClientRect();
          return {
            height: caixa.height,
            fontSize: getComputedStyle(el).fontSize,
            lineHeight: getComputedStyle(el).lineHeight,
            columnGap: getComputedStyle(el).columnGap,
            iconWidths: [...el.querySelectorAll("svg")].map((svg) => svg.getBoundingClientRect().width),
            labelsAboveValues: grupos.every((g) => g.children[0]!.getBoundingClientRect().bottom <= g.children[1]!.getBoundingClientRect().top),
          };
        });
        expect(medidas).toMatchObject({
          height: largura === 390 ? 44 : 32,
          fontSize: largura === 390 ? "12px" : "13px",
          lineHeight: largura === 390 ? "14px" : "19px",
          columnGap: "8px",
          iconWidths: [14, 14, 14],
          ...(largura === 390 ? { labelsAboveValues: true } : {}),
        });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largura);
        if (largura === 1272) expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(altura);
        await page.context().close();
      }
    }
  });
}
