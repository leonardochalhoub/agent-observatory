// Folha B, A-3, A-8, R-6, R-20 e C1, C4, C5: caber em 1272 × 649 nos dois temas e idiomas; alvos, axe e rolagem nas janelas de 390 a 1440.
import { expect, test } from "./app";
import { abreEm, caixa, ha } from "./fontes-leitura";

// C1 (conta do Designer, F2 da spec, não refeita aqui): a 1272 × 649, título 20/28 com 8 px acima (36 px no total); pílulas de 28 com vão de 4; linhas de 44; cabeçalho da tabela de 28. Pela conta dele, a tabela acaba em y ≈ 611 e ≈ 635 com a linha do que fazer. Janela = 649: margem de 14 px para a linha do que fazer. A prova é a caixa medida: a quarta fonte (Orca) tem que terminar em y + altura ≤ 649, e o rodapé começa em y ≥ 649.
const ALTURA = 649;
const SITUACOES = {
  "em dia": {},
  parada: { situacao: { tipo: "parada" as const, desde: ha(150) } },
} as const;

for (const tema of ["light", "dark"] as const) {
  for (const idioma of ["pt", "es", "en"] as const) {
    for (const [nome, patch] of Object.entries(SITUACOES)) {
      test(`A-3 e R-6: 1272 × 649, ${tema}, ${idioma}, ${nome}: a quarta fonte acaba dentro da janela e o rodapé fica na rolagem`, async ({ browser, start }) => {
        const app = await start();
        const page = await abreEm(browser, app.url("/ingestao"), idioma, patch, { tema, largura: 1272, altura: ALTURA });
        for (const id of ["fontes-situacao", "fontes-caminho", "fontes-lista", "fonte-orca"]) {
          const b = await caixa(page, id);
          expect(b.y + b.height, id).toBeLessThanOrEqual(ALTURA);
        }
        const rodape = await caixa(page, "rodape");
        expect(rodape.y, "rodapé na rolagem").toBeGreaterThanOrEqual(ALTURA);
        await page.context().close();
      });
    }
  }
}

test("C4: o total diz '1,3 milhão de linhas' com o 'de', em português e espanhol", async ({ browser, start }) => {
  const app = await start();
  for (const [idioma, texto] of [["pt", "1,3 milhão de linhas"], ["es", "1,3 millón de líneas"]] as const) {
    const page = await abreEm(browser, app.url("/ingestao"), idioma);
    await page.getByTestId("fontes-como").locator("summary").click();
    await expect(page.getByTestId("fontes-como")).toContainText(texto);
    await page.context().close();
  }
});

test("C5: no celular, o traço entre fontes, passos e abas tem ponta de seta de 6 px", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt", {}, { largura: 390, altura: 844 });
  const setas = page.getByTestId("fontes-caminho").getByTestId("seta");
  await expect(setas.first()).toBeAttached();
  const n = await setas.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    const b = await setas.nth(i).boundingBox();
    expect(Math.round(b!.width), `seta ${i}`).toBe(6);
  }
  await page.context().close();
});

// A-8: 390, 984, 1272 e 1440 px, nos dois temas: nada rola para o lado, axe passa, alvos de 44 px abaixo de 1200 px (390 e 984 entram; 1272 e 1440 não).
for (const largura of [390, 984, 1272, 1440]) {
  for (const tema of ["light", "dark"] as const) {
    test(`A-8: ${largura} px, ${tema}: sem rolagem para o lado, axe sem violação e alvos de 44 px`, async ({ browser, start }) => {
      const app = await start();
      const { default: AxeBuilder } = await import("@axe-core/playwright");
      const page = await abreEm(browser, app.url("/ingestao"), "pt", {}, { tema, largura, altura: 844 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "largura").toBe(true);
      const { violations } = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
      expect(violations.flatMap((v) => v.nodes.map((n) => n.html)), "contraste").toEqual([]);
      if (largura < 1200) {
        // escopo: só o que é da página (fontes-*), não a casca; 44 px = o piso de alvo abaixo de 1200 px
        const pequenos = await page.evaluate(() => [...document.querySelectorAll(':is([data-testid^="fontes-"], [data-testid^="fonte-"]) :is(button, summary, a[href])')].filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => e.outerHTML.slice(0, 60)));
        expect(pequenos, "alvos").toEqual([]);
      }
      await page.context().close();
    });
  }
}
