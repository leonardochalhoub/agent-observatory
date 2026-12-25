// painel-nota: quando a primeira fileira não cabe com a folga de cima de 16 px, a abertura do grafo usa uma folga menor.
import { expect, test } from "vitest";
import { openView } from "../../src/lib/graph-layout";

const NOS = [{ id: 1, layer: 1, x: 0, y: 0 }, { id: 2, layer: 2, x: 0, y: 260 }];
const ALTURAS = new Map([[1, 222], [2, 202]]);

test("PN-6: a fileira dos WORKERS termina dentro da área do grafo", () => {
  // fileira até 260 + 202 = 462; no zoom mínimo 0,7 são 323 px, que só cabem em 335 px com folga menor que 16
  const v = openView(NOS, 824, 335, ALTURAS);
  expect(v.zoom).toBeCloseTo(0.7);
  expect(v.y + 462 * v.zoom).toBeLessThanOrEqual(335);
  expect(v.y).toBeGreaterThanOrEqual(4);
  // com espaço, a folga continua 16
  expect(openView(NOS, 824, 600, ALTURAS).y).toBeCloseTo(16);
});
