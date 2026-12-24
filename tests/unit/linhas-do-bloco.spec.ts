// F65 trace-na-ordem: quantas linhas inteiras cada bloco do painel mostra (anexo C, "Quantas linhas cabem"). Função pura, sem DOM.
import { describe, expect, test } from "vitest";
import { linhasDoBloco } from "../../src/lib/linhas-do-bloco";

// altura da linha do texto: 22 px (14/22). Área e parte fixa escolhidas para dar cabem = 10 (1272 × 649) e 8 (984 × 662).
const LINHA = 22;

describe("LB-1: a 1272 × 649 cabem 10 linhas e cada bloco mostra 5 quando os dois têm texto de sobra", () => {
  test("cabem 10: 5 e 5", () => {
    expect(linhasDoBloco({ alturaArea: 300, alturaFixa: 119, alturaLinha: LINHA, precisaA: 20, precisaB: 20 })).toEqual({ a: 5, b: 5 });
  });
});

describe("LB-2: a 984 × 662 cabem 8 linhas e cada bloco mostra 4", () => {
  test("cabem 8: 4 e 4", () => {
    expect(linhasDoBloco({ alturaArea: 300, alturaFixa: 163, alturaLinha: LINHA, precisaA: 20, precisaB: 20 })).toEqual({ a: 4, b: 4 });
  });
});

describe("LB-3: o que um bloco não usa, o outro ganha", () => {
  test("o segundo tem 2 linhas: o primeiro ganha o resto (8 de 10)", () => {
    expect(linhasDoBloco({ alturaArea: 300, alturaFixa: 119, alturaLinha: LINHA, precisaA: 20, precisaB: 2 })).toEqual({ a: 8, b: 2 });
  });
  test("o primeiro tem 2 linhas: o segundo ganha o resto (8 de 10)", () => {
    expect(linhasDoBloco({ alturaArea: 300, alturaFixa: 119, alturaLinha: LINHA, precisaA: 2, precisaB: 20 })).toEqual({ a: 2, b: 8 });
  });
});

describe("LB-4: com número ímpar de linhas, o primeiro bloco fica com a linha extra", () => {
  test("cabem 9: 5 no primeiro e 4 no segundo", () => {
    // 9 = 2 + piso((alturaArea − alturaFixa) / 22): área 300, parte fixa 137 → piso(163 / 22) = 7 → cabem 9
    expect(linhasDoBloco({ alturaArea: 300, alturaFixa: 137, alturaLinha: LINHA, precisaA: 20, precisaB: 20 })).toEqual({ a: 5, b: 4 });
  });
});

describe("LB-5: nunca menos de 6 linhas no total, e nunca linha pela metade", () => {
  test("área menor que o mínimo: cabem 6, 3 e 3", () => {
    expect(linhasDoBloco({ alturaArea: 100, alturaFixa: 90, alturaLinha: LINHA, precisaA: 20, precisaB: 20 })).toEqual({ a: 3, b: 3 });
  });
  test("parte fixa maior que a área não dá número negativo", () => {
    expect(linhasDoBloco({ alturaArea: 50, alturaFixa: 120, alturaLinha: LINHA, precisaA: 20, precisaB: 20 })).toEqual({ a: 3, b: 3 });
  });
  test("o número de linhas é sempre inteiro, mesmo com áreas quebradas", () => {
    for (let area = 120; area <= 700; area += 13) {
      const r = linhasDoBloco({ alturaArea: area, alturaFixa: 119, alturaLinha: LINHA, precisaA: 40, precisaB: 40 });
      expect(Number.isInteger(r.a) && Number.isInteger(r.b), `área ${area}`).toBe(true);
    }
  });
});

describe("LB-6: bloco sem texto não mostra nada", () => {
  test("sem texto nos dois: 0 e 0", () => {
    expect(linhasDoBloco({ alturaArea: 300, alturaFixa: 119, alturaLinha: LINHA, precisaA: 0, precisaB: 0 })).toEqual({ a: 0, b: 0 });
  });
  test("texto de uma linha só: 1, e o outro com o resto", () => {
    expect(linhasDoBloco({ alturaArea: 300, alturaFixa: 119, alturaLinha: LINHA, precisaA: 1, precisaB: 40 })).toEqual({ a: 1, b: 9 });
  });
});
