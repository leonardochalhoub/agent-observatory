// F64 um-supervisor-por-vez: com o painel aberto num agente da camada 1 (o SUPERVISOR), o enquadramento é o da abertura.
import { describe, expect, it } from "vitest";
import { openView, reenquadra } from "../../src/lib/graph-layout";

// um SUPERVISOR e uma fileira larga de workers, que não cabe inteira na largura
const NOS = [{ id: 1, layer: 1, x: -110, y: 0 }, ...Array.from({ length: 6 }, (_, i) => ({ id: 2 + i, layer: 2, x: -740 + i * 250, y: 180 }))];
const ALTURAS = new Map(NOS.map((n) => [n.id, 120]));

describe("reenquadra no SUPERVISOR", () => {
  it("devolve a abertura: ele no alto e a primeira fileira junto", () => {
    expect(reenquadra(NOS, 800, 343, ALTURAS, 1)).toEqual(openView(NOS, 800, 343, ALTURAS));
  });

  it("um worker continua sendo enquadrado com o SUPERVISOR, fora da abertura", () => {
    expect(reenquadra(NOS, 800, 343, ALTURAS, 2)).not.toEqual(openView(NOS, 800, 343, ALTURAS));
  });
});
