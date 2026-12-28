import { join } from "node:path";
import { expect, test } from "vitest";
import { derive } from "../../src/server/derive";
import { loadConfig } from "../../src/server/config";
import { listRuns, runTree } from "../../src/server/metrics";
import { config, ingest, tmp, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 26, 12, 0, 0) + s * 1000).toISOString();
const pasta = "/tmp/cvg-wt-synthetic-355";
const folha = "T-20261226-executor-historico-355";

function call(ref: string, seconds: number, argumentsText: string) {
  return { type: "response_item", timestamp: at(seconds), payload: { type: "function_call", name: "exec", call_id: ref, arguments: argumentsText } };
}

function result(ref: string, seconds: number, output: string) {
  // Codex grava um cabeçalho textual, Output: e linhas JSON independentes.
  const line = JSON.stringify({ chunk_id: `${ref}-chunk`, wall_time_seconds: 0.1, exit_code: 0, original_token_count: 12, output });
  return { type: "response_item", timestamp: at(seconds), payload: { type: "function_call_output", call_id: ref, output: `runner synthetic\nOutput:\n${line}\n` } };
}

async function scene(supervisors: string[], options: { genericOnly?: boolean; terminalFolder?: string } = {}) {
  const dir = tmp();
  const codexDir = join(dir, "codex");
  const supervisorCwd = `${dir}/repo`;
  for (const [i, supervisor] of supervisors.entries()) {
    const events: unknown[] = [
      { type: "session_meta", timestamp: at(0), payload: { session_id: supervisor, cwd: supervisorCwd, git: { branch: "main" } } },
      { type: "turn_context", timestamp: at(1), payload: { model: "gpt-6-luna", effort: "high" } },
    ];
    // O resultado de isolamento chega 9 s depois de o executor começar; confirmações repetidas permanecem no run.
    for (const [ref, called, returned] of [[`iso-${i}-1`, 108, 109], [`iso-${i}-2`, 115, 116]] as const) {
      events.push(call(ref, called, options.genericOnly
        ? "bash fatia3.sh loop T-20261226-executor-historico-355"
        : "printf 'synthetic executor start'"));
      events.push(result(ref, returned, options.genericOnly
        ? `NOTICE: workspace resembles ${pasta}-neighbor\n`
        : `isolation: worktree ${pasta} (branch loop/T-20261226-executor-historico-355-1)\n`));
    }
    for (const [ref, called, returned] of [[`end-${i}-1`, 159, 160], [`end-${i}-2`, 160, 161]] as const) {
      events.push(call(ref, called, "accept-task finalize executor"));
      const terminalFolder = options.terminalFolder ?? (options.genericOnly ? `${pasta}-neighbor` : pasta);
      const acceptedPath = `${terminalFolder}/cvg/tasks/${folha}.md`;
      events.push(result(ref, returned, `accept-task: ${acceptedPath}\nTASK_LOOP=LOCAL_SETTLED\nworktree removed\n`));
    }
    writeLines(join(codexDir, `${supervisor}.jsonl`), events);
  }

  // Codex executor sem nascimento global; a sessão termina em t=131, 29 s antes do resultado terminal.
  writeLines(join(codexDir, "executor.jsonl"), [
    { type: "session_meta", timestamp: at(100), payload: { session_id: "executor", cwd: pasta, git: { branch: "loop/T-20261226-executor-historico-355-1" } } },
    { type: "turn_context", timestamp: at(101), payload: { model: "gpt-6-codex", effort: "high" } },
    { type: "response_item", timestamp: at(131), payload: { type: "message", role: "assistant", content: "entrega sintética" } },
    { type: "event_msg", timestamp: at(131), payload: { type: "task_complete" } },
  ]);
  const cfg = config(dir, { codex_roots: [codexDir], factory_repos: [] });
  const { db } = await ingest(cfg);
  derive(db, loadConfig(cfg), null);
  const runs = new Map(listRuns(db).map((r) => [r.externalId, r]));
  return { db, runs };
}

test("Codex exec results paired by call_id prove the exact historical folder and terminal state", async () => {
  const { db, runs } = await scene(["supervisor"]);
  const executor = runs.get("executor")!;
  expect(executor.source).toBe("codex");
  expect(runs.get("supervisor")?.source).toBe("codex");
  const supervisorId = runs.get("supervisor")!.id;
  expect(db.raw.prepare("SELECT name, body FROM event WHERE run_id = ? AND type = 'tool_call' AND ref = 'iso-0-1'").get(supervisorId)).toMatchObject({ name: "exec", body: "printf 'synthetic executor start'" });
  expect(String((db.raw.prepare("SELECT body FROM event WHERE run_id = ? AND type = 'tool_result' AND ref = 'iso-0-1'").get(supervisorId) as { body: string }).body)).toContain('"output":"isolation: worktree /tmp/cvg-wt-synthetic-355');
  const edge = db.raw.prepare("SELECT evidence, inferred FROM edge WHERE to_id = ? AND kind = 'spawn'").get(executor.id) as { evidence: string; inferred: number } | undefined;
  expect(edge).toMatchObject({ inferred: 0 });
  expect(edge?.evidence).toContain("cvg-wt-synthetic-355");
  const worker = runTree(db, runs.get("supervisor")!.id).nodes.find((n) => n.externalId === "executor");
  expect(worker?.papel).toBe("worker");
  expect(worker?.estado.codigo).toBe("concluido");
  db.close();
});

test("generic shell loop text and a similar folder do not prove attribution or termination", async () => {
  const { db, runs } = await scene(["supervisor"], { genericOnly: true });
  const executor = runs.get("executor")!;
  expect(db.raw.prepare("SELECT from_id FROM edge WHERE to_id = ? AND kind = 'spawn'").get(executor.id)).toBeUndefined();
  const worker = runTree(db, runs.get("supervisor")!.id).nodes.find((n) => n.externalId === "executor");
  expect(worker?.estado.codigo).not.toBe("concluido");
  db.close();
});

test("terminal accept-task path for another folder cannot conclude the executor", async () => {
  const { db, runs } = await scene(["supervisor"], { terminalFolder: "/tmp/cvg-wt-other" });
  const worker = runTree(db, runs.get("supervisor")!.id).nodes.find((n) => n.externalId === "executor");
  expect(worker?.estado.codigo).not.toBe("concluido");
  db.close();
});

test("two supervisors with matching Codex exec results are rejected", async () => {
  const { db, runs } = await scene(["supervisor", "supervisor-b"]);
  const executor = runs.get("executor")!;
  expect(db.raw.prepare("SELECT from_id FROM edge WHERE to_id = ? AND kind = 'spawn'").get(executor.id)).toBeUndefined();
  db.close();
});
