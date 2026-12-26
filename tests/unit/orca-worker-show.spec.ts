import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { sincronizarWorkerShow, validarWorkerShow } from "../../src/server/adapters/orca-worker-show";
import { openDb } from "../../src/server/db";
import { derive } from "../../src/server/derive";
import { metricOfRuns } from "../../src/server/metrics";
import { tarefaArquitetura } from "../../src/server/tarefas";
import { tmp } from "./helpers";

const dispatch = (id: string, creatorDispatchId: string | null, taskId: string) => ({
  id, taskId, runId: "run-synth", creatorDispatchId,
});
const resposta = (id: string, creator: string | null, taskId: string, sessionId: string, terminal: string) => JSON.stringify({
  ok: true,
  result: {
    dispatch: dispatch(id, creator, taskId),
    worker: { dispatchId: id, effects: [{ kind: "terminal", action: "created", id: terminal, sessionId }] },
    terminalResource: { originDispatchId: id, ownerDispatchId: id },
  },
});

describe("prova oficial do worker-show", () => {
  const filho = resposta("ctx_c01d", "ctx_aaee", "task-child", "worker-session", "term-child");
  const pai = resposta("ctx_aaee", null, "task-parent", "supervisor-session", "term-parent");
  const filhoEsperado = { sessionId: "worker-session", taskId: "task-child", dispatchId: "ctx_c01d", runId: "run-synth" };
  const paiEsperado = { sessionId: "supervisor-session", taskId: "task-parent", dispatchId: "ctx_aaee", runId: "run-synth" };

  test("só aceita ids do worker-show oficial com sessões terminais exatas e o mesmo run", () => {
    expect(validarWorkerShow(filho, pai, filhoEsperado, paiEsperado)).toEqual({
      parentSessionId: "supervisor-session", parentDispatchId: "ctx_aaee", runId: "run-synth",
    });
    expect(validarWorkerShow("", pai, filhoEsperado, paiEsperado)).toBeNull();
    expect(validarWorkerShow(filho.replace("worker-session", "other-session"), pai, filhoEsperado, paiEsperado)).toBeNull();
    expect(validarWorkerShow(filho, pai.replace("run-synth", "run-other"), filhoEsperado, paiEsperado)).toBeNull();
    // A transferência posterior do terminal não apaga o efeito original que prova a criação.
    const transferido = filho.replace('"ownerDispatchId":"ctx_c01d"', '"ownerDispatchId":"ctx_later"');
    expect(validarWorkerShow(transferido, pai, filhoEsperado, paiEsperado)).not.toBeNull();
  });

  test("sem resposta oficial não liga; a resposta válida liga o WORKER Codex e soma seu custo uma vez", async () => {
    const dir = tmp();
    const db = openDb(join(dir, "synthetic.db"));
    const parentPrompt = "You are working inside Orca, a multi-agent IDE. You are a dispatched worker.\nYour coordinator's Orca session ID is: orca_session_id:coordinator-orca\nYour task ID is: task-parent\nYour Orca session ID is: orca_session_id:supervisor-session\n--dispatch-id ctx_aaee\n=== TASK ===\nPapel: supervisor Codex | python-developer";
    const childPrompt = "You are working inside Orca, a multi-agent IDE. You are a dispatched worker.\nYour coordinator's Orca session ID is: orca_session_id:supervisor-session\nYour task ID is: task-child\nYour Orca session ID is: orca_session_id:worker-session\n--dispatch-id ctx_c01d\n=== TASK ===\nPapel: worker Codex | python-developer";
    const insRun = db.raw.prepare("INSERT INTO run (external_id, source, project, cwd, task_id, started_at, observed_billing) VALUES (?, 'codex', 'synthetic', '/synthetic', ?, ?, 'tokens')");
    insRun.run("codex-parent-thread", "task-parent", "2026-12-26T10:00:00.000Z");
    insRun.run("codex-worker-thread", "task-child", "2026-12-26T10:00:01.000Z");
    const ids = db.raw.prepare("SELECT id FROM run ORDER BY id").all() as { id: number }[];
    const insEvent = db.raw.prepare("INSERT INTO event (run_id, type, name, body, src_path, src_line, read_at, key) VALUES (?, 'message', 'user', ?, 'synthetic', ?, '', ?)");
    insEvent.run(ids[0]!.id, parentPrompt, 1, "parent-prompt");
    insEvent.run(ids[1]!.id, childPrompt, 2, "child-prompt");
    const insUsage = db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('codex', ?, ?, '2026-12-26T10:00:02.000Z', 'openai', 'gpt-6-luna', ?, 10, 0, 0, 0, 'synthetic', ?, '', '[]')");
    insUsage.run("parent-cost", ids[0]!.id, 100, 3);
    insUsage.run("worker-cost", ids[1]!.id, 200, 4);
    const orca = { bots: [], chats: {}, worktrees: [], items: [{ uid: "u11", number: 11, owner: { botId: "bot", name: "Codex" }, title: "Synthetic Codex task", description: null, status: "in_progress", links: [], dispatches: [{ kind: "dispatch", ref: "ctx_aaee", latest: null, title: "Supervisor Codex", state: "working", agent: "codex", host: null, startedAt: 1, settledAt: null, report: null, pr: null }] }] } as any;
    db.raw.prepare("INSERT INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify(orca));
    const cfg = { billing_override: {}, factory_repos: [], nascimentos: null } as any;

    await sincronizarWorkerShow(db, join(dir, "missing-orca"));
    derive(db, cfg, orca);
    expect(db.raw.prepare("SELECT count(*) AS n FROM edge WHERE from_id = ? AND to_id = ? AND kind = 'spawn'").get(ids[0]!.id, ids[1]!.id)).toMatchObject({ n: 0 });
    expect(tarefaArquitetura(db, 11)!.tarefa.execucoes).toEqual([ids[0]!.id]);

    const bin = join(dir, "orca-mock");
    writeFileSync(bin, `#!/usr/bin/env node\nconst id = process.argv[process.argv.indexOf('--dispatch') + 1];\nconst data = ${JSON.stringify({ child: JSON.parse(filho), parent: JSON.parse(pai) })};\nconst result = id === 'ctx_c01d' ? data.child.result : data.parent.result;\nconsole.log(JSON.stringify({ok:true,result}));\n`);
    chmodSync(bin, 0o755);
    await sincronizarWorkerShow(db, bin);
    derive(db, cfg, orca);
    const page = tarefaArquitetura(db, 11)!;
    expect(page.tarefa.execucoes).toEqual([ids[0]!.id, ids[1]!.id]);
    expect(page.despachos[0]!.supervisor).toBe(ids[0]!.id);
    expect(page.despachos[0]!.execucoes).toContain(ids[1]!.id);
    expect(Number(page.tarefa.total.nanoUsd)).toBeGreaterThan(0);
    const custoProprio = Number(metricOfRuns(db, [ids[0]!.id]).nanoUsd) + Number(metricOfRuns(db, [ids[1]!.id]).nanoUsd);
    expect(custoProprio).toBeGreaterThan(0);
    expect(Number(page.tarefa.total.nanoUsd)).toBe(custoProprio);
    expect(page.tarefa.total.tokens.input).toBe(300);
    db.close();
  });

  test("avança a fila após quatro falhas antes de repetir os candidatos", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-26T12:00:00.000Z"));
    const dir = tmp();
    const db = openDb(join(dir, "queue.db"));
    const parentPrompt = "You are working inside Orca, a multi-agent IDE. You are a dispatched worker.\nYour coordinator's Orca session ID is: orca_session_id:coordinator-session\nYour task ID is: task-parent\nYour Orca Session ID is: orca_session_id:supervisor-session\n--dispatch-id ctx_aaee\n=== TASK ===\nPapel: supervisor Codex";
    const insRun = db.raw.prepare("INSERT INTO run (external_id, source, project, cwd, task_id, started_at, observed_billing) VALUES (?, 'codex', 'synthetic', '/synthetic', ?, ?, 'tokens')");
    insRun.run("parent", "task-parent", "2026-12-26T10:00:00.000Z");
    const insEvent = db.raw.prepare("INSERT INTO event (run_id, type, name, body, src_path, src_line, read_at, key) VALUES (?, 'message', 'user', ?, 'synthetic', ?, '', ?)");
    insEvent.run(1, parentPrompt, 1, "parent");
    db.raw.prepare("INSERT INTO meta (key, value) VALUES ('orca_worker_show_proofs', '[]')").run();
    for (let i = 1; i <= 8; i++) {
      insRun.run(`child-${i}`, `task-${i}`, `2026-12-26T10:00:0${i}.000Z`);
      insEvent.run(i + 1, `You are working inside Orca, a multi-agent IDE. You are a dispatched worker.\nYour coordinator's Orca session ID is: orca_session_id:supervisor-session\nYour task ID is: task-${i}\nYour Orca Session ID is: orca_session_id:worker-${i}\n--dispatch-id ctx_000${i}\n=== TASK ===\nPapel: worker Codex`, i + 1, `child-${i}`);
    }
    const bin = join(dir, "orca-queue-mock");
    const calls = join(dir, "calls.log");
    writeFileSync(bin, `#!/usr/bin/env node
const fs = require('node:fs');
const id = process.argv[process.argv.indexOf('--dispatch') + 1];
if (id !== 'ctx_aaee') fs.appendFileSync(${JSON.stringify(calls)}, id + '\\n');
const n = Number(id.slice(-1));
if (id !== 'ctx_aaee' && n <= 4) { console.error('synthetic failure'); process.exit(1); }
const parent = id === 'ctx_aaee';
const task = parent ? 'task-parent' : 'task-' + n;
const session = parent ? 'supervisor-session' : 'worker-' + n;
const result = {
  dispatch: { id, taskId: task, runId: 'run-synth', creatorDispatchId: parent ? null : 'ctx_aaee' },
  worker: { dispatchId: id, effects: [{ kind: 'terminal', action: 'created', id: parent ? 'term-parent' : 'term-' + n, sessionId: session }] },
  terminalResource: { originDispatchId: id, ownerDispatchId: id },
};
console.log(JSON.stringify({ ok: true, result }));
`);
    chmodSync(bin, 0o755);
    await sincronizarWorkerShow(db, bin);
    const primeira = readFileSync(calls, "utf8").trim().split("\n").slice(0, 4).sort();
    vi.setSystemTime(new Date("2026-12-26T12:01:00.000Z"));
    await sincronizarWorkerShow(db, bin);
    const segunda = readFileSync(calls, "utf8").trim().split("\n").slice(primeira.length).sort();
    const meta = db.raw.prepare("SELECT value FROM meta WHERE key = 'orca_worker_show_proofs'").get();
    vi.useRealTimers();
    db.close();
    expect(primeira).toEqual(["ctx_0001", "ctx_0002", "ctx_0003", "ctx_0004"]);
    expect(meta).toBeDefined();
    expect(segunda).toEqual(["ctx_0005", "ctx_0006", "ctx_0007", "ctx_0008"]);
  });
});
