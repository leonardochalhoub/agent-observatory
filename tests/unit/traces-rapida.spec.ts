// F15a folha 2b (traces-rapida): a lista de traces não monta a árvore de cada sessão; mesmas linhas, bem mais rápido. Fixture sintética.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import * as metrics from "../../src/server/metrics";
import { runTree } from "../../src/server/metrics";
import { listTraces } from "../../src/server/traces";
import { tmp } from "./helpers";

const NOW = new Date(Date.UTC(2026, 11, 13, 15, 0, 0));
const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();

function seed(n: number) {
  const db = openDb(join(tmp(), "obs.db"));
  db.raw.exec("BEGIN");
  const run = db.raw.prepare("INSERT INTO run (id, external_id, source, name, role, started_at, ended_at, project, outcome) VALUES (?,?,?,?,?,?,?,?,?)");
  const edge = db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,'spawn','x',0,'x')");
  const use = db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, effort, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code',?,?,?,'anthropic',?,?,10,5,'f.jsonl',1,'x','{}')");
  const judgment = db.raw.prepare("INSERT INTO judgment (run_id, verdict, passes, judge_type, judge_temperature) VALUES (?,'UPHELD',1,'codigo',null)");
  for (let i = 1; i <= n; i++) {
    run.run(i, `r${i}`, "claude-code", i % 7 === 0 ? "juiz" : null, `Agente ${i}`, at(i), at(i + 50), `proj-${i % 3}`, i % 5 === 0 ? "done" : null);
    if (i > 1 && i % 7 !== 0) edge.run(i % 10 === 1 ? 1 : i - 1, i);
    use.run(`m${i}`, i, at(i + 1), i % 2 ? "claude-sonnet-5-5" : "claude-haiku-5-5", i % 3 ? "low" : null);
    if (i % 7 === 0) judgment.run(i);
  }
  db.raw.exec("COMMIT");
  return db;
}

describe("traces-rapida", () => {
  test("TRR-1 metrics exporta runSummaries: um resumo por sessão, igual ao nó de runTree", () => {
    const db = seed(40);
    expect(typeof (metrics as any).runSummaries, "runSummaries exportada").toBe("function");
    const got: Map<number, any> = (metrics as any).runSummaries(db);
    expect(got.size).toBe(40);
    for (const id of [1, 2, 7, 12, 35, 40]) {
      const node = runTree(db, id).nodes.find((n) => n.id === id)!;
      const s = got.get(id)!;
      expect([s.name, s.model, s.models, s.status, s.project, s.especialista]).toEqual([node.name, node.model, node.models, node.status, node.project, node.especialista]);
    }
  });

  test("TRR-2 as linhas da lista seguem iguais ao nó da própria sessão (nome, modelo, esforço, estado)", () => {
    const db = seed(40);
    const page = listTraces(db, { limit: 200 }, NOW);
    expect(page.count).toBe(40);
    for (const r of page.rows) {
      const node = runTree(db, r.id).nodes.find((n) => n.id === r.id)!;
      expect([r.name, r.model, r.effort, r.status], String(r.id)).toEqual([node.name, node.model, node.effort, node.status]);
    }
  });

  test("TRR-3 3000 sessões listam em menos de 2 s", () => {
    const db = seed(3000);
    const t0 = Date.now();
    const page = listTraces(db, { limit: 30 }, NOW);
    const ms = Date.now() - t0;
    expect(page.count).toBe(3000);
    expect(ms, `listTraces levou ${ms} ms`).toBeLessThan(2000);
  }, 60_000);
});
