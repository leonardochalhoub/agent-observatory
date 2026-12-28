// Filtro de Passos: por tipo e "só erros", sempre mantendo os ancestrais.
import { expect, test } from "vitest";
import { filterSpans } from "../../src/components/Spans";
import type { Span } from "../../src/server/spans";

const s = (id: string, depth: number, kind: Span["kind"], status: Span["status"] = null): Span => ({ id, depth, kind, name: id, startMs: null, durationMs: null, status });
const spans = [
  s("raiz", 0, "agente"),
  s("f1", 1, "ferramenta", "ok"),
  s("a2", 1, "agente"),
  s("m1", 2, "modelo"),
  s("a3", 2, "agente"),
  s("f2", 3, "ferramenta", "erro"),
  s("a4", 1, "agente"),
  s("f3", 2, "ferramenta", "ok"),
  s("f4", 1, "ferramenta", "erro"),
];
const ids = (kind: Span["kind"] | "", errors: boolean) => filterSpans(spans, kind, errors).map((x) => x.id);

test("sem filtro devolve tudo, na ordem", () => expect(ids("", false)).toEqual(spans.map((x) => x.id)));
test("só erros mantém os ancestrais e nenhum irmão", () => expect(ids("", true)).toEqual(["raiz", "a2", "a3", "f2", "f4"]));
test("por tipo mantém os ancestrais", () => {
  expect(ids("modelo", false)).toEqual(["raiz", "a2", "m1"]);
  expect(ids("agente", false)).toEqual(["raiz", "a2", "a3", "a4"]);
  expect(ids("ferramenta", false)).toEqual(["raiz", "f1", "a2", "a3", "f2", "a4", "f3", "f4"]);
});
test("tipo e só erros se somam; sem resultado fica vazio", () => {
  expect(ids("ferramenta", true)).toEqual(["raiz", "a2", "a3", "f2", "f4"]);
  expect(ids("modelo", true)).toEqual([]);
});
