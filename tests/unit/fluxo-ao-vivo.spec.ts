// a regra pura do pedido leve (5 s) e da fila de passagens (1,4 s). Sem servidor. Dados inventados (Loja Aurora).
import { describe, expect, test } from "vitest";
// @ts-ignore: o módulo ainda não existe na base; até lá o import falha (vermelho) sem quebrar o tsc do build
import { LEVE_MS, PASSO_MS, deveRecarregar, planejaFila } from "../../src/lib/fluxo-ao-vivo";

const novas = [
  { n: 3, etapa: "implementa" },
  { n: 4, etapa: "verifica" },
  { n: 5, etapa: "release" },
];

describe("fila das passagens novas", () => {
  test("B-1 devolve só as passagens com número maior que o último visto, na ordem do arquivo", () => {
    expect(planejaFila(novas, 3).map((l: { n: number }) => l.n)).toEqual([4, 5]);
    // novas ausente não derruba a fila: vira fila vazia
    expect(planejaFila(undefined as unknown as typeof novas, 3)).toEqual([]);
  });

  test("B-4 uma passagem já vista não entra de novo na fila", () => {
    expect(planejaFila([{ n: 4, etapa: "verifica" }], 4)).toEqual([]);
  });
});

describe("intervalos", () => {
  test("B-2 o pedido leve é a cada 5 s e cada passagem da fila sai 1,4 s depois da anterior", () => {
    expect(LEVE_MS).toBe(5_000);
    expect(PASSO_MS).toBe(1_400);
  });
});

describe("recomeço", () => {
  test("B-3 manda recarregar a conta quando o servidor pede recomeço ou quando o depois passou do número atual", () => {
    expect(deveRecarregar({ n: 10, recomeca: true, novas: [], estado: "lido" }, 4)).toBe(true);
    expect(deveRecarregar({ n: 10, recomeca: false, novas: [], estado: "lido" }, 12)).toBe(true);
    expect(deveRecarregar({ n: 10, recomeca: false, novas: [], estado: "lido" }, 10)).toBe(false);
  });
});
