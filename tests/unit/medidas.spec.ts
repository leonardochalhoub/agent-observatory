// T-20261222-centavo-chegada: `medidas()` (MD-1 a MD-4). Só números inventados; a conta de cada valor está ao lado.
// Interpolação de `quantil` (contas-tarefas.ts): posição = (n - 1) x p, entre o valor abaixo e o de cima.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { medidas, quantil } from "../../src/lib/medidas";

const perto = (a: number | null, b: number) => {
  expect(a).not.toBeNull();
  expect(a as number).toBeCloseTo(b, 9);
};

describe("medidas (chegada, B-3)", () => {
  test("MD-1: cem números conhecidos, dados em ordem inversa", () => {
    // conta: 1 a 100. mediana na posição 49,5 -> 50,5; p90 na 89,1 -> 90,1; p99 na 98,01 -> 99,01; maior 100
    const cem = Array.from({ length: 100 }, (_, i) => 100 - i);
    const m = medidas(cem);
    expect(m).not.toBeNull();
    expect(m?.casos).toBe(100);
    perto(m?.mediana ?? null, 50.5);
    perto(m?.p90 ?? null, 90.1);
    perto(m?.p99 ?? null, 99.01);
    expect(m?.maior).toBe(100);
  });

  test("MD-2: dez números, com p90 e p99 (dez já conta)", () => {
    // conta: 1 a 10. mediana na 4,5 -> 5,5; p90 na 8,1 -> 9,1; p99 na 8,91 -> 9,91; maior 10
    const dez = [7, 1, 10, 3, 9, 2, 8, 4, 6, 5];
    const m = medidas(dez);
    expect(m?.casos).toBe(10);
    perto(m?.mediana ?? null, 5.5);
    perto(m?.p90 ?? null, 9.1);
    perto(m?.p99 ?? null, 9.91);
    expect(m?.maior).toBe(10);
  });

  test("MD-3: nove números, sem p90 nem p99", () => {
    // conta: 1 a 9. mediana 5; maior 9; casos 9; p90 e p99 são null (menos de dez)
    const nove = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    expect(medidas(nove)).toEqual({ casos: 9, mediana: 5, p90: null, p99: null, maior: 9 });
  });

  test("MD-4: vazio é null; um número dá mediana e maior, sem p90 nem p99", () => {
    expect(medidas([])).toBeNull();
    expect(medidas([7])).toEqual({ casos: 1, mediana: 7, p90: null, p99: null, maior: 7 });
  });

  // T308 agentes-medidas: o quantil (posição (n − 1) × p) é o de src/lib/medidas.ts, sem cópia fora dele
  test("MD-5: quantil com interpolação e cem números conhecidos (1 a 100, em ordem)", () => {
    // conta: n = 100. p = 0,5 -> posição 49,5 -> 50 + 0,5 x (51 - 50) = 50,5
    // p = 0,9 -> posição 89,1 -> 90 + 0,1 x (91 - 90) = 90,1; p = 0,99 -> posição 98,01 -> 99 + 0,01 x (100 - 99) = 99,01
    const cem = Array.from({ length: 100 }, (_, i) => i + 1);
    perto(quantil(cem, 0.5), 50.5);
    perto(quantil(cem, 0.9), 90.1);
    perto(quantil(cem, 0.99), 99.01);
    // um valor só é o próprio valor em qualquer p
    expect(quantil([7], 0.9)).toBe(7);
  });

  test("MD-6: a interpolação (n − 1) × p mora só em src/lib/medidas.ts, sem cópia em src", () => {
    // o padrão `.length - 1) *` é a assinatura da conta; hoje aparece em contas-tarefas.ts e em relatorios.ts (duas cópias)
    const raiz = new URL("../../src/", import.meta.url);
    const arquivos = (readdirSync(raiz, { recursive: true }) as string[])
      .filter((f) => /\.(ts|tsx)$/.test(f))
      .filter((f) => f !== "lib/medidas.ts");
    const copias = arquivos.filter((f) => /\.length\s*-\s*1\)\s*\*/.test(readFileSync(new URL(f, raiz), "utf8")));
    expect(copias).toEqual([]);
  });
});
