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
    expect(edges.filter((e) => e.kind === "evaluation").map((e) => [e.from, e.to, e.judged])).toEqual(expectations.judgeEdges);
    // as demais arestas passam inteiras; nenhuma outra toca um juiz
    const judges = new Set(inputs.nodes.filter((n: any) => n.role === "judge").map((n: any) => n.id));
    expect(edges.filter((e) => e.kind !== "evaluation")).toEqual(inputs.edges.filter((e: any) => !judges.has(e.from) && !judges.has(e.to)));
  });
});
