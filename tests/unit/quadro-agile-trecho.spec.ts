// Quadro por épico, item D (mover dentro da faixa): a tabela de casos como teste de unidade, sobre a coluna inventada.
// Números no lugar dos cartões: a1=1, b1=2, a2=3, b2=4, a3=5, b3=6 (a = faixa do épico A, b = faixa do épico B); "x" é a factory de fora.
// A chamada passa o `abaixoDe` da coluna INTEIRA (o cartão logo depois do ponto em que a pessoa soltou). Se uma linha não der, corrige-se a chamada, não a função.
import { describe, expect, it } from "vitest";
import { trechoDoArraste, trechoDoBotao } from "../../src/components/arrasto";

/** A coluna depois de mandar o trecho: o trecho vai para o topo e o resto segue na ordem de antes. */
const depois = (coluna: number[], trecho: number[]): number[] => [...trecho, ...coluna.filter((n) => !trecho.includes(n))];

describe("item D: mover dentro da faixa (tabela do anexo D)", () => {
  it("subir na faixa: solta a3 antes de a2 -> trecho a1 b1 a3, coluna a1 b1 a3 a2 b2", () => {
    // conta: sem a3 = [1,2,3,4]; a3 entra antes de a2 (3) = [1,2,5,3,4]; até a3 = [1,2,5]
    const coluna = [1, 2, 3, 4, 5];
    const trecho = trechoDoArraste(coluna, 5, 3);
    expect(trecho).toEqual([1, 2, 5]);
    // conta: [1,2,5] no topo, o resto na ordem: [1,2,5] + [3,4] = [1,2,5,3,4]
    expect(depois(coluna, trecho!)).toEqual([1, 2, 5, 3, 4]);
  });

  it("descer ao fim da faixa: solta a1 depois de a3 (antes de b3) -> trecho b1 a2 b2 a3 a1, coluna ... a1 b3", () => {
    // conta: sem a1 = [2,3,4,5,6]; a1 entra antes de b3 (6) = [2,3,4,5,1,6]; até a1 = [2,3,4,5,1]
    const coluna = [1, 2, 3, 4, 5, 6];
    const trecho = trechoDoArraste(coluna, 1, 6);
    expect(trecho).toEqual([2, 3, 4, 5, 1]);
    // conta: [2,3,4,5,1] + [6] = [2,3,4,5,1,6]
    expect(depois(coluna, trecho!)).toEqual([2, 3, 4, 5, 1, 6]);
  });

  it("botão Descer: a1 desce uma, à vista a1 a2 a3 -> trecho b1 a2 a1, coluna b1 a2 a1 b2 a3", () => {
    // conta: o vizinho de baixo à vista de a1 é a2 (3); depois de a2 vem b2 (4); a1 entra antes de b2: [2,3,1,4,5]; até a1 = [2,3,1]
    const coluna = [1, 2, 3, 4, 5];
    const trecho = trechoDoBotao(coluna, [1, 3, 5], 1, "descer");
    expect(trecho).toEqual([2, 3, 1]);
    // conta: [2,3,1] + [4,5] = [2,3,1,4,5]
    expect(depois(coluna, trecho!)).toEqual([2, 3, 1, 4, 5]);
  });

  it("botão Para o topo: b2 vai ao topo, à vista b1 b2 -> trecho b2, coluna b2 a1 b1 a2 a3", () => {
    // conta: o topo manda só o cartão: [4]; o resto segue na ordem: [4] + [1,2,3,5]
    const coluna = [1, 2, 3, 4, 5];
    const trecho = trechoDoBotao(coluna, [2, 4], 4, "topo");
    expect(trecho).toEqual([4]);
    expect(depois(coluna, trecho!)).toEqual([4, 1, 2, 3, 5]);
  });

  it("célula recolhida: a1 solta depois de a3 (antes de a4, o próximo da coluna) -> trecho a2 a3 a1, coluna a2 a3 a1 a4 a5", () => {
    // conta: sem a1 = [2,3,4,5]; a1 entra antes de a4 (4) = [2,3,1,4,5]; até a1 = [2,3,1]
    const coluna = [1, 2, 3, 4, 5];
    const trecho = trechoDoArraste(coluna, 1, 4);
    expect(trecho).toEqual([2, 3, 1]);
    // conta: [2,3,1] + [4,5] = [2,3,1,4,5]
    expect(depois(coluna, trecho!)).toEqual([2, 3, 1, 4, 5]);
  });

  it("factory escolhida: solta a2 antes de a1, à vista a1 a2 -> trecho x1 a2, coluna x1 a2 a1 x2", () => {
    // conta: x1=1, a1=2, x2=3, a2=4; sem a2 = [1,2,3]; a2 entra antes de a1 (2) = [1,4,2,3]; até a2 = [1,4]
    const coluna = [1, 2, 3, 4];
    const trecho = trechoDoArraste(coluna, 4, 2);
    expect(trecho).toEqual([1, 4]);
    // conta: [1,4] + [2,3] = [1,4,2,3]
    expect(depois(coluna, trecho!)).toEqual([1, 4, 2, 3]);
  });
});

describe("item D: o que o botão não manda", () => {
  it("subir no primeiro da célula não manda nada", () => {
    // conta: à vista [3,5], o 3 é o primeiro: não tem vizinho de cima, então null
    expect(trechoDoBotao([1, 2, 3, 4, 5], [3, 5], 3, "subir")).toBeNull();
  });
});
