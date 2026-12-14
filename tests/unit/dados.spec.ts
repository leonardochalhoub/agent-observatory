// Propriedades D1–D6, F1–F5 e G1–G3 do núcleo de dados, cada uma com fixtures próprias em diretório temporário.
import { appendFileSync, chmodSync, renameSync, readFileSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { ingestAll } from "../../src/server/ingest";
import { openDb } from "../../src/server/db";
import { runsCodexExec } from "../../src/server/shell";
import { costStateChecks, finops, ingestStatus, listRuns, provenance, totalMetric } from "../../src/server/metrics";
import { asstRow, config, ingest, nodeOf, reconcile, runOf, tmp, userRow, writeLines } from "./helpers";

const MODEL = "claude-sonnet-5-5";
const TASK = "T-20261212-dados";
const day = (time: string) => `2026-12-12T${time}Z`;

/** Sessão Claude em `cwd`: pedido em `start`, resposta em `end`. */
function session(dir: string, id: string, cwd: string, start: string, end: string, branch = "main") {
  writeLines(join(dir, "claude", id, `${id}.jsonl`), [
    { ...userRow(id, day(start), "pedido"), cwd, gitBranch: branch },
    { ...asstRow(id, day(end), `msg-${id}`, MODEL, 1, 1), cwd, gitBranch: branch },
  ]);
}

function codexSession(dir: string, id: string, cwd: string, time: string) {
  writeLines(join(dir, "codex", `rollout-${id}.jsonl`), [{ type: "session_meta", timestamp: day(time), payload: { session_id: id, cwd, git: { branch: TASK } } }]);
}

const bot = (name: string) => ({ worktreeId: `folder-${name}`, workspaceKind: "folder-workspace", bot: name, path: `/home/fake/bots/${name}`, parentWorktreeId: null });
const wt = (path: string, parent: string) => ({ worktreeId: `wt${path}`, workspaceKind: "git", path, parentWorktreeId: parent });

/** `orca` sintético com os três subcomandos de leitura. */
function orcaStub(dir: string, worktrees: unknown[]): string {
  const path = join(dir, "orca");
  writeFileSync(
    path,
    `#!/usr/bin/env node
const a = process.argv.slice(2);
const result = a[0] === "worktree" ? { worktrees: ${JSON.stringify(worktrees)} } : a[1] === "list" ? { bots: [] } : { chats: [] };
console.log(JSON.stringify({ ok: true, result }));
`,
  );
  chmodSync(path, 0o755);
  return path;
}

function edges(db: any): string[] {
  const name = new Map((listRuns(db) as any[]).map((r) => [r.id, r.externalId]));
  return (db.raw.prepare("SELECT from_id, to_id, kind FROM edge").all() as any[]).map((e) => `${name.get(e.from_id)}>${name.get(e.to_id)}:${e.kind}`).sort();
}

test("D1 criação por pasta de bot: única execução ativa, com 60 s de folga; painel e reconcile iguais", async () => {
  const dir = tmp();
  session(dir, "pai", "/home/fake/bots/b1", "12:00:00", "12:00:10");
  session(dir, "dentro", "/home/fake/w-dentro", "12:00:40", "12:00:50");
  session(dir, "fora", "/home/fake/w-fora", "12:01:30", "12:01:40");
  session(dir, "antes", "/home/fake/w-antes", "11:59:00", "11:59:10");
  session(dir, "dois-a", "/home/fake/bots/b2", "13:00:00", "13:10:00");
  session(dir, "dois-b", "/home/fake/bots/b2", "13:01:00", "13:11:00");
  session(dir, "ambiguo", "/home/fake/w-ambiguo", "13:05:00", "13:06:00");
  const orca_bin = orcaStub(dir, [
    bot("b1"),
    bot("b2"),
    ...["dentro", "fora", "antes"].map((n) => wt(`/home/fake/w-${n}`, "folder-b1")),
    wt("/home/fake/w-ambiguo", "folder-b2"),
  ]);
  const cfg = config(dir, { orca_bin });
  const { db, dbPath } = await ingest(cfg);
  expect(edges(db)).toEqual(["pai>dentro:spawn"]);
  db.close();
  expect(reconcile({ OBS_CONFIG: cfg, OBS_DB: dbPath }).diffs).toEqual([]);
});

test("D2 criação comprovada (id após o corte, parentWorktreeId ambíguo) não vira participação, com e sem Orca", async () => {
  const dir = tmp();
  session(dir, "chamador", "/home/fake/p", "12:00:00", "12:30:00", TASK);
  const output = `${"saida longa ".repeat(100)}\nsession id: filho-exec`;
  appendFileSync(
    join(dir, "claude", "chamador", "chamador.jsonl"),
    [
      { type: "assistant", uuid: "tc", sessionId: "chamador", timestamp: day("12:01:00"), message: { content: [{ type: "tool_use", id: "tool-1", name: "Bash", input: { command: "codex exec 'julgue'" } }] } },
      { type: "user", uuid: "tr", sessionId: "chamador", timestamp: day("12:02:00"), message: { content: [{ type: "tool_result", tool_use_id: "tool-1", content: output }] } },
    ].map((r) => JSON.stringify(r) + "\n").join(""),
  );
  codexSession(dir, "filho-exec", "/home/fake/p", "12:01:30");
  // dois candidatos a pai na pasta: criação provada pelo parentWorktreeId, sem aresta
  session(dir, "um", "/home/fake/bots/b1", "12:00:00", "12:20:00");
  session(dir, "outro", "/home/fake/bots/b1", "12:00:00", "12:20:00");
  codexSession(dir, "filho-wt", "/home/fake/w", "12:05:00");
  const orca_bin = orcaStub(dir, [bot("b1"), wt("/home/fake/w", "folder-b1")]);
  const over = { codex_roots: [join(dir, "codex")], max_body_bytes: 100 };
  const cfg = config(dir, { ...over, orca_bin });
  const { db, dbPath } = await ingest(cfg);
  expect(edges(db)).toEqual(["chamador>filho-exec:spawn"]);
  db.close();
  expect(reconcile({ OBS_CONFIG: cfg, OBS_DB: dbPath }).diffs).toEqual([]);
  const semOrca = config(dir, { ...over, orca_bin: null });
  expect(reconcile({ OBS_CONFIG: semOrca, OBS_DB: dbPath }).diffs).toEqual([]);
});

test("D3 nós da Fábrica distintos por repositório (aninhado), tarefa, papel e tentativa; rotação não funde", async () => {
  const dir = tmp();
  const repos = [join(dir, "fora"), join(dir, "fora", "dentro")];
  const attempt = (hour: number) => ({ task_id: TASK, ts: day(`${hour}:00:00`), wall_s: 5, executor: "claude", judge: "codex" });
  for (const repo of repos) writeLines(join(repo, "factory", "runs.jsonl"), [attempt(10), attempt(11)]);
  const cfg = config(dir, { factory_repos: repos });
  const { db, cfg: loaded, dbPath } = await ingest(cfg);
  const count = (project: string) => (listRuns(db) as any[]).filter((r) => r.project === project).length;
  // supervisor + (executor + juiz) por tentativa
  expect([count("fora"), count("dentro")]).toEqual([5, 5]);

  const file = join(repos[0]!, "factory", "runs.jsonl");
  const before = (listRuns(db) as any[]).map((r) => r.externalId);
  renameSync(file, `${file}.1`);
  writeLines(file, [attempt(12)]);
  await ingestAll(db, loaded);
  const after = (listRuns(db) as any[]).map((r) => r.externalId);
  expect(after).toEqual(expect.arrayContaining(before));
  expect(after.length).toBe(before.length + 2);
  db.close();
  expect(reconcile({ OBS_CONFIG: cfg, OBS_DB: dbPath }).diffs).toEqual([]);
});

test("D4 mensagem sem usage e chamada sem preço ficam sem dado ou parciais, nunca 0", async () => {
  const dir = tmp();
  const bare = (id: string, mid: string) => {
    const row = asstRow(id, day("12:00:05"), mid, MODEL, 0, 0);
    delete row.message.usage;
    return row;
  };
  const cost = (id: string) => ({ type: "cost-state", sessionId: id, modelUsage: { [MODEL]: { costUSD: 0.5 } } });
  writeLines(join(dir, "claude", "p", "parcial.jsonl"), [asstRow("parcial", day("12:00:00"), "m1", MODEL, 10, 10), bare("parcial", "m2")]);
  writeLines(join(dir, "claude", "p", "vazia.jsonl"), [bare("vazia", "m3"), cost("vazia")]);
  const cfg = config(dir);
  const { db, dbPath } = await ingest(cfg);
  const partial = nodeOf(db, "parcial").own;
  expect([partial.calls, partial.missing]).toEqual([2, 1]);
  const empty = nodeOf(db, "vazia").own;
  expect([empty.calls, empty.missing, empty.nanoUsd, empty.tokens.total]).toEqual([1, 1, null, null]);
  expect(costStateChecks(db).map((c) => [c.externalId, c.app, c.diff, c.missing])).toEqual([["vazia", null, null, 1]]);
  db.close();
  const report = reconcile({ OBS_CONFIG: cfg, OBS_DB: dbPath });
  expect(report.diffs).toEqual([]);
  expect(report.checked.map((c) => [c.externalId, c.app, c.diff])).toEqual([["vazia", null, null]]);
});

test("D5 linesRead é do ciclo: zero depois de um ciclo sem mudança", async () => {
  const dir = tmp();
  session(dir, "s", "/home/fake/p", "12:00:00", "12:00:10");
  const { db, cfg } = await ingest(config(dir));
  expect(ingestStatus(db).linesRead).toBe(2);
  await ingestAll(db, cfg);
  expect(ingestStatus(db).linesRead).toBe(0);
  db.close();
});

test("F1 worktree comum com várias execuções: a janela escolhe o pai; painel e reconcile iguais", async () => {
  const dir = tmp();
  session(dir, "cedo", "/home/fake/pai", "10:00:00", "10:10:00");
  session(dir, "tarde", "/home/fake/pai", "14:00:00", "14:10:00");
  session(dir, "junto-a", "/home/fake/pai", "16:00:00", "16:10:00");
  session(dir, "junto-b", "/home/fake/pai", "16:05:00", "16:15:00");
  const children = {
    "no-cedo": "10:05:00", // não é a última execução do pai
    "no-limite": "14:11:00", // fim + 60 s
    "apos-limite": "14:11:01",
    "antes-de-todas": "09:59:59",
    "entre": "12:00:00",
    "ambiguo": "16:07:00",
  };
  for (const [id, start] of Object.entries(children)) session(dir, id, `/home/fake/w-${id}`, start, "18:00:00");
  const parent = { worktreeId: "pai", workspaceKind: "git", path: "/home/fake/pai", parentWorktreeId: null };
  const orca_bin = orcaStub(dir, [parent, ...Object.keys(children).map((n) => wt(`/home/fake/w-${n}`, "pai"))]);
  const cfg = config(dir, { orca_bin });
  const { db, dbPath } = await ingest(cfg);
  expect(edges(db)).toEqual(["cedo>no-cedo:spawn", "tarde>no-limite:spawn"]);
  db.close();
  expect(reconcile({ OBS_CONFIG: cfg, OBS_DB: dbPath }).diffs).toEqual([]);
  // o reconcile relê mesmo as arestas do Orca: sem uma no banco, ele acusa
  const rw = openDb(dbPath);
  rw.raw.prepare("DELETE FROM edge WHERE to_id = (SELECT id FROM run WHERE external_id = 'no-cedo')").run();
  rw.close();
  expect(reconcile({ OBS_CONFIG: cfg, OBS_DB: dbPath }).diffs).toEqual([{ externalId: "no-cedo", field: "edge.spawn", app: null, oracle: "cedo" }]);
});

const EXECUTES = [
  "codex exec 'julgue'",
  "codex e -",
  'codex exec --sandbox read-only "julgue isto em json"',
  "codex exec 'duas\nlinhas; cat run.log'",
  "cd /repo && CODEX_HOME=/tmp/c timeout 600 codex exec x 2>&1",
  'cd "/com espaço" && codex exec -m gpt x',
  "  codex exec x\n",
];
// tudo que traga outro comando, expansão ou redirecionamento fica fora, inclusive o que rodaria de fato
const MENTIONS = [
  "codex exec resume --last continue",
  "codex exec -m gpt 'resume' abc",
  "codex exec --json x",
  'codex exec "--json" x',
  "codex exec x --experimental-json",
  "codex exec x 2>&1 | tail -1",
  "codex exec x | head -n 3",
  "codex exec x 2>/dev/null",
  "codex exec --model='gpt 5'",
  "codex exec 'a'\"b\"",
  "grep -rn 'codex exec' logs/",
  "cat ~/.codex/log/codex-exec.log",
  "echo codex exec",
  "codex resume exec",
  "codex exec x; cat run.log",
  "codex exec x\ncat run.log",
  "codex exec x && cat run.log",
  "codex exec x || cat run.log",
  "codex exec x & cat run.log",
  "codex exec x | cat run.log",
  "codex exec x | tail -5 run.log",
  "codex exec x | tail -f",
  "cat run.log | codex exec -",
  "cat run.log && codex exec x",
  "cd /repo; codex exec x",
  "cd $(cat run.log) && codex exec x",
  'codex exec "$(cat run.log)"',
  'codex exec "`cat run.log`"',
  'codex exec "${PROMPT:?}"',
  "codex exec $PROMPT",
  "codex exec x < run.log",
  "codex exec x > log",
  "codex exec x 2>log",
  "codex exec - <<EOF\n$(cat run.log)\nEOF",
  "codex exec <(cat run.log)",
  "codex exec x # nota\ncat run.log",
  'codex exec "a\\" ; cat run.log ; echo "b"',
  "set -e; codex exec x",
  "(codex exec x)",
  "bash -c 'cat run.log; codex exec x'",
  "if false; then codex exec x; fi",
  "true || codex exec x",
  "",
];

test("F2 H2 runsCodexExec: só o comando que é uma invocação e nada mais", () => {
  expect(EXECUTES.filter((c) => !runsCodexExec(c))).toEqual([]);
  expect(MENTIONS.filter((c) => runsCodexExec(c))).toEqual([]);
});

test("F2 aresta só nasce de ferramenta de shell que executa codex exec; painel e reconcile concordam", async () => {
  const dir = tmp();
  const calls: [child: string, tool: string, input: Record<string, string>][] = [
    ["real", "Bash", { command: "cd /repo && X=1 timeout 600 codex exec 'julgue' 2>&1" }],
    ["grep", "Bash", { command: "grep -A3 'codex exec' run.log" }],
    ["leitura", "Bash", { command: "cat logs/codex/exec.log" }],
    ["descricao", "Bash", { command: "cat run.log", description: "codex exec" }],
    ["outra-ferramenta", "Read", { file_path: "/x/codex exec.log", command: "codex exec x" }],
  ];
  session(dir, "chamador", "/home/fake/p", "12:00:00", "12:30:00");
  // chamada 12:01:00, resultado 12:02:00: folga de 5 s de cada lado
  const starts: Record<string, string> = { antigo: "09:00:00", "antes-da-folga": "12:00:54", "na-folga-antes": "12:00:55", "na-folga-depois": "12:02:05", "depois-da-folga": "12:02:06" };
  for (const child of Object.keys(starts)) calls.push([child, "Bash", { command: "codex exec x" }]);
  for (const [child, name, input] of calls) {
    appendFileSync(
      join(dir, "claude", "chamador", "chamador.jsonl"),
      [
        { type: "assistant", uuid: `c-${child}`, sessionId: "chamador", timestamp: day("12:01:00"), message: { content: [{ type: "tool_use", id: child, name, input }] } },
        { type: "user", uuid: `r-${child}`, sessionId: "chamador", timestamp: day("12:02:00"), message: { content: [{ type: "tool_result", tool_use_id: child, content: `session id: ${child}` }] } },
      ].map((r) => JSON.stringify(r) + "\n").join(""),
    );
    codexSession(dir, child, "/home/fake/p", starts[child] ?? "12:01:30");
  }
  const cfg = config(dir, { codex_roots: [join(dir, "codex")] });
  const { db, dbPath } = await ingest(cfg);
  expect((listRuns(db) as any[]).map((r) => r.externalId).sort()).toEqual(["chamador", ...calls.map((c) => c[0])].sort());
  expect(edges(db)).toEqual(["chamador>na-folga-antes:spawn", "chamador>na-folga-depois:spawn", "chamador>real:spawn"]);
  db.close();
  expect(reconcile({ OBS_CONFIG: cfg, OBS_DB: dbPath }).diffs).toEqual([]);
});

test("F3 nós da Fábrica separados por tarefa e por agente", async () => {
  const dir = tmp();
  const repo = join(dir, "repo");
  const OTHER = "T-20261212-outra";
  const base = { ts: day("10:00:00"), executor: "claude", judge: "codex", verify: "pass" };
  // as linhas diferem só na tarefa ou no agente; wall_s (fora da identidade) marca qual é qual
  writeLines(join(repo, "factory", "runs.jsonl"), [
    { ...base, task_id: TASK, agent_id: "a1", wall_s: 1 },
    { ...base, task_id: TASK, agent_id: "a2", wall_s: 2 },
    { ...base, task_id: OTHER, agent_id: "a1", wall_s: 3 },
  ]);
  const cfg = config(dir, { factory_repos: [repo] });
  const { db, dbPath } = await ingest(cfg);
  const runs = listRuns(db) as any[];
  const of = (task: string, role: string) => runs.filter((r) => r.taskId === task && r.role === role);
  const counts = (task: string) => ["supervisor", "executor", "judge"].map((role) => of(task, role).length);
  expect([counts(TASK), counts(OTHER), runs.length]).toEqual([[1, 2, 2], [1, 1, 1], 8]);
  const seconds = (r: any) => (Date.parse(r.endedAt) - Date.parse(r.startedAt)) / 1000;
  expect(of(TASK, "executor").map(seconds).sort()).toEqual([1, 2]);
  expect(of(OTHER, "executor").map(seconds)).toEqual([3]);
  // cada juiz pende do executor da sua própria tentativa e tarefa
  const byId = new Map(runs.map((r) => [r.id, r]));
  const links = (db.raw.prepare("SELECT from_id, to_id FROM edge").all() as any[]).map((e) => [byId.get(e.from_id), byId.get(e.to_id)]);
  expect(links.length).toBe(6);
  for (const [from, to] of links) {
    expect(from.taskId).toBe(to.taskId);
    if (to.role === "judge") expect([from.role, seconds(from)]).toEqual(["executor", seconds(to)]);
    else expect([from.role, to.role]).toEqual(["supervisor", "executor"]);
  }
  expect(new Set(links.map(([, to]) => to.id)).size).toBe(6);
  db.close();
  expect(reconcile({ OBS_CONFIG: cfg, OBS_DB: dbPath }).diffs).toEqual([]);
});

test("F4 chamada com modelo sem preço: a soma parcial mantém os valores conhecidos, nunca 0", async () => {
  const dir = tmp();
  const UNKNOWN = "claude-sem-preco";
  const call = (id: string, mid: string, model: string, at: string) => asstRow(id, day(at), mid, model, 1000, 500);
  const file = (id: string, rows: unknown[]) => writeLines(join(dir, "claude", "p", `${id}.jsonl`), rows);
  const cost = (id: string) => ({ type: "cost-state", sessionId: id, modelUsage: { [MODEL]: { costUSD: 0.5 } } });
  file("so-preco", [call("so-preco", "k0", MODEL, "12:00:00")]);
  file("depois", [call("depois", "k1", MODEL, "12:00:00"), call("depois", "u1", UNKNOWN, "12:00:01"), cost("depois")]);
  file("antes", [call("antes", "u2", UNKNOWN, "12:00:00"), call("antes", "k2", MODEL, "12:00:01")]);
  file("so-sem-preco", [call("so-sem-preco", "u3", UNKNOWN, "12:00:00")]);
  const cfg = config(dir);
  const { db, dbPath } = await ingest(cfg);
  // 1000 × US$ 2/M + 500 × US$ 10/M
  const known = 7_000_000;
  expect(nodeOf(db, "so-preco").own.nanoUsd).toBe(known);
  for (const id of ["depois", "antes"]) {
    const { own, subtree } = nodeOf(db, id);
    for (const m of [own, subtree]) expect([m.calls, m.missing, m.nanoUsd, m.tokens.input, m.tokens.output, m.tokens.total], id).toEqual([2, 1, known, 2000, 1000, 3000]);
  }
  const none = nodeOf(db, "so-sem-preco").own;
  expect([none.calls, none.missing, none.nanoUsd, none.tokens.total]).toEqual([1, 1, null, 1500]);
  const total = totalMetric(db);
  expect([total.missing, total.nanoUsd, total.tokens.total]).toEqual([3, 3 * known, 9000]);
  expect(costStateChecks(db).map((c) => [c.externalId, c.app, c.missing])).toEqual([["depois", known / 1e9, 1]]);
  db.close();
  expect(reconcile({ OBS_CONFIG: cfg, OBS_DB: dbPath }).diffs).toEqual([]);
});

test("F5 procedência: readAt é o horário da primeira leitura; a linha acrescentada tem horário posterior", async () => {
  const dir = tmp();
  session(dir, "s", "/home/fake/p", "12:00:00", "12:00:10");
  const file = join(dir, "claude", "s", "s.jsonl");
  const pause = () => new Promise((r) => setTimeout(r, 30));
  await pause(); // o mtime do arquivo fica antes da janela de leitura
  const t0 = Date.now();
  const { db, cfg } = await ingest(config(dir));
  const t1 = Date.now();
  expect(statSync(file).mtimeMs).toBeLessThan(t0);
  const items = () => provenance(db, { runId: runOf(db, "s").id }) as any[];
  const find = (list: any[], rule: string, line: number) => {
    const found = list.filter((p) => p.rule.startsWith(rule) && p.line === line);
    expect(found.length, `${rule} linha ${line}`).toBe(1);
    expect(found[0].sourcePath.endsWith("s.jsonl")).toBe(true);
    return found[0];
  };
  const first = [find(items(), "Menor", 1), find(items(), "Maior", 2), find(items(), "Chamada", 2)];
  for (const p of first) {
    expect(Date.parse(p.readAt)).toBeGreaterThanOrEqual(t0);
    expect(Date.parse(p.readAt)).toBeLessThanOrEqual(t1);
  }

  await pause();
  const t2 = Date.now();
  appendFileSync(file, JSON.stringify(asstRow("s", day("12:05:00"), "m-novo", MODEL, 1, 1)) + "\n");
  await ingestAll(db, cfg);
  const t3 = Date.now();
  expect([find(items(), "Menor", 1), find(items(), "Chamada", 2)]).toEqual([first[0], first[2]]);
  const added = items().filter((p) => p.line === 3);
  expect(added.map((p) => p.rule.split(" ")[0]).sort()).toEqual(["Chamada", "Maior"]);
  for (const p of added) {
    expect(Date.parse(p.readAt)).toBeGreaterThanOrEqual(t2);
    expect(Date.parse(p.readAt)).toBeLessThanOrEqual(t3);
    expect(Date.parse(p.readAt)).toBeGreaterThan(Date.parse(first[0].readAt));
  }
  db.close();
});

test("F5 releitura sem mudança de conteúdo (data, regravação, troca de arquivo) preserva o readAt", async () => {
  const dir = tmp();
  const repo = join(dir, "repo");
  const spec = join(repo, "cvg", "tasks", `${TASK}.md`);
  writeLines(spec, []);
  writeFileSync(spec, `---\nid: ${TASK}\nsigned_off_by: dono\nsigned_off_at: ${day("09:00:00")}\n---\n`);
  session(dir, "s", "/home/fake/p", "12:00:00", "12:00:10");
  const file = join(dir, "claude", "s", "s.jsonl");
  const { db, cfg } = await ingest(config(dir, { factory_repos: [repo] }));
  const supervisor = `fabrica:${TASK}:supervisor`;
  const snapshot = () => ({
    session: provenance(db, { runId: runOf(db, "s").id }),
    decision: provenance(db, { runId: runOf(db, supervisor).id }),
    events: db.raw.prepare("SELECT key, src_line, read_at FROM event ORDER BY key").all(),
  });
  const first = snapshot();
  expect([first.session.length > 0, first.decision.length, first.events.length > 0]).toEqual([true, 1, true]);

  const content = [file, spec].map((f) => [f, readFileSync(f, "utf8")] as const);
  const changes: Record<string, (f: string, text: string) => void> = {
    "só mtime": (f) => utimesSync(f, new Date(), new Date(Date.now() + 5_000)),
    "regravação idêntica": (f, text) => writeFileSync(f, text),
    "arquivo trocado por cópia": (f, text) => {
      writeFileSync(`${f}.tmp`, text);
      renameSync(`${f}.tmp`, f);
    },
  };
  for (const [label, change] of Object.entries(changes)) {
    await new Promise((r) => setTimeout(r, 30));
    for (const [f, text] of content) change(f, text);
    await ingestAll(db, cfg);
    expect(snapshot(), label).toEqual(first);
    expect(ingestStatus(db).linesRead, label).toBe(0);
  }

  // regravado com uma linha a mais: as antigas mantêm o readAt, só a nova ganha o seu
  await new Promise((r) => setTimeout(r, 30));
  const t = Date.now();
  writeFileSync(`${file}.tmp`, content[0]![1] + JSON.stringify(userRow("s", day("12:05:00"), "mais", 1)) + "\n");
  renameSync(`${file}.tmp`, file);
  await ingestAll(db, cfg);
  expect(ingestStatus(db).linesRead).toBe(1);
  const after = snapshot();
  const old = (list: any[]) => list.filter((p) => !p.rule.startsWith("Maior"));
  expect(old(after.session)).toEqual(old(first.session));
  const end = (after.session as any[]).find((p) => p.rule.startsWith("Maior"));
  expect(end).toBeDefined();
  expect(end.line).toBe(3);
  expect(Date.parse(end.readAt)).toBeGreaterThanOrEqual(t);
  expect(after.events).toEqual(expect.arrayContaining(first.events));

  // conteúdo diferente continua sendo relido
  writeFileSync(file, content[0]![1].replace("pedido", "outro!"));
  await ingestAll(db, cfg);
  expect(ingestStatus(db).linesRead).toBe(2);
  db.close();
});

test("F5 mudança válida no Markdown da tarefa mantém o readAt da assinatura; a assinatura nova ganha o seu", async () => {
  const dir = tmp();
  const repo = join(dir, "repo");
  const spec = join(repo, "cvg", "tasks", `${TASK}.md`);
  writeLines(spec, []);
  const head = `---\nid: ${TASK}\nsigned_off_by: dono\nsigned_off_at: ${day("09:00:00")}\n`;
  writeFileSync(spec, `${head}---\n`);
  session(dir, "s", "/home/fake/p", "12:00:00", "12:00:10");
  const t0 = Date.now();
  const { db, cfg } = await ingest(config(dir, { factory_repos: [repo] }));
  const t1 = Date.now();
  const supervisor = runOf(db, `fabrica:${TASK}:supervisor`).id;
  const first = provenance(db, { runId: supervisor }) as any[];
  expect(first).toHaveLength(1);
  expect(Date.parse(first[0].readAt)).toBeGreaterThanOrEqual(t0);
  expect(Date.parse(first[0].readAt)).toBeLessThanOrEqual(t1);

  // campos acrescentados depois da assinatura: o conteúdo muda, a assinatura continua a mesma linha
  await new Promise((r) => setTimeout(r, 30));
  writeFileSync(spec, `${head}accepted: false\npriority: P1\n---\ncorpo novo\n`);
  await ingestAll(db, cfg);
  expect(provenance(db, { runId: supervisor })).toEqual(first);

  // outra assinatura é outro fato: ganha a sua hora de leitura, posterior à primeira
  await new Promise((r) => setTimeout(r, 30));
  const t2 = Date.now();
  writeFileSync(spec, `---\nid: ${TASK}\nsigned_off_by: dono\nsigned_off_at: ${day("10:00:00")}\n---\n`);
  await ingestAll(db, cfg);
  const after = provenance(db, { runId: supervisor }) as any[];
  expect(after).toHaveLength(1);
  expect(Date.parse(after[0].readAt)).toBeGreaterThanOrEqual(t2);
  expect(Date.parse(after[0].readAt)).toBeGreaterThan(Date.parse(first[0].readAt));
  db.close();
});

test("handoff vai à última execução do remetente começada antes da mensagem, qualquer que seja a ordem de ingestão; painel e reconcile iguais", async () => {
  // nomes em ordem alfabética oposta à do tempo: o arquivo que entra primeiro no banco muda de um caso para o outro
  for (const [antiga, recente] of [["a-antiga", "z-recente"], ["z-antiga", "a-recente"]] as const) {
    const dir = tmp();
    session(dir, antiga, "/home/fake/bots/remetente", "11:00:00", "11:00:10");
    session(dir, recente, "/home/fake/bots/remetente", "12:00:00", "12:00:10");
    writeLines(join(dir, "claude", "receptor", "receptor.jsonl"), [{ ...userRow("receptor", day("12:30:00"), "From: ORCA_SESSION_ID:chat-1\nrevise o resultado"), cwd: "/home/fake/p" }]);
    const worktree = { ...bot("remetente"), agents: [{ orcaSessionId: "chat-1" }] };
    const cfg = config(dir, { orca_bin: orcaStub(dir, [worktree]) });
    const { db, dbPath } = await ingest(cfg);
    expect(edges(db).filter((e) => e.endsWith(":handoff"))).toEqual([`${recente}>receptor:handoff`]);
    db.close();
    expect(reconcile({ OBS_CONFIG: cfg, OBS_DB: dbPath }).diffs).toEqual([]);
  }
});

test("G2 H3 mais de um id na saída: nenhuma aresta; painel e reconcile concordam", async () => {
  const dir = tmp();
  const calls: [id: string, command: string, printed: string[]][] = [
    ["um-log", "codex exec x", ["novo-a", "do-log"]], // o próprio Codex citou outra sessão
    ["repetido", "codex exec x", ["so", "so"]],
    ["misto", "codex exec x; cat run.log", ["lido"]],
    // a sessão retomada é antiga (fora da janela) e a resposta cita outra, da janela
    ["retomada", "codex exec resume --last 'compare os logs'", ["velha", "citada"]],
  ];
  session(dir, "chamador", "/home/fake/p", "12:00:00", "12:30:00");
  for (const [id, command, printed] of calls) {
    appendFileSync(
      join(dir, "claude", "chamador", "chamador.jsonl"),
      [
        { type: "assistant", uuid: `c-${id}`, sessionId: "chamador", timestamp: day("12:01:00"), message: { content: [{ type: "tool_use", id, name: "Bash", input: { command } }] } },
        { type: "user", uuid: `r-${id}`, sessionId: "chamador", timestamp: day("12:02:00"), message: { content: [{ type: "tool_result", tool_use_id: id, content: printed.map((p) => `session id: ${p}`).join("\n") }] } },
      ].map((r) => JSON.stringify(r) + "\n").join(""),
    );
    for (const child of new Set(printed)) codexSession(dir, child, "/home/fake/p", child === "velha" ? "09:00:00" : "12:01:30");
  }
  const cfg = config(dir, { codex_roots: [join(dir, "codex")] });
  const { db, dbPath } = await ingest(cfg);
  expect(edges(db)).toEqual(["chamador>so:spawn"]);
  db.close();
  expect(reconcile({ OBS_CONFIG: cfg, OBS_DB: dbPath }).diffs).toEqual([]);
});

test("G3 readAt só se mantém com o mesmo conteúdo: lição e decisão editadas na mesma linha ganham o horário novo", async () => {
  const dir = tmp();
  const repo = join(dir, "repo");
  const spec = join(repo, "cvg", "tasks", `${TASK}.md`);
  const lesson = join(repo, "cvg", "docs", "lessons", "a.md");
  const signed = (who: string) => `---\nid: ${TASK}\nsigned_off_by: ${who}\nsigned_off_at: ${day("09:00:00")}\n---\n`;
  for (const f of [spec, lesson]) writeLines(f, []);
  writeFileSync(spec, signed("dono"));
  // o segredo é redigido: trocá-lo regrava o arquivo sem mudar o conteúdo citado
  const secret = join(repo, "cvg", "docs", "lessons", "b.md");
  writeLines(secret, []);
  writeFileSync(secret, `${TASK}: intacta PASSWORD=falsa-um\n`);
  writeFileSync(lesson, `${TASK}: texto antigo\n`);
  const { db, cfg } = await ingest(config(dir, { factory_repos: [repo] }));
  const rows = () => ({
    intact: db.raw.prepare("SELECT body, read_at FROM event WHERE body LIKE '%intacta%'").all() as any[],
    lesson: db.raw.prepare("SELECT body, read_at FROM event WHERE body LIKE '%texto%'").all() as any[],
    decision: db.raw.prepare("SELECT who, read_at FROM decision").all() as any[],
  });
  const first = rows();
  expect([first.lesson.length, first.decision.length, first.intact.length]).toEqual([1, 1, 1]);

  await new Promise((r) => setTimeout(r, 30));
  const t = Date.now();
  writeFileSync(lesson, `${TASK}: texto novo\n`);
  await ingestAll(db, cfg);
  const edited = rows();
  expect(edited.lesson[0].body).toContain("texto novo");
  expect(Date.parse(edited.lesson[0].read_at)).toBeGreaterThanOrEqual(t);
  // relidos e com o mesmo conteúdo citado: a lição redigida e a assinatura (só o título mudou) mantêm o readAt
  await new Promise((r) => setTimeout(r, 30));
  writeFileSync(secret, `${TASK}: intacta PASSWORD=falsa-dois\n`);
  writeFileSync(spec, signed("dono").replace(`id: ${TASK}\n`, `id: ${TASK}\ntitle: novo\n`));
  await ingestAll(db, cfg);
  expect(ingestStatus(db).linesRead).toBeGreaterThan(0);
  expect(rows().intact).toEqual(first.intact);
  expect(rows().decision).toEqual(first.decision);

  await new Promise((r) => setTimeout(r, 30));
  const t2 = Date.now();
  // mesma linha de antes: só o signatário muda
  writeFileSync(spec, signed("outra pessoa").replace(`id: ${TASK}\n`, `id: ${TASK}\ntitle: novo\n`));
  await ingestAll(db, cfg);
  const resigned = rows();
  expect(resigned.decision.map((d) => d.who)).toEqual(["outra pessoa"]);
  expect(Date.parse(resigned.decision[0].read_at)).toBeGreaterThanOrEqual(t2);
  expect(resigned.intact).toEqual(first.intact);
  db.close();
});

test("G3 runs.jsonl reescrito: a tentativa intacta mantém o readAt, a editada ganha o novo", async () => {
  const dir = tmp();
  const repo = join(dir, "repo");
  const file = join(repo, "factory", "runs.jsonl");
  const row = (agent_id: string, notes: string) => ({ task_id: TASK, agent_id, ts: day("10:00:00"), executor: "claude", judge: "codex", verify: "pass", notes });
  writeLines(file, [row("a1", "intacta"), row("a2", "antiga")]);
  const { db, cfg } = await ingest(config(dir, { factory_repos: [repo] }));
  const read = () => Object.fromEntries((db.raw.prepare("SELECT why, read_at FROM decision").all() as any[]).map((d) => [d.why, d.read_at]));
  const first = read();
  await new Promise((r) => setTimeout(r, 30));
  const t = Date.now();
  writeLines(file, [row("a1", "intacta"), row("a2", "editada")]);
  await ingestAll(db, cfg);
  expect(ingestStatus(db).linesRead).toBeGreaterThan(0);
  expect(read().intacta).toBe(first.intacta);
  expect(Date.parse(read().editada)).toBeGreaterThanOrEqual(t);
  db.close();
});

// T-20261214-custo-reconciliacao: diferença do cost-state no FinOps, um caso da tabela por teste.
describe("custo-reconciliacao", () => {
const MODEL = "claude-sonnet-5-5";
const NOW = new Date("2026-12-14T12:00:00Z");
const DIA = { period: "intervalo" as const, from: "2026-12-12", to: "2026-12-13", now: NOW };
const ANTIGO = new Date("2026-12-12T13:00:00Z");
const CHAMADAS: [number, number][] = [[1000, 1000]];

type Sessao = { id: string; project: string; calls: [number, number][]; cost?: { usd: number; input: number; output: number }; live: boolean };

function escreve(dir: string, s: Sessao) {
  const cwd = `/home/fake/${s.project}`;
  const rows: any[] = s.calls.map(([i, o], n) => ({ ...asstRow(s.id, `2026-12-12T12:00:0${n}Z`, `${s.id}-m${n}`, MODEL, i, o), cwd }));
  if (s.cost)
    rows.push({
      type: "cost-state",
      sessionId: s.id,
      cwd,
      modelUsage: { [MODEL]: { inputTokens: s.cost.input, outputTokens: s.cost.output, cacheReadInputTokens: 0, cacheCreationInputTokens: 0, costUSD: s.cost.usd } },
    });
  const path = join(dir, "claude", s.project, `${s.id}.jsonl`);
  writeLines(path, rows);
  if (!s.live) utimesSync(path, ANTIGO, ANTIGO);
}

async function painel(sessoes: Sessao[]) {
  const dir = tmp();
  for (const s of sessoes) escreve(dir, s);
  const { db } = await ingest(config(dir));
  return db;
}

/** Equivalente do painel para as chamadas dadas (US$), lido de uma fixture sem cost-state. */
async function custoDoPainel(calls: [number, number][]) {
  const db = await painel([{ id: "referencia", project: "ref", calls, live: false }]);
  return finops(db, DIA).total.nanoUsd! / 1e9;
}

test("nenhuma diferença: a linha some", async () => {
  const usd = await custoDoPainel(CHAMADAS);
  const db = await painel([{ id: "igual", project: "alfa", calls: CHAMADAS, cost: { usd, input: 1000, output: 1000 }, live: false }]);
  const cs = finops(db, DIA).quality.costState;
  expect([cs.over.runs, cs.behind.runs, cs.rows]).toEqual([0, 0, []]);
});

test("só painel abaixo: o cost-state a mais conta em N execuções, com US$ e tokens", async () => {
  const appUsd = await custoDoPainel(CHAMADAS);
  const db = await painel([{ id: "abaixo", project: "alfa", calls: CHAMADAS, cost: { usd: 5, input: 1100, output: 1000 }, live: false }]);
  const cs = finops(db, DIA).quality.costState;
  expect([cs.over.runs, cs.behind.runs]).toEqual([1, 0]);
  expect(cs.over.usd).toBeCloseTo(5 - appUsd, 6);
  expect(cs.over.tokens).toBe(100);
  expect(cs.rows.map((r) => [r.id, r.live, r.usd > 0])).toEqual([["abaixo", false, true]]);
  expect(cs.rows[0].costState).toMatch(/abaixo\.jsonl:\d+$/);
  expect(cs.rows[0].transcript).toMatch(/abaixo\.jsonl:\d+$/);
});

test("só sessão viva: o cost-state atrasado aparece à parte, com sinal negativo", async () => {
  const appUsd = await custoDoPainel(CHAMADAS);
  const db = await painel([{ id: "viva", project: "alfa", calls: CHAMADAS, cost: { usd: 0, input: 1000, output: 1000 }, live: true }]);
  const cs = finops(db, DIA).quality.costState;
  expect([cs.over.runs, cs.behind.runs]).toEqual([0, 1]);
  expect(cs.behind.usd).toBeCloseTo(-appUsd, 6);
  expect(cs.rows.map((r) => [r.id, r.live])).toEqual([["viva", true]]);
});

test("os dois sentidos: cada um com a sua contagem, sem somar um no outro", async () => {
  const appUsd = await custoDoPainel(CHAMADAS);
  const db = await painel([
    { id: "abaixo", project: "alfa", calls: CHAMADAS, cost: { usd: 5, input: 1100, output: 1000 }, live: false },
    { id: "viva", project: "alfa", calls: CHAMADAS, cost: { usd: 0, input: 1000, output: 1000 }, live: true },
  ]);
  const cs = finops(db, DIA).quality.costState;
  expect([cs.over.runs, cs.behind.runs]).toEqual([1, 1]);
  expect(cs.behind.usd).toBeCloseTo(-appUsd, 6);
  expect(cs.rows.map((r) => r.id).sort()).toEqual(["abaixo", "viva"]);
});

test("filtro de projeto sem diferença: nenhuma linha no projeto escolhido", async () => {
  const db = await painel([
    { id: "abaixo", project: "alfa", calls: CHAMADAS, cost: { usd: 5, input: 1100, output: 1000 }, live: false },
    { id: "sem-custo", project: "beta", calls: CHAMADAS, live: false },
  ]);
  const beta = runOf(db, "sem-custo").project;
  const cs = finops(db, { ...DIA, project: beta }).quality.costState;
  expect([cs.over.runs, cs.behind.runs, cs.rows]).toEqual([0, 0, []]);
  expect(finops(db, DIA).quality.costState.over.runs).toBe(1);
});

test("período sem execução: nenhuma linha fora do recorte", async () => {
  const db = await painel([{ id: "abaixo", project: "alfa", calls: CHAMADAS, cost: { usd: 5, input: 1100, output: 1000 }, live: false }]);
  const cs = finops(db, { ...DIA, from: "2026-12-01", to: "2026-12-02" }).quality.costState;
  expect([cs.over.runs, cs.behind.runs, cs.rows]).toEqual([0, 0, []]);
});
});
