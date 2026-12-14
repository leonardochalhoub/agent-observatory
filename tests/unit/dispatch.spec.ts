// Ligação de workers da Orca a quem os chamou, pelo resultado registrado, com transcripts sintéticos.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openable } from "../../src/components/Runs";
import { loadConfig } from "../../src/server/config";
import { derive } from "../../src/server/derive";
import { listRuns, runTree } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
/** Chamada no segundo `s`, resultado 20 s depois. O comando não importa para a ligação. */
const tool = (session: string, s: number, ref: string, output: string) => [
  { ...asstRow(session, at(s), ref, "claude-x", 1, 1), message: { id: ref, model: "claude-x", content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: "x" } }] } },
  { ...userRow(session, at(s + 20), "", s), message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: output }] } },
];
const brief = (id: string) => `You are working inside Orca. You are a dispatched worker.\n... --task-id task_1 --dispatch-id ${id}`;
const ready = (id: string) => `dispatchId=${id} taskId=task_1 runId=run_1 state=ready agent=claude`;
const BORN = 100;

/** Cada caso: o que os candidatos a pai receberam ([segundo da chamada, resultado]) e se o worker liga. */
const CASES: { name: string; parents: [number, (id: string) => string][][]; linked: boolean }[] = [
  { name: "pronto", parents: [[[90, ready]]], linked: true },
  { name: "entre-outras-linhas", parents: [[[90, (id) => `item 1\n${ready(id)}\nNext: wait`]]], linked: true },
  { name: "duas-vezes-na-mesma", parents: [[[80, ready], [90, ready]]], linked: true },
  { name: "limite-da-janela", parents: [[[40, ready]]], linked: true },
  { name: "sem-pai", parents: [], linked: false },
  { name: "dois-pais", parents: [[[90, ready]], [[95, ready]]], linked: false },
  { name: "cedo-demais", parents: [[[39, ready]]], linked: false },
  { name: "chamada-depois-do-nascimento", parents: [[[101, ready]]], linked: false },
  { name: "sem-ready", parents: [[[90, (id) => `dispatchId=${id} state=failed`]]], linked: false },
  { name: "ready-em-outra-linha", parents: [[[90, (id) => `dispatchId=${id}\nstate=ready`]]], linked: false },
  { name: "outro-id", parents: [[[90, (id) => ready(`${id}f`)]]], linked: false },
  { name: "follow-up", parents: [[[90, (id) => `followUpOf=${id} dispatchId=ctx_999 state=ready`]]], linked: false },
];
const id = (i: number) => `ctx_${(i + 10).toString(16)}0`;

async function scene() {
  const dir = tmp();
  const claude = (name: string, rows: unknown[]) => writeLines(join(dir, "claude", "p", `${name}.jsonl`), rows);
  const codex = (name: string, cwd: string, s: number, rows: unknown[]) =>
    writeLines(join(dir, "codex", `${name}.jsonl`), [{ type: "session_meta", timestamp: at(s), payload: { session_id: name, cwd } }, ...rows]);
  CASES.forEach((c, i) => {
    claude(`w-${c.name}`, [userRow(`w-${c.name}`, at(BORN), brief(id(i)))]);
    c.parents.forEach((calls, p) => {
      const session = `p${p}-${c.name}`;
      claude(session, [userRow(session, at(0), "vai"), ...calls.flatMap(([s, out], n) => tool(session, s, `${session}-${n}`, out(id(i))))]);
    });
  });
  // preâmbulo colado no meio de um pedido e id citado só na tarefa: não são workers
  claude("colado", [userRow("colado", at(BORN), `revise:\n${brief("ctx_aa1")}`)]);
  claude("natarefa", [userRow("natarefa", at(BORN), "You are working inside Orca. You are a dispatched worker.\n=== TASK ===\nleia --dispatch-id ctx_aa2")]);
  claude("chamador", [userRow("chamador", at(0), "vai"), ...tool("chamador", 90, "c1", `${ready("ctx_aa1")}\n${ready("ctx_aa2")}\n${ready("ctx_aa3")}`)]);
  // sessão cvg-judge não é worker nem pai
  codex("juiz-filho", "/tmp/cvg-judge-f/", BORN, [{ type: "response_item", timestamp: at(BORN + 1), payload: { type: "message", role: "user", content: [{ text: brief("ctx_aa3") }] } }]);
  codex("juiz-pai", "/tmp/cvg-judge-p", 0, [
    { type: "response_item", timestamp: at(90), payload: { type: "function_call", name: "shell", call_id: "j1", arguments: "{}" } },
    { type: "response_item", timestamp: at(110), payload: { type: "function_call_output", call_id: "j1", output: ready("ctx_aa4") } },
  ]);
  // o Codex grava o contexto injetado como mensagem do usuário, antes do preâmbulo
  const says = (s: number, text: string) => ({ type: "response_item", timestamp: at(s), payload: { type: "message", role: "user", content: [{ text }] } });
  codex("w-codex", "/r/w", BORN, [says(BORN, "# AGENTS.md instructions for /r/w"), says(BORN, "<environment_context>\n</environment_context>"), says(BORN + 1, brief("ctx_aa5"))]);
  claude("chamador-codex", [userRow("chamador-codex", at(0), "vai"), ...tool("chamador-codex", 90, "cc1", ready("ctx_aa5"))]);
  // no Claude não há contexto injetado: preâmbulo na segunda mensagem é texto encaminhado
  claude("encaminhado", [userRow("encaminhado", at(BORN), "# AGENTS.md instructions for /r"), userRow("encaminhado", at(BORN + 1), brief("ctx_aa6"))]);
  claude("chamador-enc", [userRow("chamador-enc", at(0), "vai"), ...tool("chamador-enc", 90, "ce1", ready("ctx_aa6"))]);
  claude("w-do-juiz", [userRow("w-do-juiz", at(BORN), brief("ctx_aa4"))]);
  return (await ingest(config(dir, { codex_roots: [join(dir, "codex")] }))).db;
}

describe("workers no grafo de quem chamou", () => {
  test("liga só com um candidato pelo resultado registrado; a lista não abre o worker ligado", async () => {
    const db = await scene();
    const runs = new Map(listRuns(db).map((r) => [r.externalId, r]));
    const edges = db.raw.prepare("SELECT f.external_id AS f, t.external_id AS t FROM edge e JOIN run f ON f.id = e.from_id JOIN run t ON t.id = e.to_id WHERE e.kind = 'spawn'").all() as { f: string; t: string }[];
    expect(edges.map((e) => `${e.f}>${e.t}`).sort()).toEqual([...CASES.filter((c) => c.linked).map((c) => `p0-${c.name}>w-${c.name}`), "chamador-codex>w-codex"].sort());
    const tree = runTree(db, runs.get("p0-pronto")!.id);
    expect(tree.edges.map((e) => [e.kind, e.inferred])).toEqual([["spawn", false]]);
    const open = [...runs.values()].filter(openable).map((r) => r.externalId);
    for (const c of CASES) expect(open.includes(`w-${c.name}`), c.name).toBe(!c.linked);
    expect(open).toEqual(expect.arrayContaining(["colado", "natarefa", "w-do-juiz", "encaminhado"]));
    for (const judge of ["juiz-filho", "juiz-pai"]) expect(open).not.toContain(judge);
    db.close();
  });
});

test("juiz não é remetente nem destino de handoff do Orca", async () => {
  const dir = tmp();
  writeLines(join(dir, "codex", "j.jsonl"), [
    { type: "session_meta", timestamp: at(0), payload: { session_id: "juiz", cwd: "/tmp/cvg-judge-j" } },
    { type: "response_item", timestamp: at(1), payload: { type: "message", role: "user", content: [{ text: "julgue" }] } },
  ]);
  writeLines(join(dir, "claude", "p", "dest.jsonl"), [userRow("dest", at(10), "From: ORCA_SESSION_ID: s1\noi")]);
  const cfg = config(dir, { codex_roots: [join(dir, "codex")] });
  const { db } = await ingest(cfg);
  derive(db, loadConfig(cfg), { chats: { s1: "bot" }, goneChats: [], worktrees: [{ id: "w", path: "/tmp/cvg-judge-j", parent: null, bot: "bot" }] });
  expect(db.raw.prepare("SELECT * FROM edge").all()).toEqual([]);
  db.close();
});

test("worker sem candidato único não ganha criador pela pasta-mãe do Orca", async () => {
  const dir = tmp();
  const claude = (name: string, cwd: string, rows: Record<string, unknown>[]) => writeLines(join(dir, "claude", "p", `${name}.jsonl`), rows.map((r) => ({ ...r, cwd })));
  claude("mae", "/r/mae", [userRow("mae", at(0), "vai"), userRow("mae", at(200), "fim")]);
  claude("sozinho", "/r/sozinho", [userRow("sozinho", at(100), brief("ctx_bb1"))]);
  claude("disputado", "/r/disputado", [userRow("disputado", at(100), brief("ctx_bb2"))]);
  for (const p of ["a", "b"]) claude(p, `/r/${p}`, [userRow(p, at(0), "vai"), ...tool(p, 90, `${p}-1`, ready("ctx_bb2"))]);
  const cfg = config(dir);
  const { db } = await ingest(cfg);
  const child = (name: string) => ({ id: name, path: `/r/${name}`, parent: "mae", bot: null });
  derive(db, loadConfig(cfg), { chats: {}, goneChats: [], worktrees: [{ id: "mae", path: "/r/mae", parent: null, bot: null }, child("sozinho"), child("disputado")] });
  expect(db.raw.prepare("SELECT * FROM edge").all()).toEqual([]);
  db.close();
});
