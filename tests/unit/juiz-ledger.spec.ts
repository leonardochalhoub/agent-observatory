import { join } from "node:path";
import { expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import { listRuns, runDetail, runTree } from "../../src/server/metrics";
import { config, ingest, tmp, writeLines } from "./helpers";

const ts = "2026-12-12T10:00:00.000Z";

test("juiz-ledger: julgamento lido do ledger, nunca inativo, ausente = null", async () => {
  const dir = tmp();
  const repo = join(dir, "repo");
  const base = { executor: "claude", judge: "codex" };
  writeLines(join(repo, "factory", "runs.jsonl"), [
    { ...base, task_id: "T-20261212-cheia", ts, wall_s: 60, verify: "UPHELD", passes: 2, judge_type: "adversarial-verification", judge_temperature: 0 },
    { ...base, task_id: "T-20261212-duracao", ts, duration_s: 30, verify: "REFUTED", passes: 0 },
    { ...base, task_id: "T-20261212-vazia", ts },
    { ...base, task_id: "T-20261212-inicio", started_at: "2026-12-12T09:00:00.000Z", ts },
  ]);
  const { db } = await ingest(config(dir, { factory_repos: [repo] }));
  const runs = listRuns(db);
  expect(runs.filter((r) => r.status === "idle")).toEqual([]);
  const of = (task: string, role: string) => {
    const r = runs.find((x) => x.taskId === `T-20261212-${task}` && x.role === role)!;
    return runDetail(db, r.id).run;
  };
  const seen = (task: string) => {
    const j = of(task, "judge");
    return [j.judgment, j.startedAt, j.endedAt];
  };
  expect(seen("cheia")).toEqual([{ verdict: "UPHELD", passes: 2, judgeType: "adversarial-verification", judgeTemperature: 0 }, "2026-12-12T09:59:00.000Z", ts]);
  expect(seen("duracao")).toEqual([{ verdict: "REFUTED", passes: 0, judgeType: null, judgeTemperature: null }, "2026-12-12T09:59:30.000Z", ts]);
  expect(seen("vazia")).toEqual([{ verdict: null, passes: null, judgeType: null, judgeTemperature: null }, null, ts]);
  expect(seen("inicio")[1]).toBe("2026-12-12T09:00:00.000Z");
  expect(of("cheia", "executor").judgment).toBeNull();
  db.close();
});

test("juiz-ledger: juiz criado por spawn não é filho, mas continua no total", async () => {
  const dir = tmp();
  const { db } = await ingest(config(dir));
  const add = db.raw.prepare("INSERT INTO run (external_id, source, role) VALUES (?, 'claude-code', ?)");
  const id = (ext: string, role: string | null) => Number(add.run(ext, role).lastInsertRowid);
  const [root, judge] = [id("raiz", null), id("juiz", "judge")];
  db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'x', 0, 'fabrica')").run(root, judge);
  db.raw.prepare("INSERT INTO usage (source, message_id, run_id, provider, output, src_path, src_line, read_at, origins) VALUES ('claude-code', 'm', ?, 'anthropic', 7, 'x', 1, 'x', '{}')").run(judge);
  const tree = runTree(db, root);
  const node = tree.nodes.find((n) => n.id === root)!;
  expect([node.hasChildren, node.subtree.tokens.output, tree.total.tokens.output]).toEqual([false, null, 7]);
  db.close();
});

test("juiz-ledger: banco já ingerido ganha o julgamento e perde o início inventado", async () => {
  const dir = tmp();
  const repo = join(dir, "repo");
  const row = { task_id: "T-20261212-velha", executor: "claude", judge: "codex", verify: "UPHELD" };
  writeLines(join(repo, "factory", "runs.jsonl"), [{ ...row, ts, duration_s: 30 }, { ...row, task_id: "T-20261212-sem", ts }, { ...row, task_id: "T-20261212-zero", ts, wall_s: 0 }]);
  const { db, cfg, dbPath } = await ingest(config(dir, { factory_repos: [repo] }));
  // o banco como a versão anterior o deixava
  db.raw.exec("DROP TABLE judgment; UPDATE run SET started_at = ended_at, start_path = end_path, start_line = end_line; PRAGMA user_version = 1");
  db.close();
  const old = openDb(dbPath, { readOnly: true });
  const any = listRuns(old)[0]!;
  expect([any.judgment, runDetail(old, any.id).run.judgment, runTree(old, any.id).nodes[0]!.judgment]).toEqual([null, null, null]);
  old.close();
  const next = openDb(dbPath);
  await ingestAll(next, cfg);
  const judge = (task: string) => listRuns(next).find((r) => r.taskId === task && r.role === "judge")!;
  expect([judge("T-20261212-velha").judgment?.verdict, judge("T-20261212-velha").startedAt]).toEqual(["UPHELD", "2026-12-12T09:59:30.000Z"]);
  expect([judge("T-20261212-sem").judgment?.verdict, judge("T-20261212-sem").startedAt]).toEqual(["UPHELD", null]);
  expect(judge("T-20261212-zero").startedAt).toBe(ts);
  next.close();
});

test("juiz-ledger: banco v1 relido troca o início derivado pelo started_at posterior", async () => {
  const dir = tmp();
  const repo = join(dir, "repo");
  const row = { task_id: "T-20261212-tarde", executor: "claude", judge: "codex", verify: "UPHELD" };
  // duas tentativas: a segunda sustentava o início v1 do supervisor (= fim), e o real dela é posterior ao da primeira
  writeLines(join(repo, "factory", "runs.jsonl"), [
    { ...row, ts: "2026-12-12T12:00:00.000Z", wall_s: 3600 },
    { ...row, ts: "2026-12-12T12:00:00.000Z", wall_s: 7200, started_at: "2026-12-12T11:30:00.000Z" },
  ]);
  const { db, cfg, dbPath } = await ingest(config(dir, { factory_repos: [repo] }));
  // o que a v1 gravava: ts - wall_s de cada linha; o supervisor fica com o menor
  db.raw.exec("DROP TABLE judgment; UPDATE run SET started_at = '2026-12-12T10:00:00.000Z'; PRAGMA user_version = 1");
  db.raw.exec("UPDATE run SET started_at = '2026-12-12T11:00:00.000Z' WHERE external_id IN ('fabrica:T-20261212-tarde:judge', 'fabrica:T-20261212-tarde:executor')");
  db.close();
  const next = openDb(dbPath);
  await ingestAll(next, cfg);
  const starts = listRuns(next).map((r) => [r.role, r.startedAt]).sort();
  expect(starts.filter((s) => s[0] === "supervisor")).toEqual([["supervisor", "2026-12-12T11:00:00.000Z"]]);
  expect(starts.filter((s) => s[0] === "judge")).toEqual([["judge", "2026-12-12T11:00:00.000Z"], ["judge", "2026-12-12T11:30:00.000Z"]]);
  next.close();
});
