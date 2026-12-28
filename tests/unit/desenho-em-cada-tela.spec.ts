// F71 desenho-em-cada-tela (R-19): quantos cartões cabem inteiros numa fileira, pela largura da janela.
import { describe, expect, it } from "vitest";
import { porFileiraDaJanela } from "../../src/lib/graph-layout";

describe("porFileiraDaJanela", () => {
  // conta: floor((janela - 52 - 232 × 0,7) / (248 × 0,7)) + 1 = floor((janela - 214,4) / 173,6) + 1, entre 2 e 6
  it.each([
    [900, 4], // 685,6 / 173,6 = 3,95
    [984, 5], // 769,6 / 173,6 = 4,43
    [1200, 6], // 985,6 / 173,6 = 5,68
    [1272, 6], // 1057,6 / 173,6 = 6,09 daria 7: teto de 6
    [1082, 5], // 867,6 / 173,6 = 4,998
    [1083, 6], // 868,6 / 173,6 = 5,003
    [2560, 6], // teto
    [300, 2], // 85,6 / 173,6 daria 1: piso de 2
  ])("janela de %i px: %i por fileira", (janela, cartoes) => {
    expect(porFileiraDaJanela(janela)).toBe(cartoes);
  });
});
