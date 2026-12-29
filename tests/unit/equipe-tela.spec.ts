// Folha equipe-na-tela (T-20261222-equipe-na-tela): a ligação da aba à conta nova. `calc` lê H e as horas do dono do recorte
// e `contaDaEquipe` leva a equipe montada até a conta de src/lib/equipe.ts. Dados INVENTADOS (tests/e2e/tokenomics-dados.ts, DADOS_TRES).
// Cada número tem a conta ao lado, feita antes em script (aritmética), fora do repositório.
import { describe, expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { calc, contaDaEquipe, type ContasJson, type Filtro } from "../../src/lib/tokenomics";
import { equipeDoConfig, seuTempoReais, type EquipeCfg } from "../../src/lib/equipe";
import { Equipe } from "../../src/components/tokenomics/equipe";
import { define, type Idioma } from "../../src/lib/idioma";
import config from "../../config/tokenomics.json";
import { DADOS_TRES, JANELA } from "../e2e/tokenomics-dados";

const CFG = { equipe: (config as unknown as { equipe: EquipeCfg }).equipe };
const TUDO: Filtro = { de: JANELA.de, ate: JANELA.ate, f: "", t: null, time: 1 };
const c = calc(DADOS_TRES as unknown as ContasJson, CFG as never, TUDO);
const OITO = equipeDoConfig(CFG.equipe, 8);
const conta = contaDaEquipe(c, CFG as never, OITO);
const centavo = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(0.005 + 1e-9);

describe("ligação da aba à conta nova (B-5, B-6, B-7, B-8, B-11)", () => {
  test("EQ-T1 (B-6): o recorte 'tudo' dá H = [84, 102, 120] horas de pessoa (T1 a T5, com estimativa de produto)", () => {
    // 84 = 10 + 20 + 30 + 8 + 16; 102 = 12 + 24 + 36 + 10 + 20; 120 = 14 + 28 + 42 + 12 + 24 (baixo, provável, alto)
    expect(c.H).toEqual([84, 102, 120]);
  });

  test("EQ-T2 (B-6): as horas do dono no recorte são [20, 34, 28] (soma de 20 a 23/12)", () => {
    // 2 + 4 + 6 + 8 = 20; 4 + 7 + 9 + 14 = 34; 4 + 6 + 8 + 10 = 28
    expect(c.dono).toEqual([20, 34, 28]);
  });

  test("EQ-T3 (B-7): a equipe de 8 leva 87,63 dias úteis (4,17 meses) e custa R$ 551.896,89 no período", () => {
    // Dias brutos = H ÷ (4,72 × 6,5) = 2,738; 3,325; 3,911. Meses brutos = dias ÷ 21.
    // Prazo = bruto × 12/11 + 1 + 3 meses. Provável: 0,158 × 12/11 + 4 = 4,172709 meses → × 21 = 87,626882 dias úteis.
    // Custo = (bruto × 12/11 + 3) × 173.951,33 = 3,172709 × 173.951,33 = 551.896,89.
    expect(conta.prazo!.diasUteis[1]).toBeCloseTo(87.626882, 4);
    expect(conta.prazo!.meses[1]).toBeCloseTo(4.172709, 4);
    centavo(conta.prazo!.custo[1]!, 551896.89);
  });

  test("EQ-T4 (B-8, falha de dado): com a factory escolhida, a equipe e o custo são só dela, e o N não é calculado", () => {
    // Factory padaria: H = [60, 72, 84] (T1 a T3): 10 + 20 + 30; 12 + 24 + 36; 14 + 28 + 42. O dono é de todas as factories, e
    // as mensagens não dizem de qual factory são (D8): com factory escolhida, o N fica vazio.
    const so = calc(DADOS_TRES as unknown as ContasJson, CFG as never, { ...TUDO, f: "padaria" });
    expect(so.H).toEqual([60, 72, 84]);
    expect(contaDaEquipe(so, CFG as never, OITO).N).toBeNull();
  });

  test("EQ-T5 (B-6, N): o N vezes da equipe de 8 é 5,08 (com as horas do dono) e a mão na massa é 3,00", () => {
    // Horas da equipe = dias × 8 × 6,5 = 142,37; 172,88; 203,39. N = [142,37 ÷ 28; 172,88 ÷ 34; 203,39 ÷ 20] = [5,08; 5,08; 10,17].
    // Mão na massa = [84 ÷ 28; 102 ÷ 34; 120 ÷ 20] = [3,00; 3,00; 6,00].
    expect(conta.N![1]).toBeCloseTo(5.084746, 4);
    expect(conta.maoNaMassa![1]).toBeCloseTo(3.0, 6);
  });

  test("EQ-T6 (B-5, seu tempo): as 34 horas do dono, pelo custo de um Lead provável, valem R$ 7.498", () => {
    // 34 × 30.103,08 ÷ (21 × 6,5) = 34 × 30.103,08 ÷ 136,5 = 7.498,20.
    centavo(seuTempoReais(CFG.equipe, 34), 7498.2);
  });

  test("EQ-T7 (B-11): a conta da tela traz as três linhas de desconto e a espera, e a soma das linhas é o total", () => {
    const p = conta.prazo!;
    expect(p.linhas.map((l) => l.id)).toEqual(["trabalho", "ferias", "contratar", "rampa"]);
    expect(p.linhas.reduce((s, l) => s + l.meses[1]!, 0)).toBeCloseTo(p.meses[1]!, 9);
    expect(p.linhas.reduce((s, l) => s + l.custo[1]!, 0)).toBeCloseTo(p.custo[1]!, 6);
  });

  test("EQ-T8 (B-7, sem quem constrói): o gerente e o analista sozinhos não dão prazo, e a página diz 'falta quem construa'", () => {
    const sem = contaDaEquipe(c, CFG as never, { gerente: 1, analista: 1 });
    expect(sem.prazo).toBeNull();
    expect(sem.motivo).toBe("falta quem construa");
  });

  test("EQ-T9 (B-4/B-6, render do cartão): exatamente um dia usa o singular em PT, ES e EN", () => {
    const eqUmDia = {
      ...conta,
      prazo: {
        ...conta.prazo!,
        diasUteis: [1, 1, 1] as [number, number, number],
        meses: [1 / 21, 1 / 21, 1 / 21] as [number, number, number],
      },
    };
    const props = {
      c,
      eq: eqUmDia,
      cfg: CFG.equipe,
      quantos: OITO,
      padrao: OITO,
      tamanho: 8,
      de: JANELA.de,
      escolheTamanho: () => {},
      mudaQuantos: () => {},
      horasUteis: CFG.equipe.horasUteisDia,
      terceira: undefined,
      tudo: false,
      fontes: [],
      abre: () => {},
    };
    const esperado: [Idioma, string][] = [
      ["pt", "1,0 dia útil"],
      ["es", "1,0 día hábil"],
      ["en", "1.0 working day"],
    ];
    try {
      for (const [idioma, singular] of esperado) {
        define(idioma);
        expect.soft(renderToStaticMarkup(createElement(Equipe, props)), idioma).toContain(`<b>${singular}</b>`);
      }
    } finally {
      define("pt");
    }
  });
});
