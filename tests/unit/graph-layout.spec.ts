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

  it("quebra em fileiras na ordem de entrada: 6 por fileira, um nó por agente", () => {
    expect(placed).toHaveLength(nodes.length);
    expect(rows(2)).toHaveLength(9);
    expect(rows(2).every((r) => r.length <= 6)).toBe(true);
    expect(rows(2).flat().map((n) => n.id)).toEqual(workers(51).map((n) => n.id));
  });

  it("juízes: até 6 numa fileira; acima disso, 12 por fileira", () => {
    const sizes = (count: number) => {
      const ids = workers(count, 100);
      const judges = layoutGraph(1, [{ id: 1, role: null }, ...ids.map((n) => ({ ...n, role: "judge" }))], ids.map((j) => ({ from: j.id, to: 1, kind: "participated" }))).nodes.filter((n) => n.layer === 0);
      return [...new Set(judges.map((n) => n.y))].map((y) => judges.filter((n) => n.y === y).length);
    };
    expect(sizes(6)).toEqual([6]);
    expect(sizes(83)).toEqual([12, 12, 12, 12, 12, 12, 11]);
  });

  it("com as alturas medidas, fileiras e vizinhos não se cruzam", () => {
    const heights = new Map(nodes.map((n, i) => [n.id, 120 + (i % 7) * 90]));
    const got = layoutGraph(1, nodes, edges, heights).nodes;
    for (const [i, a] of got.entries())
      for (const b of got.slice(i + 1)) {
        if (a.y === b.y) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(232 + 16);
        else {
          const [up, down] = a.y < b.y ? [a, b] : [b, a];
          expect(down.y - up.y).toBeGreaterThanOrEqual(heights.get(up.id)! + 24);
        }
      }
  });

  it("camadas em ordem, sem sobrepor, cada fileira centrada no supervisor", () => {
    const boss = placed.find((n) => n.id === 1)!;
    for (let layer = 1; layer <= 3; layer++) expect(rows(layer)[0]![0]!.y).toBeGreaterThan(rows(layer - 1).at(-1)![0]!.y);
    for (const row of [1, 2, 3].flatMap(rows)) {
      expect((row[0]!.x + row.at(-1)!.x) / 2).toBeCloseTo(boss.x);
      row.slice(1).forEach((n, i) => expect(n.x - row[i]!.x).toBeGreaterThanOrEqual(248));
    }
    const all = [1, 2, 3].flatMap(rows);
    all.slice(1).forEach((row, i) => expect(row[0]!.y - all[i]![0]!.y).toBeGreaterThanOrEqual(120));
  });
});

describe("openView", () => {
  const at = (layer: number, x: number, y: number) => ({ layer, x, y });
  it("enquadra da fileira de juízes mais próxima até a primeira de workers, no supervisor", () => {
    // as fileiras de juízes mais altas e as de workers mais baixas não entram na conta
    const view = openView([at(0, 0, -900), at(0, 0, -90), at(1, 0, 0), at(2, 0, 260), at(2, 0, 3000)], 1000, 800);
    expect(view).toEqual({ zoom: 1, x: 384, y: 106 });
  });
  it("tela baixa ou estreita encolhe até caber, sem passar de 0.7", () => {
    const rows = [at(0, 0, -90), at(1, 0, 0), at(2, -500, 260), at(2, 500, 260)];
    expect(openView(rows, 2000, 500).zoom).toBeCloseTo((500 - 32) / 600);
    expect(openView(rows, 1000, 900).zoom).toBeCloseTo(1000 / 1264);
    expect(openView(rows, 300, 200).zoom).toBe(0.7);
  });
  it("sem juízes e sem workers abre no supervisor", () => {
    // um cartão só: zoom 0,8 no máximo (F71 sobras-do-desenho); x = 500 − 116 × 0,8 = 407,2
    const view = openView([at(1, 0, 0)], 1000, 800);
    expect(view.zoom).toBeCloseTo(0.8);
    expect(view.x).toBeCloseTo(407.2);
    expect(view.y).toBe(16);
  });
});
