// Folha tempo-e-custo-na-resposta: as contas puras do bloco "Quanto leva e quanto custa" (src/server/contas-tarefas.ts).
// Números inventados e escritos à mão; a conta de cada expectativa está ao lado. Nenhum banco, nenhum arquivo.
import { expect, test } from "vitest";

/** Import dinâmico: a falta do módulo é a falha desta folha, com a mensagem dele. */
async function modulo(): Promise<any> {
  return import("../../src/server/contas-tarefas");
}

test("CT-1: o típico é a mediana com interpolação linear (posição (n-1) x p)", async () => {
  // T308 agentes-medidas: o quantil mora em src/lib/medidas.ts (não em contas-tarefas.ts); a conta não muda
  const { quantil } = await import("../../src/lib/medidas");
  // [10, 20, 30, 40]: p = 0,5 cai na posição 1,5 -> 20 + 0,5 x (30 - 20) = 25
  expect(quantil([10, 20, 30, 40], 0.5)).toBe(25);
  // [10, 20, 30, 40]: p = 0,9 cai na posição 2,7 -> 30 + 0,7 x (40 - 30) = 37
  expect(quantil([10, 20, 30, 40], 0.9)).toBeCloseTo(37, 10);
  // um valor só: o típico e o limite são ele mesmo
  expect(quantil([7], 0.9)).toBe(7);
});

test("CT-2: com menos de 10 valores, a medida diz poucas e não traz o 9 em cada 10 nem a média", async () => {
  const { resumoDaMedida } = await modulo();
  // quatro tarefas de 10, 20, 30 e 40 min: típico 25 (ver CT-1); 4 < 10, então p90 e média ficam null
  expect(resumoDaMedida([10, 20, 30, 40])).toEqual({ tipico: 25, p90: null, media: null, n: 4, poucas: true });
  // nove valores (1 a 9) ainda são poucas: típico 5; p90 e média null
  expect(resumoDaMedida([1, 2, 3, 4, 5, 6, 7, 8, 9])).toEqual({ tipico: 5, p90: null, media: null, n: 9, poucas: true });
});

test("CT-3: com 10 valores ou mais, a medida traz típico, 9 em cada 10 e média, e não diz poucas", async () => {
  const { resumoDaMedida } = await modulo();
  // valores 1 a 10: típico = posição 4,5 -> 5 + 0,5 x (6 - 5) = 5,5
  // 9 em cada 10 = posição 8,1 -> 9 + 0,1 x (10 - 9) = 9,1
  // média = (1 + 2 + ... + 10) / 10 = 55 / 10 = 5,5
  const m = resumoDaMedida([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(m.n).toBe(10);
  expect(m.poucas).toBe(false);
  expect(m.tipico).toBeCloseTo(5.5, 10);
  expect(m.p90).toBeCloseTo(9.1, 10);
  expect(m.media).toBeCloseTo(5.5, 10);
});

test("CT-4: sem nenhum valor, nada é zero: típico, limite e média ficam null e a quantidade é 0", async () => {
  const { resumoDaMedida } = await modulo();
  expect(resumoDaMedida([])).toEqual({ tipico: null, p90: null, media: null, n: 0, poucas: true });
});
