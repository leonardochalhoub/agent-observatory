import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { listRuns, runTree } from "../../src/server/metrics";
import { allRuns, expected, expectMetric, fixtures, ingest, ms, nodeOf, sumMetrics, treeOf } from "./helpers";

let db: any;
beforeAll(async () => {
  db = (await ingest(fixtures().configPath)).db;
}, 60_000);
afterAll(() => db?.close());

const key = (e: any) => `${e.from}>${e.to}:${e.kind}`;

/** Nós e arestas esperados na árvore de `root`: o que se alcança a partir dele. */
function expectedOf(root: string): { nodes: string[]; edges: string[] } {
  const all = [...expected.edges, ...expected.factoryEdges];
  const reach = new Set([root]);
  for (const id of reach) for (const e of all) if (e.from === id) reach.add(e.to);
  return { nodes: [...reach].sort(), edges: all.filter((e: any) => reach.has(e.from)).map(key).sort() };
}

/** own/subtree de qualquer nó, das sessões escritas à mão: subtree é a união do que se alcança por spawn. Sem sessão (Fábrica): sem chamada. */
function metricOf(ids: string[]) {
  const list = ids.map((id) => expected.sessions[id]).filter(Boolean);
  const starts = list.map((s: any) => s.startedAt).sort();
  const ends = list.map((s: any) => s.endedAt).sort();
  return { ...sumMetrics(list), startedAt: starts[0] ?? null, endedAt: ends.at(-1) ?? null };
}
function spawnReach(id: string): string[] {
  const reach = new Set([id]);
  for (const from of reach) for (const e of [...expected.edges, ...expected.factoryEdges]) if (e.from === from && e.kind === "spawn") reach.add(e.to);
  return [...reach];
}
function expectNodeMetric(got: any, want: any, label: string) {
  expectMetric(got, want, label);
  // sem chamada, os três são null (CONTRACT)
  const [start, end] = [ms(want.startedAt), ms(want.endedAt)];
  expect([ms(got.startedAt), ms(got.endedAt), got.durationMs], `${label} startedAt, endedAt, durationMs`).toEqual([start, end, start === null ? null : end! - start]);
}

// À mão, de make.ts. reasoning: só msg_solo_1 (40, repetida em 3 linhas) e o Codex informam; nas demais é null, não 0.
const REASONING: Record<string, number> = { "solo-main": 40, "codex-main": 100, "codex-dup": 0, "codex-edge": 0, "codex-bad": 0, "codex-legacy": 0, "codex-child": 0, "codex-judge": 0 };
const SUBTREE_REASONING: Record<string, number> = { ...REASONING, "codex-caller": 0 };
// agents = execuções distintas com chamadas: 1 por sessão, 0 na Fábrica; aqui só quem tem filhos por spawn
const SUBTREE_AGENTS: Record<string, number> = {
  "sup-main": 3, "six-main": 7, "time-parent": 2, "tree-main": 4, "agent-tree-w1": 2,
  "tree-bot-a": 2, "tree-cycle-x": 2, "tree-cycle-y": 2, "codex-caller": 2,
};

describe("relações", () => {
  test("E-REL em cada árvore, exatamente as arestas esperadas, cada uma com evidência; ciclo não trava", () => {
    const listed = (listRuns(db) as any[]).map((r) => r.externalId);
    expect(new Set(listed).size).toBe(listed.length);
    const runs = allRuns(db);
    for (const e of [...expected.edges, ...expected.factoryEdges]) for (const id of [e.from, e.to]) expect(runs.has(id), id).toBe(true);
    for (const [root, run] of runs) {
      const t: any = runTree(db, run.id);
      const ext = new Map<number, string>(t.nodes.map((n: any) => [n.id, n.externalId]));
      expect(ext.size, `${root}: nó repetido`).toBe(t.nodes.length);
      // lista, não Map: aresta duplicada aparece
      expect(t.edges.map((e: any) => key({ from: ext.get(e.from), to: ext.get(e.to), kind: e.kind })).sort(), root).toEqual(expectedOf(root).edges);
      expect([...ext.values()].sort(), root).toEqual(expectedOf(root).nodes);
      // todos os nós, também os intermediários vistos a partir de uma raiz acima
      for (const n of t.nodes) {
        const id = n.externalId;
        if (!expected.sessions[id]) expect(id.startsWith("fabrica:"), `${id} sem gabarito`).toBe(true);
        expectNodeMetric(n.own, metricOf([id]), `${root} > ${id}.own`);
        expectNodeMetric(n.subtree, metricOf(spawnReach(id)), `${root} > ${id}.subtree`);
        const one = expected.sessions[id] ? 1 : 0;
        expect([n.own.agents, n.own.tokens.reasoning], `${root} > ${id}.own agents, reasoning`).toEqual([one, REASONING[id] ?? null]);
        expect([n.subtree.agents, n.subtree.tokens.reasoning], `${root} > ${id}.subtree agents, reasoning`).toEqual([SUBTREE_AGENTS[id] ?? one, SUBTREE_REASONING[id] ?? null]);
        const hand = expected.subtrees.nodes[id];
        if (hand) {
          expectNodeMetric(n.own, hand.own, `${root} > ${id}.own (à mão)`);
          expectNodeMetric(n.subtree, hand.subtree, `${root} > ${id}.subtree (à mão)`);
        }
      }
      for (const e of t.edges) {
        expect(typeof e.evidence, `${root}: ${ext.get(e.from)}>${ext.get(e.to)}`).toBe("string");
        expect(e.evidence.trim(), `${root}: ${ext.get(e.from)}>${ext.get(e.to)}`).not.toBe("");
      }
    }
    for (const id of Object.keys(expected.subtrees.nodes)) expect(runs.has(id), id).toBe(true);
    for (const [id, want] of Object.entries<any>(expected.subtrees.executionTotals)) expectMetric(treeOf(db, id).total, want, `${id}.total`);
  }, 60_000);

  test("E-CX-REL juiz sem prova só participou; juiz com id na saída da ferramenta é filho", () => {
    const exec = treeOf(db, "codex-exec");
    expect(exec.nodes.map((n: any) => n.externalId)).toContain("codex-judge");
    expect(exec.edges).toHaveLength(1);
    expect(exec.edges[0].kind).toBe("participated");
    expect(exec.edges[0].inferred).toBe(true);
    expectMetric(exec.total, expected.sessions["codex-exec"], "codex-exec.total");
    expectMetric(nodeOf(db, "codex-exec").subtree, expected.sessions["codex-exec"], "codex-exec.subtree");

    const caller = nodeOf(db, "codex-caller");
    const [a, b] = [expected.sessions["codex-caller"], expected.sessions["codex-child"]];
    expectMetric(caller.subtree, { calls: a.calls + b.calls, nanoUsd: a.nanoUsd + b.nanoUsd, tokens: { total: a.tokens.total + b.tokens.total } }, "codex-caller.subtree");
    expect(treeOf(db, "codex-caller").edges.map((e: any) => e.kind)).toEqual(["spawn"]);
  });
});
