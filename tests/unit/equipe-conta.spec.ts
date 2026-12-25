// Folha equipe-conta (tarefa 295, contrato T-20261225-equipe-conta): contas puras de src/lib/equipe.ts e as chaves `equipe` da config.
// Todo número esperado sai de conta feita antes (aritmética em script fora do repositório) e vem escrito no comentário ao lado.
// Repositório público: nenhum dado real aqui. Os salários são as faixas que o dono deu (P2). As horas de pessoa e as horas do
// dono são inventadas: H = [3068, 6136, 12272] e DONO = [40, 50, 60]. Com a equipe de 8 (rende 4,72; 4,72 × 6,5 = 30,68),
// H dá 100, 200 e 400 dias úteis, sem descontos.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { ajusta, contaEquipe, custoEquipeMes, custoPessoaMes, equipeDoConfig, itensPessoa, seuTempoReais, type Equipe, type EquipeCfg } from "../../src/lib/equipe";
import config from "../../config/tokenomics.json";

const CFG = (config as unknown as { equipe: EquipeCfg }).equipe;
const RAIZ = join(__dirname, "..", "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

const H: [number, number, number] = [3068, 6136, 12272];
const DONO: [number, number, number] = [40, 50, 60];
const SEM_HORAS = { H: null, dono: null };

// Descontos zerados: sem férias extra, sem mês de contratação, sem rampa. Prazo e custo voltam ao bruto.
const ZERADOS: EquipeCfg = {
  ...CFG,
  descontos: {
    ferias: { num: 1, den: 1, de: "teste" },
    contratar: { meses: 0, paga: false, de: "teste" },
    rampa: { meses: 0, paga: true, de: "teste" },
    espera: CFG.descontos.espera,
  },
};

const TRES: Equipe = equipeDoConfig(CFG, 3);
const OITO: Equipe = equipeDoConfig(CFG, 8);
const VINTE: Equipe = equipeDoConfig(CFG, 20);

// Tolerância de meio centavo: a conta arredonda só na tela, e o valor da spec é arredondado a centavo.
const centavo = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(0.005 + 1e-9);

describe("B-1: custo por mês e por ano, com a unidade (R-1, R-2)", () => {
  test("EQ-1 (B-1): a de 8 custa R$ 173.951 por mês e R$ 2.087.416 por ano; a de 3, R$ 77.571; a de 20, R$ 407.811", () => {
    // Conta feita antes, por pessoa, provável: Lead 30.103,08; Pleno 20.549,75; Gerente 26.918,64; Analista 15.773,08; Júnior 9.404,19.
    // De 3: 30.103,08 + 20.549,75 + 26.918,64 = 77.571,47. De 8: 2 Leads + 3 Plenos + 1 Júnior + 1 Gerente + 1 Analista = 173.951,33.
    // Ano: 173.951,33 × 12 = 2.087.415,95. De 20: 407.810,54.
    expect(Math.round(custoEquipeMes(CFG, TRES)[1])).toBe(77571);
    expect(Math.round(custoEquipeMes(CFG, OITO)[1])).toBe(173951);
    expect(Math.round(custoEquipeMes(CFG, VINTE)[1])).toBe(407811);
    centavo(contaEquipe(CFG, OITO, SEM_HORAS).custoAno, 2087415.95);
  });
});

describe("B-2: salários por faixa, da config (R-3)", () => {
  test("EQ-2 (B-2): salários por mês em baixo, provável e alto: de 3 [38.000, 43.000, 48.000]; de 8 [86.000, 94.000, 102.000]; de 20 [200.000, 218.000, 236.000]", () => {
    // Conta feita antes. De 8, baixo: 2 × 16.000 + 3 × 10.000 + 4.000 + 12.000 + 8.000 = 86.000. Provável: 2 × 17.000 + 3 × 11.000 + 4.000 + 15.000 + 8.000 = 94.000.
    // Alto: 2 × 18.000 + 3 × 12.000 + 4.000 + 18.000 + 8.000 = 102.000. As de 3 e 20 saem da mesma tabela.
    expect(contaEquipe(CFG, TRES, SEM_HORAS).salariosMes).toEqual([38000, 43000, 48000]);
    expect(contaEquipe(CFG, OITO, SEM_HORAS).salariosMes).toEqual([86000, 94000, 102000]);
    expect(contaEquipe(CFG, VINTE, SEM_HORAS).salariosMes).toEqual([200000, 218000, 236000]);
  });

  test("EQ-3 (B-2): por pessoa, provável: Lead 30.103, Gerente 26.919, Pleno 20.550, Analista 15.773, Júnior 9.404", () => {
    // Conta feita antes, ver EQ-1: os cinco valores arredondados a real.
    expect(Math.round(custoPessoaMes(CFG, "lider", 1))).toBe(30103);
    expect(Math.round(custoPessoaMes(CFG, "gerente", 1))).toBe(26919);
    expect(Math.round(custoPessoaMes(CFG, "pleno", 1))).toBe(20550);
    expect(Math.round(custoPessoaMes(CFG, "analista", 1))).toBe(15773);
    expect(Math.round(custoPessoaMes(CFG, "junior", 1))).toBe(9404);
  });
});

describe("B-3: nove itens por papel, cada um com de onde veio (R-4)", () => {
  test("EQ-4 (B-3): o Lead abre em nove itens que somam R$ 30.103,08, e cada um diz de onde veio", () => {
    const itens = itensPessoa(CFG, "lider", 1);
    expect(itens.map((i) => i.id)).toEqual(["salario", "decimo", "terco", "fgts", "inss", "vale", "saude", "odonto", "ppr"]);
    // Conta feita antes: 17.000; 17.000 ÷ 12 = 1.416,67; 17.000 ÷ 36 = 472,22; FGTS 8% de 18.888,89 = 1.511,11; INSS 27,8% = 5.251,11;
    // vale 1.000; saúde 709,50 × 2,79 = 1.979,51 (meio centavo); odonto 20 × 2,79 = 55,80; PPR 17.000 ÷ 12 = 1.416,67.
    const valores = [17000, 1416.67, 472.22, 1511.11, 5251.11, 1000, 1979.51, 55.8, 1416.67];
    itens.forEach((it, k) => centavo(it.valor, valores[k]!));
    centavo(
      itens.reduce((s, it) => s + it.valor, 0),
      30103.08,
    );
    for (const it of itens) expect(it.de, it.id).toMatch(/dono|lei|hipótese|Marsh|IBGE/);
  });
});

describe("B-4: equipe de 3, 8 ou 20 que muda com + e − (R-5)", () => {
  test("EQ-5 (B-4): as equipes de 3, 8 e 20 têm 3, 8 e 20 pessoas, e um Júnior a mais na de 8 leva o custo a R$ 183.355,52 por mês", () => {
    const pessoas = (eq: Equipe) => Object.values(eq).reduce((s, n) => s + n, 0);
    expect([pessoas(TRES), pessoas(OITO), pessoas(VINTE)]).toEqual([3, 8, 20]);
    // Conta feita antes: 173.951,33 + 9.404,19 = 183.355,52. A spec, em A-2, escreve 183.355 (truncado; ver a dúvida no contrato).
    centavo(custoEquipeMes(CFG, ajusta(CFG, OITO, "junior", 1))[1], 183355.52);
  });

  test("EQ-6 (B-4): ajusta move um papel com + e −, não deixa ninguém negativo e não muda a equipe de entrada", () => {
    const sem = ajusta(CFG, OITO, "junior", -1);
    expect(sem.junior).toBe(0);
    expect(ajusta(CFG, sem, "junior", -1).junior).toBe(0);
    expect(ajusta(CFG, OITO, "gerente", 1).gerente).toBe(2);
    expect(OITO.junior).toBe(1);
  });
});

describe("B-5: hora útil de 6,5 de 8, em dias úteis de 21 (R-6)", () => {
  test("EQ-7 (B-5): a hora útil é 6,5 e o mês tem 21 dias úteis, na config", () => {
    expect(CFG.horasUteisDia).toBe(6.5);
    expect(CFG.diasMes).toBe(21);
  });
});

describe("B-6: prazo em dias úteis e meses, e custo = prazo × custo por mês (R-7)", () => {
  test("EQ-8 (B-6): sem descontos, a de 8 leva 100, 200 e 400 dias úteis; custa R$ 767.683,58, R$ 1.656.679,32 e R$ 3.555.982,98", () => {
    // Conta feita antes: dias = H ÷ (4,72 × 6,5) = 100; 200; 400. Meses = dias ÷ 21. Custo = meses × 161.213,55; 173.951,33; 186.689,11.
    const p = contaEquipe(ZERADOS, OITO, { H, dono: DONO }).prazo!;
    expect(p.diasUteis[0]).toBeCloseTo(100, 6);
    expect(p.diasUteis[1]).toBeCloseTo(200, 6);
    expect(p.diasUteis[2]).toBeCloseTo(400, 6);
    centavo(p.custo[0], 767683.58);
    centavo(p.custo[1], 1656679.32);
    centavo(p.custo[2], 3555982.98);
  });

  test("EQ-9 (B-6): com os descontos da config, a de 8 leva 302,18 dias úteis e custa R$ 2.329.140,52 no provável", () => {
    // Conta feita antes: bruto = 200 ÷ 21 = 9,523810 meses. Prazo = bruto + bruto ÷ 11 (férias) + 1 (contratar) + 3 (rampa) = 14,389610 meses.
    // Dias úteis = 14,389610 × 21 = 302,181818. Custo = (bruto + bruto ÷ 11 + 3) × 173.951,33 = 13,389610 × 173.951,33 = 2.329.140,52.
    const c = contaEquipe(CFG, OITO, { H, dono: DONO });
    expect(c.prazo!.diasUteis[1]).toBeCloseTo(302.181818, 5);
    centavo(c.prazo!.custo[1], 2329140.52);
  });

  test("EQ-10 (B-6): o total do prazo e do custo é a soma das linhas, em cada cenário", () => {
    const p = contaEquipe(CFG, OITO, { H, dono: DONO }).prazo!;
    expect(p.linhas.map((l) => l.id)).toEqual(["trabalho", "ferias", "contratar", "rampa"]);
    for (const i of [0, 1, 2] as const) {
      expect(p.linhas.reduce((s, l) => s + l.meses[i]!, 0)).toBeCloseTo(p.meses[i]!, 9);
      expect(p.linhas.reduce((s, l) => s + l.custo[i]!, 0)).toBeCloseTo(p.custo[i]!, 6);
      expect(p.diasUteis[i]).toBeCloseTo(p.meses[i]! * CFG.diasMes, 9);
    }
  });

  test("EQ-11 (B-6, falha): sem quem construa, o prazo é vazio com o motivo 'falta quem construa', e o custo por mês continua", () => {
    // Gerente e analista custam e não constroem (D4): rende 0. Custo provável: 26.918,64 + 15.773,08 = 42.691,72.
    const c = contaEquipe(CFG, { gerente: 1, analista: 1 }, { H, dono: DONO });
    expect(c.prazo).toBeNull();
    expect(c.motivo).toBe("falta quem construa");
    centavo(c.custoMes[1], 42691.72);
  });
});

describe("B-7: o seu tempo, em reais (R-8)", () => {
  test("EQ-12 (B-7): 50 horas suas, com o custo de um Lead provável, valem R$ 11.026,77", () => {
    // Conta feita antes: 50 × 30.103,08 ÷ (21 × 6,5) = 50 × 30.103,08 ÷ 136,5 = 11.026,77.
    centavo(seuTempoReais(CFG, 50), 11026.77);
  });
});

describe("B-8: N vezes e só mão na massa, sobre horas brutas (R-9)", () => {
  test("EQ-13 (B-8): N = [86,67; 208; 520] e só mão na massa = [51,13; 122,72; 306,80], e os descontos não mudam nenhum dos dois", () => {
    // Conta feita antes: horas da equipe = dias brutos × 8 × 6,5 = 5.200; 10.400; 20.800.
    // N = [5.200 ÷ 60; 10.400 ÷ 50; 20.800 ÷ 40]. Mão na massa = [3.068 ÷ 60; 6.136 ÷ 50; 12.272 ÷ 40].
    const com = contaEquipe(CFG, OITO, { H, dono: DONO });
    const sem = contaEquipe(ZERADOS, OITO, { H, dono: DONO });
    expect(com.horasEquipe![0]).toBeCloseTo(5200, 6);
    expect(com.horasEquipe![1]).toBeCloseTo(10400, 6);
    expect(com.horasEquipe![2]).toBeCloseTo(20800, 6);
    expect(com.N![0]).toBeCloseTo(86.666667, 5);
    expect(com.N![1]).toBeCloseTo(208, 6);
    expect(com.N![2]).toBeCloseTo(520, 6);
    expect(com.maoNaMassa![0]).toBeCloseTo(51.133333, 5);
    expect(com.maoNaMassa![1]).toBeCloseTo(122.72, 6);
    expect(com.maoNaMassa![2]).toBeCloseTo(306.8, 6);
    expect(com.N).toEqual(sem.N);
    expect(com.maoNaMassa).toEqual(sem.maoNaMassa);
  });

  test("EQ-14 (B-8, falha): sem horas do dono (zero) o N e a mão na massa ficam vazios, e sem H não há prazo nem N, sem NaN", () => {
    const zero = contaEquipe(CFG, OITO, { H, dono: [40, 0, 60] });
    expect(zero.N).toBeNull();
    expect(zero.maoNaMassa).toBeNull();
    const semH = contaEquipe(CFG, OITO, { H: null, dono: DONO });
    expect(semH.prazo).toBeNull();
    expect(semH.N).toBeNull();
    centavo(semH.custoMes[1], 173951.33);
  });
});

describe("B-9: descontos da R-23 como parâmetros da config, linha por linha (decisão do coordenador, 25/12)", () => {
  test("EQ-15 (B-9): cada desconto diz a fonte; a férias vem da lei (CLT art. 130) e contratar e rampa são hipótese", () => {
    expect(CFG.descontos.ferias.de).toMatch(/lei/);
    expect(CFG.descontos.contratar.de).toMatch(/hipótese/);
    expect(CFG.descontos.rampa.de).toMatch(/hipótese/);
    expect(CFG.descontos.rampa.paga).toBe(true);
    expect(CFG.descontos.contratar.paga).toBe(false);
  });

  test("EQ-16 (B-9): com férias 13/12, contratar 2 meses sem pagar e rampa 1 mês paga, a de 8 (provável, bruto 9,523810 meses) tem cada linha e a soma certas", () => {
    // Conta feita antes: férias = bruto ÷ 12 = 0,793651 meses; contratar = 2; rampa = 1. Total = 9,523810 + 0,793651 + 2 + 1 = 13,317460 meses = 279,666667 dias úteis.
    // Custo: trabalho 9,523810 × 173.951,33 = 1.656.679,32; férias 0,793651 × 173.951,33 = 138.056,61; contratar 0 (sem pagamento); rampa 173.951,33.
    // Soma = 1.968.687,26.
    const cfg: EquipeCfg = {
      ...CFG,
      descontos: {
        ...CFG.descontos,
        ferias: { num: 13, den: 12, de: "teste" },
        contratar: { meses: 2, paga: false, de: "teste" },
        rampa: { meses: 1, paga: true, de: "teste" },
      },
    };
    const p = contaEquipe(cfg, OITO, { H, dono: DONO }).prazo!;
    const [trabalho, ferias, contratar, rampa] = p.linhas;
    expect(trabalho!.meses[1]).toBeCloseTo(9.52381, 5);
    expect(ferias!.meses[1]).toBeCloseTo(0.793651, 5);
    expect(contratar!.meses[1]).toBe(2);
    expect(rampa!.meses[1]).toBe(1);
    expect(p.meses[1]).toBeCloseTo(13.31746, 5);
    expect(p.diasUteis[1]).toBeCloseTo(279.666667, 4);
    centavo(trabalho!.custo[1]!, 1656679.32);
    centavo(ferias!.custo[1]!, 138056.61);
    expect(contratar!.custo[1]).toBe(0);
    centavo(rampa!.custo[1]!, 173951.33);
    centavo(p.custo[1]!, 1968687.26);
  });
});

describe("B-10: a espera entre tarefas não é número (decisão do coordenador, 25/12)", () => {
  test("EQ-17 (B-10): a espera é uma linha de texto, sem número, e não entra no prazo nem no custo", () => {
    expect(CFG.descontos.espera.texto).toBe("não descontada, sem fonte; isso favorece a equipe");
    expect(CFG.descontos.espera).not.toHaveProperty("meses");
    const p = contaEquipe(CFG, OITO, { H, dono: DONO }).prazo!;
    expect(p.linhas.map((l) => l.id)).not.toContain("espera");
  });
});

describe("Bordas", () => {
  test("entrada: equipe vazia não gera NaN, e H ausente dá prazo vazio, não zero", () => {
    const vazia = contaEquipe(CFG, {}, { H, dono: DONO });
    expect(vazia.prazo).toBeNull();
    expect(JSON.stringify(vazia)).not.toContain("NaN");
    expect(contaEquipe(CFG, OITO, { H: null, dono: null }).prazo).toBeNull();
  });

  test("legado: as chaves da config (cambio, fontes, fotos) continuam nela, e a equipe antiga (times) saiu (folha equipe-na-tela)", () => {
    const cfg = config as Record<string, unknown>;
    for (const k of ["cambio", "fontes", "fotos", "equipe"]) expect(cfg, k).toHaveProperty(k);
    expect(cfg).not.toHaveProperty("times");
  });

  test("colisao: um papel com zero pessoas sai do custo e não muda o prazo (gerente não constrói)", () => {
    // Gerente custa 26.918,64 por mês (provável) e rende 0: tirar um gerente tira só esse custo.
    const sem = contaEquipe(CFG, { ...OITO, gerente: 0 }, { H, dono: DONO });
    centavo(sem.custoMes[1], custoEquipeMes(CFG, OITO)[1] - 26918.64);
    expect(sem.prazo!.diasUteis).toEqual(contaEquipe(CFG, OITO, { H, dono: DONO }).prazo!.diasUteis);
  });

  test("tempo: o prazo em meses vira dias úteis com 21 da config, e não com 30 ou 22", () => {
    const p = contaEquipe(ZERADOS, OITO, { H, dono: DONO }).prazo!;
    // 100 dias úteis ÷ 21 = 4,761905 meses; por 21 volta a 100
    expect(p.meses[0]! * 21).toBeCloseTo(100, 6);
  });

  test("real: a config e a conta não trazem caminho pessoal, nome de repositório nem nome de projeto", () => {
    const codigo = ler("src/lib/equipe.ts") + ler("config/tokenomics.json");
    // padrões genéricos de caminho pessoal, sem nome de usuário nem de repositório no próprio teste
    expect(codigo).not.toMatch(/\/home\/|\/Users\/|\.local\/|\.orca\/|workspaces\//);
  });

  test("pura: src/lib/equipe.ts não lê disco, não faz rede e não toca no DOM", () => {
    expect(ler("src/lib/equipe.ts")).not.toMatch(/from "node:|require\(|fetch\(|readFileSync|document\./);
  });
});
