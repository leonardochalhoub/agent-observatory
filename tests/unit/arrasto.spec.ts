// F61 cartao-arrasta (folha B): regras puras do arrasto e dos botões de posição. Sem DOM.
// Coluna de exemplo: a=1, b=2, c=3, d=4, e=5, na ordem de hoje. Cada trecho esperado tem a conta ao lado.
import { describe, expect, it } from "vitest";
import { ARRASTE_MINIMO, arrastou, trechoDoArraste, trechoDoBotao } from "../../src/components/arrasto";

const COLUNA = [1, 2, 3, 4, 5];

describe("arrastou: o arrasto começa a partir de 5 px (R-1, A-1)", () => {
  it("o limite é 5 px", () => {
    expect(ARRASTE_MINIMO).toBe(5);
  });

  it("4 px ainda é clique", () => {
    // conta: hypot(4, 0) = 4, menor que 5
    expect(arrastou({ x: 10, y: 10 }, { x: 14, y: 10 })).toBe(false);
  });

  it("5 px começa, na horizontal e na vertical", () => {
    // conta: hypot(5, 0) = 5 e hypot(0, 5) = 5, iguais a 5
    expect(arrastou({ x: 10, y: 10 }, { x: 15, y: 10 })).toBe(true);
    expect(arrastou({ x: 10, y: 10 }, { x: 10, y: 15 })).toBe(true);
  });

  it("3 px na horizontal e 4 px na vertical (distância 5) começa", () => {
    // conta: hypot(3, 4) = 5
    expect(arrastou({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(true);
  });
});

describe("trechoDoArraste: o trecho vai do topo da coluna até o cartão movido (A-1, A-2)", () => {
  it("subir: d solta entre a e b -> a d", () => {
    // conta: sem d = [1,2,3,5]; d entra antes de 2 = [1,4,2,3,5]; até 4 = [1,4]
    expect(trechoDoArraste(COLUNA, 4, 2)).toEqual([1, 4]);
  });

  it("descer: a solta entre c e d -> b c a", () => {
    // conta: sem a = [2,3,4,5]; a entra antes de 4 = [2,3,1,4,5]; até 1 = [2,3,1]
    expect(trechoDoArraste(COLUNA, 1, 4)).toEqual([2, 3, 1]);
  });

  it("para o topo: d vai antes de a -> d", () => {
    // conta: d entra antes de 1 = [4,1,2,3,5]; até 4 = [4]
    expect(trechoDoArraste(COLUNA, 4, 1)).toEqual([4]);
  });

  it("para o fim: a sem vizinho de baixo -> b c d e a", () => {
    // conta: sem a = [2,3,4,5]; a vai ao fim = [2,3,4,5,1]; até 1 = [2,3,4,5,1]
    expect(trechoDoArraste(COLUNA, 1, null)).toEqual([2, 3, 4, 5, 1]);
  });

  it("soltar no mesmo lugar não envia nada", () => {
    // conta: c fica antes de d, como já estava: a ordem não muda
    expect(trechoDoArraste(COLUNA, 3, 4)).toBeNull();
  });

  it("filtro ligado, à vista b d e: e solta entre b e d -> a b c e", () => {
    // conta: sem e = [1,2,3,4]; e entra antes de d = [1,2,3,5,4]; até 5 = [1,2,3,5]
    expect(trechoDoArraste(COLUNA, 5, 4)).toEqual([1, 2, 3, 5]);
  });

  it("filtro ligado, à vista a c: a solta depois de c -> b c a", () => {
    // conta: depois de c vem d; sem a = [2,3,4,5]; a entra antes de d = [2,3,1,4,5]; até 1 = [2,3,1]
    expect(trechoDoArraste(COLUNA, 1, 4)).toEqual([2, 3, 1]);
  });
});

describe("trechoDoBotao: o botão de posição anda um cartão à vista (R-11, A-4)", () => {
  it("para o topo manda o cartão ao topo da coluna", () => {
    // conta: igual a trechoDoArraste(COLUNA, 4, 1) = [4]
    expect(trechoDoBotao(COLUNA, COLUNA, 4, "topo")).toEqual([4]);
  });

  it("subir passa por cima do vizinho de cima -> a b d", () => {
    // conta: o vizinho de cima de d é c; d entra antes de c = [1,2,4,3,5]; até 4 = [1,2,4]
    expect(trechoDoBotao(COLUNA, COLUNA, 4, "subir")).toEqual([1, 2, 4]);
  });

  it("descer passa por baixo do vizinho de baixo -> a c b", () => {
    // conta: o vizinho de baixo de b é c; b entra depois de c = [1,3,2,4,5]; até 2 = [1,3,2]
    expect(trechoDoBotao(COLUNA, COLUNA, 2, "descer")).toEqual([1, 3, 2]);
  });

  it("já é o primeiro: subir e topo não enviam nada", () => {
    expect(trechoDoBotao(COLUNA, COLUNA, 1, "subir")).toBeNull();
    expect(trechoDoBotao(COLUNA, COLUNA, 1, "topo")).toEqual([1]);
  });

  it("já é o último: descer não envia nada", () => {
    expect(trechoDoBotao(COLUNA, COLUNA, 5, "descer")).toBeNull();
  });

  it("com filtro, subir pula o escondido: à vista 2, 4, 5; subir 4 -> a d", () => {
    // conta: o vizinho de cima à vista de 4 é 2; 4 entra antes de 2 = [1,4,2,3,5]; até 4 = [1,4]
    expect(trechoDoBotao(COLUNA, [2, 4, 5], 4, "subir")).toEqual([1, 4]);
  });

  it("com filtro, descer pula o escondido: à vista 2, 4, 5; descer 2 -> a c d b", () => {
    // conta: o vizinho de baixo à vista de 2 é 4; depois de 4 vem 5; 2 entra antes de 5 = [1,3,4,2,5]; até 2 = [1,3,4,2]
    expect(trechoDoBotao(COLUNA, [2, 4, 5], 2, "descer")).toEqual([1, 3, 4, 2]);
  });
});
