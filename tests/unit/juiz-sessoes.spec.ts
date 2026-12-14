import { join } from "node:path";
import { expect, test } from "vitest";
import { listRuns, runTree } from "../../src/server/metrics";
import { config, ingest, tmp, writeLines } from "./helpers";
import { matchSessions, type Claim, type Candidate } from "../../src/server/sessions";

const at = (m: number) => `2026-12-12T10:${String(m).padStart(2, "0")}:00.000Z`;
const claim = (o: Partial<Claim> = {}): Claim => ({ id: 1, engine: "codex", taskId: "T-20261212-a", repo: "/r/repo", startedAt: at(10), endedAt: at(20), ...o });
const s = (o: Partial<Candidate> = {}): Candidate => ({ id: 100, source: "codex", taskId: null, cwd: "/r/orca/workspaces/repo/x", startedAt: at(11), endedAt: at(12), ...o });
const one = (c: Claim, list: Candidate[]) => matchSessions([c], list).get(c.id);

test("casa por worktree (inferida) e por task_id (direta)", () => {
  expect(one(claim(), [s()])).toEqual({ sessionId: 100, inferred: true });
  expect(one(claim(), [s({ cwd: "/r/repo" })])).toEqual({ sessionId: 100, inferred: true });
  expect(one(claim(), [s({ cwd: "/tmp/cvg-wt", taskId: "T-20261212-a-628440" })])).toEqual({ sessionId: 100, inferred: false });
  // barra final e `..` são a mesma pasta
  expect(one(claim({ repo: "/r/repo/" }), [s({ cwd: "/r/repo/src" })])).toEqual({ sessionId: 100, inferred: true });
  expect(one(claim(), [s({ cwd: "/r/x/../repo/" })])).toEqual({ sessionId: 100, inferred: true });
  expect((one(claim(), [s({ cwd: "/r/repo/../outro" })]) as { reason: string }).reason).toContain("nenhuma");
  // o identificador direto vence a sessão só inferida
  expect(one(claim(), [s(), s({ id: 101, taskId: "T-20261212-a" })])).toEqual({ sessionId: 101, inferred: false });
});

test("sem correspondência leva o motivo", () => {
  const none = (c: Claim, list: Candidate[]) => (one(c, list) as { reason: string }).reason;
  const nothing = "nenhuma sessão do motor no diretório e na janela";
  for (const o of [{ cwd: "/r/outro" }, { cwd: "/b/orca/workspaces/repo/x" }, { cwd: "/r/workspaces/repo/x" }, { cwd: "/r/repo-2" }, { taskId: "T-20261212-b" }, { taskId: "T-20261212-a-b" }, { source: "claude-code" }, { startedAt: at(5) }, { endedAt: at(25) }, { startedAt: null }])
    expect(none(claim(), [s(o)])).toBe(nothing);
  expect(none(claim({ startedAt: null }), [s()])).toBe("registro sem início ou fim");
  expect(none(claim({ engine: "gemini" }), [s()])).toBe("sessões deste motor não são lidas");
  expect(none(claim(), [s(), s({ id: 101 })])).toBe("mais de uma sessão possível na janela");
});

test("a mesma sessão nunca vale para dois registros", () => {
  const got = matchSessions([claim(), claim({ id: 2 })], [s()]);
  expect([...got.values()]).toEqual([{ reason: "sessão disputada por outro registro" }, { reason: "sessão disputada por outro registro" }]);
});

test("juiz e executor recebem modelo, tokens e custo da sessão, sem somar duas vezes", async () => {
  const dir = tmp();
  const repo = join(dir, "repo");
  writeLines(join(repo, "factory", "runs.jsonl"), [{ task_id: "T-20261212-a", executor: "claude", judge: "codex", verify: "UPHELD", ts: at(20), wall_s: 600 }]);
  const { db } = await ingest(config(dir, { factory_repos: [repo] }));
  const id = Number(db.raw.prepare("INSERT INTO run (external_id, source, cwd, started_at, ended_at) VALUES ('s', 'codex', ?, ?, ?)").run(repo, at(11), at(12)).lastInsertRowid);
  db.raw.prepare("INSERT INTO usage (source, message_id, run_id, provider, model, ts, output, src_path, src_line, read_at, origins) VALUES ('codex', 'm', ?, 'openai', 'modelo-x', ?, 7, 'x', 1, 'x', '{}')").run(id, at(11));
  const runs = listRuns(db);
  const of = (role: string) => runs.find((r) => r.source === "fabrica" && r.role === role)!;
  expect(of("judge").session).toMatchObject({ inferred: true, model: "modelo-x", tokens: 7 });
  expect(of("executor").session).toEqual({ reason: "nenhuma sessão do motor no diretório e na janela" });
  expect([of("supervisor").session, runTree(db, of("supervisor").id).total.tokens.total]).toEqual([null, null]);
  db.close();
});
