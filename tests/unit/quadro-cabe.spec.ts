// F63 (quadro-cabe): quantos cartões cabem na coluna fechada. Função pura, sem DOM. Alturas inventadas, da tabela do anexo A.
import { expect, test } from "vitest";
import { livreDaColuna, quantosCabem } from "../../src/lib/quadro-cabe";

const RODAPE = 49;
const TOPO = 310;

test("QC-1: a tabela da folha 4 dá a mesma quantidade em cada janela (vão de 6, folga de 8 até o rodapé)", () => {
  const casos: [string, number, number[], number][] = [
    ["1272 × 649, 115 e 151", 649, [115, 151], 2],
    ["1272 × 649, três de 115", 649, [115, 115, 115], 2],
    ["1272 × 649, 167 e 148", 649, [167, 148], 1],
    ["1248 × 790, quatro de 115", 790, [115, 115, 115, 115], 3],
    ["1920 × 1080, nove de 96", 1080, Array(9).fill(96), 6],
    ["1272 × 480, um de 115", 480, [115], 1],
  ];
  for (const [nome, janela, alturas, quantos] of casos) {
    expect(quantosCabem(livreDaColuna({ janela, rodape: RODAPE, topo: TOPO, pe: false }), alturas), nome).toBe(quantos);
  }
});

test("QC-2: a livre (273, 414, 704, 104) sai de janela, rodapé, 8 de folga, topo e 9 px de borda", () => {
  for (const [janela, livre] of [[649, 273], [790, 414], [1080, 704], [480, 104]] as const) expect(livreDaColuna({ janela, rodape: RODAPE, topo: TOPO, pe: false })).toBe(livre);
});

test("QC-3: o limite é exato: 236 px cabem dois de 115 com o vão de 6, 235 não", () => {
  expect(quantosCabem(236, [115, 115])).toBe(2);
  expect(quantosCabem(235, [115, 115])).toBe(1);
});

test("QC-4: a linha do pé, quando há, tira 32 px; o rodapé entra medido", () => {
  const sem = livreDaColuna({ janela: 649, rodape: RODAPE, topo: TOPO, pe: false });
  expect(sem - livreDaColuna({ janela: 649, rodape: RODAPE, topo: TOPO, pe: true })).toBe(32);
  expect(livreDaColuna({ janela: 649, rodape: 60, topo: TOPO, pe: false })).toBe(262);
});

test("QC-6: entrada: um cartão mais alto do que a janela mostra um, e a conta não devolve zero", () => {
  expect(quantosCabem(100, [1000])).toBe(1);
  expect(quantosCabem(100, [1000, 96])).toBe(1);
});

test("QC-7: legado: coluna sem cartão devolve 0, e não há setinha nem altura guardada para mostrar", () => {
  expect(quantosCabem(271, [])).toBe(0);
});

test("QC-8: colisao: duas colunas contam cada uma pela sua lista, em qualquer ordem de chamada", () => {
  const planejada = [115, 115, 115];
  const concluida = [167, 148];
  const primeiro = [quantosCabem(271, planejada), quantosCabem(271, concluida)];
  const invertido = [quantosCabem(271, concluida), quantosCabem(271, planejada)];
  expect(primeiro).toEqual([2, 1]);
  expect(invertido).toEqual([1, 2]);
});

test("QC-9: tempo: a mesma coluna mostra menos quando a janela encolhe e volta quando cresce", () => {
  const alturas = [115, 115, 115];
  const grande = quantosCabem(livreDaColuna({ janela: 790, rodape: RODAPE, topo: TOPO, pe: false }), alturas);
  const pequena = quantosCabem(livreDaColuna({ janela: 480, rodape: RODAPE, topo: TOPO, pe: false }), alturas);
  const de_novo = quantosCabem(livreDaColuna({ janela: 790, rodape: RODAPE, topo: TOPO, pe: false }), alturas);
  expect([grande, pequena, de_novo]).toEqual([3, 1, 3]);
});

test("QC-10: falha: janela tão baixa que a livre fica negativa ainda mostra um cartão", () => {
  const livre = livreDaColuna({ janela: 300, rodape: RODAPE, topo: TOPO, pe: false });
  expect(livre).toBeLessThan(0);
  expect(quantosCabem(livre, [115])).toBe(1);
});

test("QC-11: nunca devolve meio cartão nem um número maior que a soma permite", () => {
  for (let livre = 0; livre <= 900; livre += 7) {
    const k = quantosCabem(livre, [96, 115, 140]);
    expect(Number.isInteger(k)).toBe(true);
    expect(k).toBeGreaterThanOrEqual(1);
    if (k >= 2) expect([96, 115, 140].slice(0, k).reduce((a, b) => a + b, 0) + 6 * (k - 1)).toBeLessThanOrEqual(livre);
  }
});
