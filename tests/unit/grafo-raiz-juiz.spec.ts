// F11 correção 3c: o juiz aberto por id é a raiz do próprio trace; o layout não pode deixar o grafo vazio (a página quebrava com `reading 'y'`).
// Mensagem esperada na base: "expected [] to deeply equal [ 7 ]" (o único nó é juiz, sai de `agents` e não ganha posição).
import { expect, it } from "vitest";
import { layoutGraph } from "../../src/lib/graph-layout";

const juiz = (id: number) => ({ id, role: "judge" });

it("GJ-1 a raiz que é juiz entra no grafo, na camada do supervisor", () => {
  const { nodes } = layoutGraph(7, [juiz(7)] as any, []);
  expect(nodes.map((n) => n.id)).toEqual([7]);
  expect(nodes[0]!.layer).toBe(1);
});

it("GJ-2 o juiz que não é a raiz segue acima do supervisor, como antes", () => {
  const { nodes } = layoutGraph(1, [{ id: 1, role: "supervisor" }, { id: 2 }, juiz(9)] as any, [{ from: 1, to: 2, kind: "spawn" }, { from: 1, to: 9, kind: "participated" }] as any);
  expect(Object.fromEntries(nodes.map((n) => [n.id, n.layer]))).toEqual({ 1: 1, 2: 2, 9: 0 });
});
