// Folha risco-primeiro: do começo do SUPERVISOR até a primeira chamada ao modelo do primeiro especialista. Dados INVENTADOS.
import { expect, test } from "vitest";
import { primeiroEspecialista } from "../../src/server/risco";

const T = Date.UTC(2026, 11, 20, 12);
const run = (id: number, papel: string | null, role: string | null, inicio: number | null) => ({ id, papel, role, inicio });

test("RP-1: conta o primeiro filho que chamou o modelo, sem contar o juiz nem chamada anterior ao começo", () => {
  const runs = [run(1, "supervisor", null, T), run(2, "worker", null, T), run(3, "worker", null, T), run(4, "judge", "judge", T), run(5, "worker", null, T)];
  const chamadas = new Map([[2, T + 40_000], [3, T + 14_000], [4, T + 1_000], [5, T - 5_000]]);
  const filhos: [number, number][] = [[1, 2], [1, 3], [1, 4], [1, 5]];
  expect(primeiroEspecialista(runs, chamadas, filhos)).toEqual([{ id: 1, inicio: T, segundos: 14 }]);
});

test("RP-2: supervisor sem especialista, sem começo, ou quem não é supervisor não vira caso", () => {
  const runs = [run(1, "supervisor", null, T), run(2, "supervisor", null, null), run(3, "worker", null, T), run(4, "worker", null, T)];
  expect(primeiroEspecialista(runs, new Map([[4, T + 9_000]]), [[2, 4], [3, 4]])).toEqual([]);
});
