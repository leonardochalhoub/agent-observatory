import { join } from "node:path";
import { expect, test } from "./app";
import { AGORA, avisosFalsos, cena, dashboardFalso } from "./dashboard-cena";
import { abreTelaEm } from "./idioma-tela";

const HORA = 3_600_000;
function cenaDosTempos(periodo: string) {
  const origem = (horas: number, custoCentavos: number) => ({
    horas, custoCentavos, ms: horas * HORA, execucoes: 1, semPreco: [],
    cobertura: { estado: "com-dados" },
  });
  const agentes = origem(546, 54600);
  const conversasVinculadas = origem(10, 100);
  const semVinculo = { ...origem(123, 100), cobertura: { estado: "sem-vinculo" } };
  return dashboardFalso(periodo, {
    tempo: { ms: 2019 * HORA, antes: null }, trabalho: { ms: 679 * HORA },
    origens: { agentes, conversasVinculadas, semVinculo, total: origem(679, 54800) },
    porFactory: {
      "fa-loja": {
        tempo: { ms: 600 * HORA, antes: null }, trabalho: { ms: 556 * HORA },
        custo: { nanoUsd: 547_000_000_000, antes: null, semPreco: 0, modelosSemPreco: [] }, execucoes: { total: 2, antes: null },
        aceite: { aceitas: 1, total: 2, antes: null },
        origens: { agentes, conversasVinculadas, semVinculo, total: origem(556, 54700) },
      },
    },
  });
}

const copias = [
  ["pt", "Dessas conversas, 123 h sem vínculo · ≈ US$ 1,00", "sem vínculo · fora desta factory · custa ≈ US$ 1,00"],
  ["es", "De esas conversaciones, 123 h sin vínculo · ≈ US$ 1,00", "sin vínculo · fuera de esta factory · cuesta ≈ US$ 1,00"],
  ["en", "Of those conversations, 123 h unlinked · ≈ US$ 1.00", "unlinked · outside this factory · costs ≈ US$ 1.00"],
] as const;

test("TSV-1 linha das conversas, alvo e encaixe na home nos três idiomas", async ({ browser, start }, info) => {
  test.setTimeout(120_000);
  const app = await start({ env: { FABRICA_AGORA_DIR: info.outputPath("agora") } });
  for (const [idioma, global, factory] of copias) {
    for (const tema of idioma === "pt" ? ["light", "dark"] as const : ["light"] as const) {
      const page = await abreTelaEm(browser, app.url("/"), idioma, {
        prepara: async (p) => {
          await p.clock.setFixedTime(new Date(AGORA));
          await avisosFalsos(p);
          await cena(p, { dashboard: cenaDosTempos });
        },
        pronta: (p) => expect(p.getByTestId("tempos-faixa")).toHaveAttribute("aria-busy", "false"),
      }, [390, 844], tema);
      await expect(page.getByTestId("quadro")).toHaveAttribute("aria-busy", "false");
      await page.evaluate(() => document.fonts.ready);
      const detalhe = page.getByTestId("tempo-semVinculo");
      const texto = (s: string | null) => s?.replace(/\s+/g, " ").trim();
      await expect.poll(async () => texto(await detalhe.textContent())).toBe(global);
      for (const [width, height] of [[390, 844], [1272, 649]] as const) {
        await page.setViewportSize({ width, height });
        const m = await page.getByTestId("tempos-faixa").evaluate((faixa) => {
          const el = (s: string) => faixa.querySelector(s)!;
          const box = (s: string) => el(s).getBoundingClientRect();
          const sem = '[data-testid="tempo-semVinculo"]';
          const conv = '[data-testid="tempo-conversas"]';
          const centro = (s: string) => (box(s).top + box(s).bottom) / 2;
          const medida = box(sem + " .tempo-medida");
          const moeda = el(sem + " .tempo-custo");
          return {
            largura: document.documentElement.scrollWidth, altura: document.documentElement.scrollHeight,
            linha: [box(sem).left, box(sem).right, box(sem).bottom],
            colunas: [box(".tempo-partes").left, box(".tempo-partes").right, box('[data-testid="tempo-total"]').top],
            alturaAlvo: box(sem + " a.abre").height, larguraAlvo: box(sem + " a.abre").width,
            fonte: getComputedStyle(el(sem)).fontSize, entrelinha: getComputedStyle(el(sem)).lineHeight,
            marcas: [
              centro(conv + " .tempo-marca") - centro(conv + " .tempo-numero"),
              centro(sem + " .tempo-marca") - (medida.top + medida.bottom) / 2,
            ],
            espaco: box(sem + " .tempo-unidade").left - box(sem + " .tempo-sem-vinculo-valor").right,
            moeda: getComputedStyle(moeda).whiteSpace,
          };
        });
        expect(m.largura).toBeLessThanOrEqual(width);
        expect(m.linha[2]).toBeLessThanOrEqual(height);
        expect(m.marcas.map(Math.abs)).toEqual([0, 0]);
        expect(m.espaco).toBe(4);
        expect(m.moeda).toBe("nowrap");
        if (width === 390) {
          expect(m.linha.slice(0, 2)).toEqual(m.colunas.slice(0, 2));
          expect(m.linha[2]).toBeLessThanOrEqual(m.colunas[2]!);
          expect(m.alturaAlvo).toBeGreaterThanOrEqual(44);
          expect(m.larguraAlvo).toBeGreaterThanOrEqual(44);
          expect([m.fonte, m.entrelinha]).toEqual(["12px", "16px"]);
        } else {
          expect(m.altura).toBeLessThanOrEqual(height);
        }
        if (idioma === "pt" && process.env.OBS_PROOF_DIR) {
          await page.screenshot({
            path: join(process.env.OBS_PROOF_DIR, `${width}x${height}-${tema}.png`),
            animations: "disabled",
            style: "footer .rodape-lado:first-child > span:first-child { visibility: hidden; }",
          });
        }
      }
      await page.goto(app.url("/?factory=fa-loja&periodo=semana"));
      await expect(detalhe.locator(".tempo-sem-vinculo-texto")).toHaveText(factory);
      await page.context().close();
    }
  }
});
