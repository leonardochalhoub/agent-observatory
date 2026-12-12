import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { listRuns, runTree } from "../../src/server/metrics";
import { allRuns, expected, expectMetric, fixtures, ingest, nodeOf, treeOf } from "./helpers";

let db: any;
beforeAll(async () => {
  db = (await ingest(fixtures().configPath)).db;
}, 60_000);
afterAll(() => db?.close());

const key = (e: any) => `${e.from}>${e.to}:${e.kind}`;

/** Arestas esperadas na árvore de `root`: as que saem de um nó alcançável a partir dele. */
function expectedOf(root: string): string[] {
  const all = [...expected.edges, ...expected.factoryEdges];
  const reach = new Set([root]);
  for (const id of reach) for (const e of all) if (e.from === id) reach.add(e.to);
  return all.filter((e: any) => reach.has(e.from)).map(key).sort();
}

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
      expect(t.edges.map((e: any) => key({ from: ext.get(e.from), to: ext.get(e.to), kind: e.kind })).sort(), root).toEqual(expectedOf(root));
      for (const e of t.edges) {
        expect(typeof e.evidence, `${root}: ${ext.get(e.from)}>${ext.get(e.to)}`).toBe("string");
        expect(e.evidence.trim(), `${root}: ${ext.get(e.from)}>${ext.get(e.to)}`).not.toBe("");
      }
    }
    for (const [id, want] of Object.entries<any>(expected.subtrees.nodes)) {
      const n = nodeOf(db, id);
      expectMetric(n.own, want.own, `${id}.own`);
      expectMetric(n.subtree, want.subtree, `${id}.subtree`);
    }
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
