// F63 (quadro-cabe): quantos cartões cabem na coluna fechada. Função pura, sem DOM. Alturas inventadas, da tabela do anexo A.
import { expect, test } from "vitest";
import { livreDaColuna, quantosCabem } from "../../src/lib/quadro-cabe";

const RODAPE = 49;
const TOPO = 310;

test("QC-1: a tabela do anexo A dá a mesma quantidade em cada janela", () => {
  const casos: [string, number, number, number[], number][] = [
    ["1272 × 649, três de 115", 649, TOPO, [115, 115, 115], 2],
    ["1272 × 649, 167 e 148 (o segundo daria 323)", 649, TOPO, [167, 148], 1],
    ["1248 × 790, quatro de 115", 790, TOPO, [115, 115, 115, 115], 3],
    ["1920 × 1080, nove de 96 (sete dariam 720)", 1080, TOPO, Array(9).fill(96), 6],
    ["1272 × 480, um de 115 e a página rola", 480, TOPO, [115], 1],
  ];
  for (const [nome, janela, topo, alturas, quantos] of casos) {
    const livre = livreDaColuna({ janela, rodape: RODAPE, topo, pe: false });
    expect(quantosCabem(livre, alturas), nome).toBe(quantos);
  }
});

test("QC-2: a livre do anexo A (271, 412, 702, 102) sai da conta de janela, rodapé, topo e 11 px de borda", () => {
  expect(livreDaColuna({ janela: 649, rodape: RODAPE, topo: TOPO, pe: false })).toBe(271);
  expect(livreDaColuna({ janela: 790, rodape: RODAPE, topo: TOPO, pe: false })).toBe(412);
  expect(livreDaColuna({ janela: 1080, rodape: RODAPE, topo: TOPO, pe: false })).toBe(702);
  expect(livreDaColuna({ janela: 480, rodape: RODAPE, topo: TOPO, pe: false })).toBe(102);
});

test("QC-3: o limite é exato: 238 px cabem dois de 115 com o vão de 8, 237 não", () => {
  expect(quantosCabem(238, [115, 115])).toBe(2);
  expect(quantosCabem(237, [115, 115])).toBe(1);
});

test("QC-4: a linha do pé, quando há, tira 32 px (24 de linha e 8 de vão)", () => {
  const sem = livreDaColuna({ janela: 649, rodape: RODAPE, topo: TOPO, pe: false });
  const com = livreDaColuna({ janela: 649, rodape: RODAPE, topo: TOPO, pe: true });
  expect(sem - com).toBe(32);
  expect(com).toBe(239);
  expect(quantosCabem(com, [115, 115])).toBe(2);
});

test("QC-5: o rodapé entra como parâmetro medido, não como número fixo", () => {
  expect(livreDaColuna({ janela: 649, rodape: 60, topo: TOPO, pe: false })).toBe(260);
  expect(quantosCabem(livreDaColuna({ janela: 649, rodape: 60, topo: TOPO, pe: false }), [115, 115])).toBe(2);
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
    if (k >= 2) expect([96, 115, 140].slice(0, k).reduce((a, b) => a + b, 0) + 8 * (k - 1)).toBeLessThanOrEqual(livre);
  }
});
