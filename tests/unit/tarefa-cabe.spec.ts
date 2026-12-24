// F64 folha tarefa-cabe: a conta que faz a página da tarefa caber numa janela (função pura, sem DOM).
import { describe, expect, it } from "vitest";
import { caixaDaTarefa } from "../../src/lib/tarefa-cabe";

// rodapé medido na página (49 px); `janela` é a altura da janela, em px
const RODAPE = 49;
const conta = (janela: number, topo: number, livreNaBarra: number, larguraLegenda: number, rodape = RODAPE) =>
  caixaDaTarefa({ janela, topo, rodape, livreNaBarra, larguraLegenda });

describe("caixa da tarefa cabe na janela", () => {
  // as sete linhas da tabela da conta (janela = altura; a largura só entra pelo que a tela já mediu)
  it.each([
    ["1272 × 649", 649, 169, 426, 191, 414, "barra"],
    ["1272 × 649, com a frase da tarefa em andamento", 649, 197, 426, 191, 386, "barra"],
    ["1272 × 649, legenda de cinco tipos", 649, 169, 426, 520, 414, "pe"],
    ["1272 × 649, legenda de cinco tipos e a frase", 649, 197, 426, 520, 386, "fora"],
    ["984 × 662", 662, 213, 138, 191, 383, "fora"],
    ["1920 × 1080", 1080, 169, 482, 191, 845, "barra"],
    ["1272 × 560, a página rola", 560, 169, 426, 191, 377, "barra"],
  ])("CB-1 %s: caixa %i e legenda %s", (_, janela, topo, livre, largura, caixa, legenda) => {
    expect(conta(janela, topo, livre, largura)).toEqual({ caixa, legenda });
  });

  it("CB-2: a legenda vai para a barra só com 16 px de folga depois dela", () => {
    expect(conta(649, 169, 207, 191).legenda, "191 + 16").toBe("barra");
    expect(conta(649, 169, 206, 191).legenda, "um px a menos vai ao pé").toBe("pe");
  });

  it("CB-3: o pé só entra com 340 px de desenho; um px a menos, a legenda sai", () => {
    expect(conta(646, 169, 0, 520)).toEqual({ caixa: 411, legenda: "pe" });
    expect(conta(645, 169, 0, 520)).toEqual({ caixa: 410, legenda: "fora" });
  });

  it("CB-4: a caixa arredonda para baixo, para não sobrar um px que mostre a barra de rolagem", () => {
    expect(conta(649.7, 169, 426, 191).caixa).toBe(414);
  });

  it("CB-5: sem rodapé na página, o rodapé vale zero e a caixa sobe até 17 px da base", () => {
    expect(conta(649, 169, 426, 191, 0)).toEqual({ caixa: 463, legenda: "barra" });
  });

  it("CB-6: janela baixa: a caixa não cai abaixo de 377 px, e a legenda sem lugar vai para fora", () => {
    expect(conta(560, 169, 138, 191)).toEqual({ caixa: 377, legenda: "fora" });
  });
});
