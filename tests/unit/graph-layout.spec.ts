import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { layoutGraph } from "../../src/lib/graph-layout";

const cases = readFileSync(new URL("../../factory/golden/grafo-layout.jsonl", import.meta.url), "utf8").trim().split("\n").map((l) => JSON.parse(l));

describe("layoutGraph: dataset dourado", () => {
  it.each(cases)("$tags.0", ({ inputs, expectations }) => {
    const { nodes, edges } = layoutGraph(inputs.root, inputs.nodes, inputs.edges);
    expect(Object.fromEntries(nodes.map((n) => [n.id, n.layer]))).toEqual(expectations.layers);
    // um nó por agente, posições sem sobreposição, y cresce com a camada
    expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length);
    expect(new Set(nodes.map((n) => `${n.x},${n.y}`)).size).toBe(nodes.length);
    for (const a of nodes) for (const b of nodes) expect(Math.sign(a.y - b.y)).toBe(Math.sign(a.layer - b.layer));
    expect(edges.filter((e) => e.kind === "evaluation").map((e: any) => [e.from, e.to, e.judged])).toEqual(expectations.judgeEdges);
    // as demais arestas passam inteiras; nenhuma outra toca um juiz
    const judges = new Set(inputs.nodes.filter((n: any) => n.role === "judge").map((n: any) => n.id));
    expect(edges.filter((e) => e.kind !== "evaluation")).toEqual(inputs.edges.filter((e: any) => !judges.has(e.from) && !judges.has(e.to)));
  });

  it("criação manda na camada, com qualquer ordem e quaisquer outras ligações", () => {
    let seed = 1;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let round = 0; round < 20000; round++) {
      const ids = Array.from({ length: 2 + random(7) }, (_, i) => i + 1);
      // floresta de criação (pai sempre menor que o filho), com pedaços soltos, mais handoffs quaisquer
      const spawn = ids.slice(1).flatMap((to) => (random(4) ? [{ from: 1 + random(to - 1), to, kind: "spawn" }] : []));
      const other = Array.from({ length: random(8) }, () => ({ from: ids[random(ids.length)]!, to: ids[random(ids.length)]!, kind: "handoff" }));
      const edges = [...spawn, ...other].map((e) => [random(1000), e] as const).sort((a, b) => a[0] - b[0]).map(([, e]) => e);
      const layer = new Map(layoutGraph(1, ids.map((id) => ({ id, role: null })), edges).nodes.map((n) => [n.id, n.layer]));
      for (const e of spawn) expect(layer.get(e.to), JSON.stringify(edges)).toBe(layer.get(e.from)! + 1);
      // sem criador é worker
      for (const id of ids.slice(1)) if (!spawn.some((s) => s.to === id)) expect(layer.get(id), JSON.stringify(edges)).toBe(2);
      // handoff e retorno não mudam camada de ninguém
      const bySpawn = layoutGraph(1, ids.map((id) => ({ id, role: null })), spawn).nodes;
      expect(new Map(bySpawn.map((n) => [n.id, n.layer])), JSON.stringify(edges)).toEqual(layer);
      // a ordem das arestas não muda camada
      const reversed = layoutGraph(1, ids.map((id) => ({ id, role: null })), [...edges].reverse()).nodes;
      expect(new Map(reversed.map((n) => [n.id, n.layer])), JSON.stringify(edges)).toEqual(layer);
    }
  });
});
