// Folha equipes-lado-a-lado (tarefa 295, contrato T-20261222-equipes-lado-a-lado): conta pura de src/lib/corrida.ts.
// Todo número esperado sai de conta feita antes (aritmética em script fora do repositório, com src/lib/equipe.ts) e vem escrito
// ao lado. Repositório público: nenhum dado real aqui. Os salários são as faixas que o dono deu; as horas e os tokens são inventados:
// H = [4800, 6000, 7200] (horas de pessoa da factory), DONO = [6, 8, 10] (horas do dono), N = 12 tarefas, US$ 2.000, 5 dias úteis
// do período (18 a 24/12, sem feriado), câmbio e custos vêm da config.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { contaEquipe, equipeDoConfig, type Cenario, type EquipeCfg } from "../../src/lib/equipe";
import { comExagero, custoFabrica, diasParaTerminar, eixo, faixaVezes, linhaEquipe, pontos, poucoParaComparar, ponto, uteisAte } from "../../src/lib/corrida";
import config from "../../config/tokenomics.json";

const CFG = (config as unknown as { equipe: EquipeCfg }).equipe;
const CAMBIO = (config as unknown as { cambio: { brlPorUsd: number } }).cambio.brlPorUsd;
const RAIZ = join(__dirname, "..", "..");

const H: Cenario = [4800, 6000, 7200];
const DONO: Cenario = [6, 8, 10];
const N = 12;
const USD = 2000;
const UTEIS = 5;
const FABRICA = custoFabrica(CFG, USD, CAMBIO, DONO);
const linha = (p: number) => linhaEquipe(CFG, equipeDoConfig(CFG, p), { H, dono: DONO, N, uteisDoPeriodo: UTEIS, fabrica: FABRICA });
// bruto, custo do mês e custo do período da equipe (provável): o que a régua usa
const parametros = (p: number) => {
  const l = linha(p);
  return { N, bruto: l.prazo!.linhas[0]!.meses[1], custoMes: l.custoMes[1], custoTotal: l.prazo!.custo[1], diasMes: CFG.diasMes };
};

describe("B-1: a equipe de 3, 8 e 20 ao lado da factory (R-15)", () => {
  test("CS-1: prazo, custo, custo por tarefa e vezes das três equipes para as mesmas 12 tarefas", () => {
    // Conta feita antes: de 3, rende 1,77; H provável 6.000 ÷ (1,77 × 6,5) = 521,5 horas úteis = 24,83 meses de trabalho.
    //   prazo = 24,83 × 12/11 + 4 = 31,09 meses = 652,9 dias úteis; custo = (24,83 × 12/11 + 3) × 77.571,47 = R$ 2.334.246.
    //   por tarefa = 2.334.246 ÷ 12 = R$ 194.520; termina no dia 939 (20/07/2029).
    // De 8, rende 4,72; bruto 9,31 meses; prazo 14,16 meses = 297,3 dias úteis; custo R$ 2.289.083; por tarefa R$ 190.757; termina no dia 424.
    // De 20, rende 11,8; bruto 3,73 meses; prazo 8,06 meses = 169,3 dias úteis; custo R$ 2.880.665; por tarefa R$ 240.055; termina no dia 239.
    // Factory: US$ 2.000 × 5,6568 + horas do dono × custo do Lead ÷ 136,5 = R$ 12.637 / R$ 13.078 / R$ 13.519.
    // Vezes (provável): custo ÷ factory = 178,5 (de 3), 175,0 (de 8), 220,3 (de 20).
    expect(FABRICA[0]).toBeCloseTo(12636.81, 1);
    expect(FABRICA[1]).toBeCloseTo(13077.88, 1);
    expect(FABRICA[2]).toBeCloseTo(13518.95, 1);

    const l3 = linha(3);
    expect(l3.prazo!.meses[1]).toBeCloseTo(31.0916, 3);
    expect(l3.prazo!.diasUteis[1]).toBeCloseTo(652.92, 1);
    expect(l3.prazo!.custo[1]).toBeCloseTo(2334245.98, 0);
    expect(l3.custoMes[1]).toBeCloseTo(77571.47, 0);
    expect(l3.porTarefa).toBeCloseTo(194520.5, 0);
    expect(l3.termina).toBe(939);
    expect(l3.vezes![1]).toBeCloseTo(178.488, 2);
    expect(l3.motivo).toBeNull();

    const l8 = linha(8);
    expect(l8.prazo!.meses[1]).toBeCloseTo(14.1593, 3);
    expect(l8.prazo!.diasUteis[1]).toBeCloseTo(297.35, 1);
    expect(l8.prazo!.custo[1]).toBeCloseTo(2289083.32, 0);
    expect(l8.porTarefa).toBeCloseTo(190756.94, 0);
    expect(l8.termina).toBe(424);
    expect(l8.vezes![1]).toBeCloseTo(175.0347, 2);

    const l20 = linha(20);
    expect(l20.prazo!.meses[1]).toBeCloseTo(8.0637, 3);
    expect(l20.prazo!.custo[1]).toBeCloseTo(2880664.75, 0);
    expect(l20.porTarefa).toBeCloseTo(240055.4, 0);
    expect(l20.termina).toBe(239);
    expect(l20.vezes![1]).toBeCloseTo(220.2700, 2);
  });
});

describe("B-2: a faixa de vezes e o exagero de 10 (R-17)", () => {
  test("CS-2: a faixa usa o provável de cada equipe, arredondado; o exagero corta para baixo", () => {
    // Provável: 178,49 (de 3), 175,03 (de 8), 220,27 (de 20). Menor 175,03 → 175; maior 220,27 → 220.
    // Com o exagero de 10, a de 8: 175,03 ÷ 10 = 17,5 → "mais de 17 vezes" (corta, não arredonda).
    expect(faixaVezes([178.49, 175.03, 220.27])).toEqual({ de: 175, ate: 220 });
    expect(comExagero(175.03, 10)).toBe(17);
    expect(comExagero(9.99, 10)).toBe(0);
  });
});

describe("B-3 e B-4: a régua e a conta do dia (R-16, anexo I)", () => {
  test("CS-3: no último dia do período ninguém entregou nada; em 12/07/2027 (dia 200) a de 3 tem 1 tarefa", () => {
    // Dia 0 = 24/12/2026. u = 5 + 0 = 5 dias úteis → 0,24 mês; x = max(0; 0,24 − 1) = 0; contratando; 0 tarefas, R$ 0.
    expect(ponto({ ...parametros(8), u: uteisAte(UTEIS, 0) })).toEqual({ tarefas: 0, reais: 0, parte: 0, contratando: true });
    // Dia 200 = 12/07/2027, de 3: u = 5 + 200 × 252/365 = 143,1 dias úteis → 6,81 meses; x = 5,81; e = 5,81²/12 = 2,81 (x < 6);
    //   parte = 2,81 × 11/12 ÷ 24,83 = 0,104; tarefas = parte inteira de 12 × 0,104 = 1; reais = 5,81 × 77.571 = R$ 450.957.
    const de3 = ponto({ ...parametros(3), u: uteisAte(UTEIS, 200) });
    expect(de3.tarefas).toBe(1);
    expect(de3.parte).toBeCloseTo(0.104, 3);
    expect(de3.reais).toBeCloseTo(450957, -1);
    expect(de3.contratando).toBe(false);
    // Dia 424 = 21/02/2028: a de 8 chega a 1 (todas as 12), e o custo do período é o total, nunca mais que ele.
    const de8 = ponto({ ...parametros(8), u: uteisAte(UTEIS, 424) });
    expect(de8.tarefas).toBe(12);
    expect(de8.parte).toBe(1);
    expect(de8.reais).toBeCloseTo(2289083.32, 0);
  });

  test("CS-4: a rampa tem duas partes: x²/12 até 6 meses, e x − 3 depois (contas com números pequenos)", () => {
    // Bruto 1 mês, custo do mês 100, custo do período 1.000, 10 tarefas, 21 dias por mês.
    // 3 meses: x = 2; e = 4/12 = 0,3333; parte = 0,3333 × 11/12 = 0,3056; tarefas = parte inteira de 3,056 = 3; reais = 2 × 100 = 200.
    const meio = ponto({ N: 10, bruto: 1, custoMes: 100, custoTotal: 1000, diasMes: 21, u: 21 * 3 });
    expect(meio).toEqual({ tarefas: 3, reais: 200, parte: expect.closeTo(0.30556, 4), contratando: false });
    // 10 meses: x = 9 (≥ 6); e = 9 − 3 = 6; parte = min(1; 6 × 11/12) = 1; tarefas = 10; reais = min(1.000; 9 × 100) = 900.
    expect(ponto({ N: 10, bruto: 1, custoMes: 100, custoTotal: 1000, diasMes: 21, u: 21 * 10 })).toEqual({ tarefas: 10, reais: 900, parte: 1, contratando: false });
  });

  test("CS-4b (tempo): um dia corrido depois do período são 252 ÷ 365 de dia útil, e 21 dias úteis fazem o mês", () => {
    expect(uteisAte(5, 0)).toBe(5);
    expect(uteisAte(5, 365)).toBe(257);
    expect(CFG.diasMes).toBe(21);
  });
});

describe("B-5: quando a equipe termina (R-15, R-16)", () => {
  test("CS-5: o primeiro dia corrido em que a parte chega a 1; ele já mostra todas as tarefas", () => {
    // Bruto 1, custo do mês 100, custo 1.000, 10 tarefas, 5 dias úteis no período. Parte = 1 em e × 11/12 = 1: x = 3,6157; meses = 4,6157;
    //   u = 96,9 dias úteis; dias corridos = (96,9 − 5) × 365/252 = 133,2, arredondado para cima: 134.
    const sint = { uteisDoPeriodo: UTEIS, N: 10, bruto: 1, custoMes: 100, custoTotal: 1000, diasMes: 21 };
    const dia = diasParaTerminar(sint);
    expect(dia).toBe(134);
    expect(ponto({ ...sint, u: uteisAte(UTEIS, dia! - 1) }).parte).toBeLessThan(1);
    expect(ponto({ ...sint, u: uteisAte(UTEIS, dia!) })).toMatchObject({ tarefas: 10, parte: 1 });
  });
});

describe("B-6: a factory e a equipe de 8 sem tarefa (R-8, R-18)", () => {
  test("CS-8: a factory é o token em reais mais as horas do dono ao custo do Lead; a equipe de 8 custa R$ 173.951 por mês", () => {
    // Factory provável: 2.000 × 5,6568 = 11.313,60; horas do dono 8 × 30.103,08 ÷ 136,5 = 1.764,28; soma 13.077,88.
    expect(custoFabrica(CFG, USD, CAMBIO, DONO)[1]).toBeCloseTo(13077.88, 1);
    // Sem tarefa, a equipe de 8 custa um mês: 173.951,33 → "R$ 174 mil".
    expect(linha(8).custoMes[1]).toBeCloseTo(173951.33, 0);
  });
});

describe("B-10: com pouca tarefa, o bloco avisa (A-8)", () => {
  test("CS-6: menos de 10 tarefas é pouco para comparar; com 10, já vale. Zero tarefas não dá NaN", () => {
    expect(poucoParaComparar(9)).toBe(true);
    expect(poucoParaComparar(10)).toBe(false);
    // entrada: N = 0 não tem custo por tarefa (null), nunca Infinity nem NaN
    const zero = linhaEquipe(CFG, equipeDoConfig(CFG, 8), { H, dono: DONO, N: 0, uteisDoPeriodo: UTEIS, fabrica: FABRICA });
    expect(zero.porTarefa).toBeNull();
    expect(zero.termina).not.toBeNaN();
  });
});

describe("B-13: pontos no gráfico (A-9, G)", () => {
  test("CS-7: até 400 tarefas, um ponto vale uma; acima, cada ponto vale o que cabe em 400", () => {
    expect(pontos(201)).toEqual({ vale: 1, quantos: 201 });
    expect(pontos(400)).toEqual({ vale: 1, quantos: 400 });
    // 401 tarefas: ceil(401 ÷ 400) = 2 por ponto; ceil(401 ÷ 2) = 201 pontos
    expect(pontos(401)).toEqual({ vale: 2, quantos: 201 });
  });
});

describe("B-14: as barras a partir de zero, com eixo em número redondo (G)", () => {
  test("CS-14: o eixo é o próximo múltiplo acima da maior faixa: 12 meses e R$ 1 milhão", () => {
    // Maior faixa de prazo (de 3): 36,51 meses → 48. Maior faixa de custo: R$ 3.037.250 → R$ 4.000.000.
    expect(eixo(36.51, 12)).toBe(48);
    expect(eixo(3037250.26, 1000000)).toBe(4000000);
    expect(eixo(0, 12)).toBe(12);
  });
});

describe("Bordas: falha, colisão, real", () => {
  test("CS-9 (falha): sem quem construa o prazo é vazio com o motivo, e sem horas do dono também; nunca um prazo infinito", () => {
    const sem = linhaEquipe(CFG, { gerente: 2 }, { H, dono: DONO, N, uteisDoPeriodo: UTEIS, fabrica: FABRICA });
    expect(sem.prazo).toBeNull();
    expect(sem.motivo).toBe("falta quem construa");
    expect(sem.termina).toBeNull();
    expect(sem.vezes).toBeNull();
    const semH = linhaEquipe(CFG, equipeDoConfig(CFG, 8), { H: null, dono: DONO, N, uteisDoPeriodo: UTEIS, fabrica: FABRICA });
    expect(semH.prazo).toBeNull();
    expect(semH.motivo).toBe("sem horas");
  });

  test("CS-10 (colisão): um gerente a mais custa e não muda o prazo, porque o gerente não constrói", () => {
    const sem = linhaEquipe(CFG, { lider: 1, pleno: 1 }, { H, dono: DONO, N, uteisDoPeriodo: UTEIS, fabrica: FABRICA });
    const com = linhaEquipe(CFG, { lider: 1, pleno: 1, gerente: 1 }, { H, dono: DONO, N, uteisDoPeriodo: UTEIS, fabrica: FABRICA });
    expect(com.prazo!.meses).toEqual(sem.prazo!.meses);
    expect(com.custoMes[1]).toBeGreaterThan(sem.custoMes[1]);
    // a conta da equipe de 3 sai da mesma função que a da página
    expect(contaEquipe(CFG, { lider: 1, pleno: 1, gerente: 1 }, { H, dono: DONO }).prazo!.meses[1]).toBeCloseTo(com.prazo!.meses[1], 9);
  });

  test("CS-11 (real): o módulo não lê disco nem rede, e não importa nada do sistema", () => {
    const texto = readFileSync(join(RAIZ, "src/lib/corrida.ts"), "utf8");
    expect(texto).not.toMatch(/from\s+["'](node:)?(fs|net|http|https|child_process|os|path)["']/);
    expect(texto).not.toMatch(/\bfetch\(/);
  });
});
