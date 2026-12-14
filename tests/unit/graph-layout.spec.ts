import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { layoutGraph, openView } from "../../src/lib/graph-layout";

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

describe("layoutGraph: fileiras", () => {
  const workers = (n: number, from = 2) => Array.from({ length: n }, (_, i) => ({ id: from + i, role: null as string | null }));
  const nodes = [{ id: 1, role: null }, ...workers(51), ...workers(8, 100).map((n) => ({ ...n, role: "judge" })), { id: 200, role: null }];
  const edges = [
    ...workers(51).map((w) => ({ from: 1, to: w.id, kind: "spawn" })),
    ...workers(8, 100).map((j) => ({ from: j.id, to: 1, kind: "participated" })),
    { from: 2, to: 200, kind: "spawn" },
  ];
  const placed = layoutGraph(1, nodes, edges).nodes;
  const rows = (layer: number) => {
    const ys = [...new Set(placed.filter((n) => n.layer === layer).map((n) => n.y))].sort((a, b) => a - b);
    return ys.map((y) => placed.filter((n) => n.layer === layer && n.y === y));
  };

  it("quebra em fileiras de no máximo 6, na ordem de entrada, um nó por agente", () => {
    expect(placed).toHaveLength(nodes.length);
    expect(rows(2)).toHaveLength(9);
    expect(rows(0).map((r) => r.length)).toEqual([6, 2]);
    expect(rows(2).flat().map((n) => n.id)).toEqual(workers(51).map((n) => n.id));
  });

  it("camadas em ordem, sem sobrepor, cada fileira centrada no supervisor", () => {
    const boss = placed.find((n) => n.id === 1)!;
    for (let layer = 1; layer <= 3; layer++) expect(rows(layer)[0]![0]!.y).toBeGreaterThan(rows(layer - 1).at(-1)![0]!.y);
    const all = [0, 1, 2, 3].flatMap(rows);
    all.slice(1).forEach((row, i) => expect(row[0]!.y - all[i]![0]!.y).toBeGreaterThanOrEqual(all[i]![0]!.layer === 0 ? 340 : 260));
    for (const row of all) {
      expect((row[0]!.x + row.at(-1)!.x) / 2).toBeCloseTo(boss.x);
      row.slice(1).forEach((n, i) => expect(n.x - row[i]!.x).toBeGreaterThanOrEqual(200));
    }
  });
});

describe("openView", () => {
  const at = (x: number, y: number) => ({ x, y });
  it("grafo pequeno abre inteiro em escala 1, supervisor centralizado e topo visível", () => {
    expect(openView([at(0, 0), at(0, 340)], 1000, 800)).toEqual({ zoom: 1, x: 425, y: 16 });
  });
  it("grafo grande não encolhe abaixo de 0.85 e abre no topo", () => {
    const view = openView([at(-500, -20), at(500, 3000)], 800, 600);
    expect(view.zoom).toBe(0.85);
    expect(view.x).toBeCloseTo(400 - 75 * 0.85);
    expect(view.y).toBeCloseTo(16 + 20 * 0.85);
  });
});
