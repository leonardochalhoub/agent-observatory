// Agile, pontos do dono (R-2, R-3, R-5, R-6, R-10): as três escalas, o tempo de cada número da de 1 a 5, a faixa e a classe do tempo medido.
// Função pura, sem banco nem pasta. Contas inventadas, todas escritas aqui:
//   dia útil = 8 h = 480 min (proposta, ver dúvidas); 4 h = 240 min; 30 min.
//   2 dias úteis = 2 x 480 = 960; 1 semana = 5 dias úteis = 5 x 480 = 2400; sprint = 10 dias úteis = 10 x 480 = 4800.
import { describe, expect, test } from "vitest";
import { ATE_CINCO, classe, comparar, faixaCinco, faixaDaMedida, faixaDo, pedeEpico, valorValido, VALORES } from "../../src/lib/escala-pontos";
import { medidas } from "../../src/lib/medidas";

// 10 casos de 60 a 600 min (de 60 em 60): mediana = (300 + 360) / 2 = 330; p90 = 540 + 0,1 x 60 = 546; maior = 600.
const dez = medidas([60, 120, 180, 240, 300, 360, 420, 480, 540, 600])!;
// 5 casos (menos de 10): sem p90; a faixa vai até o maior, 300. Mediana = 180.
const cinco = medidas([60, 120, 180, 240, 300])!;
// 3 casos de 480, 600 e 960 min: mediana = 600, maior = 960, sem p90.
const tres = medidas([480, 600, 960])!;

describe("EP-1 R-2: as três escalas e o valor de cada uma", () => {
  test("a atual vai de 1 a 21 com Fibonacci; a de 1 a 5 vai de 1 a 5; Fibonacci até 5 vai de 1, 2, 3 e 5", () => {
    expect(VALORES.fib).toEqual([1, 2, 3, 5, 8, 13, 21]);
    expect(VALORES.cinco).toEqual([1, 2, 3, 4, 5]);
    expect(VALORES.fib5).toEqual([1, 2, 3, 5]);
  });

  test("o valor só vale na escala em que foi dado: 4 é da de 1 a 5, não da atual; 8 continua 8 na atual (A-10)", () => {
    expect(valorValido(4, "cinco")).toBe(true);
    expect(valorValido(4, "fib")).toBe(false);
    expect(valorValido(8, "fib")).toBe(true);
    expect(valorValido(8, "cinco")).toBe(false);
    expect(valorValido(8, "fib5")).toBe(false);
  });

  test("escala desconhecida, valor como texto ou valor fora da lista não valem", () => {
    expect(valorValido(3, "xpto")).toBe(false);
    expect(valorValido("3", "fib")).toBe(false);
    expect(valorValido(null, "fib")).toBe(false);
  });
});

describe("EP-2 R-3: o tempo de cada número da escala de 1 a 5", () => {
  test("1 até 30 min, 2 até 4 h, 3 até 2 dias úteis, 4 até 1 semana, 5 a sprint inteira (em minutos: 30, 240, 960, 2400, 4800)", () => {
    expect(ATE_CINCO).toEqual({ 1: 30, 2: 240, 3: 960, 4: 2400, 5: 4800 });
  });

  test("a faixa de cada número começa onde acaba a do número de antes; o 1 começa em zero", () => {
    expect(faixaCinco(1)).toEqual({ desde: 0, ate: 30 });
    expect(faixaCinco(2)).toEqual({ desde: 30, ate: 240 });
    expect(faixaCinco(3)).toEqual({ desde: 240, ate: 960 });
    expect(faixaCinco(5)).toEqual({ desde: 2400, ate: 4800 });
  });
});

describe("EP-3 A-5: quem subestimou e quem superestimou", () => {
  test("seu 1 e nosso 3 com 90 min medidos: você ficou acima (subestimou) e nós abaixo (superestimamos)", () => {
    // 90 > 30 (faixa do 1 de 1 a 5): acima. Nosso 3 tem faixa de 600 a 960 (EP-4 mostra a conta): 90 < 600, abaixo.
    expect(comparar(90, { valor: 1, escala: "cinco" }, 3, { 3: tres })).toEqual({
      voce: "acima",
      nos: "abaixo",
      faixaVoce: { desde: 0, ate: 30 },
      faixaNos: { desde: 600, ate: 960 },
    });
  });

  test("dentro da faixa vale nos dois limites; abaixo do limite de baixo e acima do de cima saem fora", () => {
    const f = { desde: 240, ate: 960 };
    expect(classe(240, f)).toBe("dentro");
    expect(classe(960, f)).toBe("dentro");
    expect(classe(239, f)).toBe("abaixo");
    expect(classe(961, f)).toBe("acima");
  });

  test("sem tempo medido ou sem valor do dono, não há comparação: nunca um palpite", () => {
    expect(comparar(null, { valor: 1, escala: "cinco" }, 3, { 3: tres })).toBeNull();
    expect(comparar(90, null, 3, { 3: tres })).toBeNull();
  });

  test("sem nosso valor, a comparação traz só o lado do dono; o lado nosso fica null", () => {
    const r = comparar(90, { valor: 1, escala: "cinco" }, null, { 3: tres });
    expect(r).toMatchObject({ voce: "acima", nos: null, faixaNos: null });
  });
});

describe("EP-4 D7: a faixa da escala atual é a da mediana medida de cada tamanho", () => {
  test("a faixa de um tamanho vai da mediana ao p90; com menos de 10 casos, da mediana ao maior", () => {
    // 10 casos: mediana 330, p90 546 (conta no topo; a interpolação tem ponto flutuante, por isso toBeCloseTo). 5 casos: mediana 180, maior 300.
    const d = faixaDaMedida(dez);
    expect(d.desde).toBe(330);
    expect(d.ate).toBeCloseTo(546, 6);
    expect(faixaDaMedida(cinco)).toEqual({ desde: 180, ate: 300 });
  });

  test("a escala de Fibonacci até 5 usa as mesmas faixas da atual; a de 1 a 5 usa a tabela (EP-2)", () => {
    const faixas = { 3: cinco };
    expect(faixaDo(3, "fib", faixas)).toEqual({ desde: 180, ate: 300 });
    expect(faixaDo(3, "fib5", faixas)).toEqual({ desde: 180, ate: 300 });
    expect(faixaDo(3, "cinco", faixas)).toEqual({ desde: 240, ate: 960 });
  });

  test("tamanho sem nenhuma tarefa concluída não tem faixa: null, nunca zero", () => {
    expect(faixaDo(8, "fib", { 3: cinco })).toBeNull();
  });
});

describe("EP-5 R-6 e A-6: quando a história vira épico", () => {
  test("acima de 5 pede épico; 5 na escala atual também; 3 não; 5 na de 1 a 5 não, porque não é a escala atual", () => {
    expect(pedeEpico(8, "fib")).toBe(true);
    expect(pedeEpico(21, "fib")).toBe(true);
    expect(pedeEpico(5, "fib")).toBe(true);
    expect(pedeEpico(3, "fib")).toBe(false);
    expect(pedeEpico(5, "cinco")).toBe(false);
    expect(pedeEpico(5, "fib5")).toBe(false);
  });
});
