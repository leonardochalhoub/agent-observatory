// Ligação de workers da Orca e juízes a quem os chamou, com transcripts sintéticos.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openable } from "../../src/components/Runs";
import { loadConfig } from "../../src/server/config";
import { derive } from "../../src/server/derive";
import { listRuns, runTree } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
const bash = (session: string, s: number, ref: string, command: string, output: string) => [
  { ...asstRow(session, at(s), ref, "claude-x", 1, 1), message: { id: ref, model: "claude-x", content: [{ type: "tool_use", id: ref, name: "Bash", input: { command } }] } },
  { ...userRow(session, at(s + 20), "", s), message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: output }] } },
];
const brief = (id: string) => `You are working inside Orca. You are a dispatched worker.\n... --task-id task_1 --dispatch-id ${id}`;

async function scene() {
  const dir = tmp();
  const claude = (name: string, rows: unknown[]) => writeLines(join(dir, "claude", "p", `${name}.jsonl`), rows);
  claude("coord", [userRow("coord", at(0), "faça"), ...bash("coord", 1, "t1", "orca orchestration worker-start --spec x", "dispatchId=ctx_aaa taskId=task_1")]);
  claude("worker", [
    userRow("worker", at(10), brief("ctx_aaa")),
    ...bash("worker", 30, "t2", "cd /r && timeout 500 cvg verify --task cvg/tasks/T-20261213-folha.md --judge codex", "UPHELD"),
  ]);
  // id sem chamada de origem, e sessão que só leu o id depois: nada se inventa
  claude("orfao", [userRow("orfao", at(10), brief("ctx_bbb"))]);
  claude("leitor", [userRow("leitor", at(100), "veja"), ...bash("leitor", 101, "t3", "grep 'orchestration dispatch' log", "dispatchId=ctx_aaa")]);
  const judge = (id: string, s: number, task: string) =>
    writeLines(join(dir, "codex", `${id}.jsonl`), [
      { type: "session_meta", timestamp: at(s), payload: { session_id: id, cwd: `/tmp/cvg-judge-${id}` } },
      { type: "response_item", timestamp: at(s + 1), payload: { type: "message", role: "user", content: [{ text: `for task ${task}.` }] } },
    ]);
  // leu o id antes do worker nascer, e chamada depois do nascimento: nenhuma é prova
  claude("curioso", [userRow("curioso", at(0), "veja"), ...bash("curioso", 1, "t4", "grep 'orchestration dispatch' log", "dispatchId=ctx_ccc")]);
  claude("tarde", [userRow("tarde", at(0), "vai"), ...bash("tarde", 12, "t5", "orca orchestration worker-start", "dispatchId=ctx_ccc")]);
  claude("w3", [userRow("w3", at(10), brief("ctx_ccc"))]);
  // `orca` entre aspas é executado; o que o `||` imprime pode não ser a resposta; juiz nunca é worker
  const call = (name: string, command: string, id: string) => {
    claude(name, [userRow(name, at(0), "vai"), ...bash(name, 1, `c-${name}`, command, `dispatchId=${id}`)]);
    claude(`w-${id}`, [userRow(`w-${id}`, at(10), brief(id))]);
  };
  call("aspas", "'orca' orchestration worker-start --spec x", "ctx_d1");
  call("caminho", 'cd /r && "/opt/bin/orca" orchestration dispatch --task t', "ctx_d2");
  call("variavel", '"$ORCA_CLI_COMMAND" orchestration worker-start', "ctx_d3");
  call("citado", `echo "x; 'orca' orchestration worker-start"`, "ctx_e1");
  call("reserva", "orca orchestration worker-start --spec x || cat log", "ctx_e2");
  call("antes", "cat log || orca orchestration worker-start --spec x", "ctx_e3");
  call("hifen", "cat <<'WORKER-SPEC'\norca orchestration dispatch\nWORKER-SPEC", "ctx_e4");
  call("barra", "cat <<\\EOF.md\norca orchestration dispatch\nEOF.md", "ctx_e5");
  call("comentario", "# don't\necho 'x; orca orchestration dispatch'", "ctx_e6");
  call("espaco", '"/opt/Orca CLI/bin/orca" orchestration worker-start', "ctx_d4");
  call("prazo", "X=1 timeout 60 orca orchestration worker-start", "ctx_d5");
  call("continua", "orca \\\n  orchestration worker-start", "ctx_d6");
  call("depois", "cat <<'A-B'\ntexto\nA-B\norca orchestration worker-start", "ctx_d7");
  call("paraojuiz", "orca orchestration worker-start --spec x", "ctx_f1");
  writeLines(join(dir, "codex", "jw.jsonl"), [
    { type: "session_meta", timestamp: at(10), payload: { session_id: "w-ctx_f1-juiz", cwd: "/tmp/cvg-judge-jw" } },
    { type: "response_item", timestamp: at(11), payload: { type: "message", role: "user", content: [{ text: brief("ctx_f1") }] } },
  ]);
  judge("juiz", 35, "T-20261213-folha");
  return (await ingest(config(dir, { codex_roots: [join(dir, "codex")] }))).db;
}

describe("workers e juízes", () => {
  test("grafo do coordenador traz o worker; a lista não os abre à parte", async () => {
    const db = await scene();
    const runs = new Map(listRuns(db).map((r) => [r.externalId, r]));
    const tree = runTree(db, runs.get("coord")!.id);
    const ext = new Map(tree.nodes.map((n) => [n.id, n.externalId]));
    expect(tree.edges.map((e) => `${ext.get(e.from)}>${ext.get(e.to)}:${e.kind}:${e.inferred}`).sort()).toEqual([
      "coord>worker:spawn:false",
    ]);
    const open = [...runs.values()].filter(openable).map((r) => r.externalId);
    expect(open).toEqual(expect.arrayContaining(["coord", "curioso", "leitor", "orfao", "tarde", "w3", "w-ctx_e1", "w-ctx_e2", "w-ctx_e3", "w-ctx_e4", "w-ctx_e5", "w-ctx_e6"]));
    for (const id of ["w-ctx_d1", "w-ctx_d2", "w-ctx_d3", "w-ctx_d4", "w-ctx_d5", "w-ctx_d6", "w-ctx_d7", "w-ctx_f1-juiz"]) expect(open, id).not.toContain(id);
    const children = (name: string) => {
      const t = runTree(db, runs.get(name)!.id);
      return t.nodes.filter((n) => n.id !== t.root).map((n) => n.externalId);
    };
    expect(children("aspas")).toEqual(["w-ctx_d1"]);
    expect(children("caminho")).toEqual(["w-ctx_d2"]);
    expect(children("variavel")).toEqual(["w-ctx_d3"]);
    expect(children("espaco")).toEqual(["w-ctx_d4"]);
    expect(children("prazo")).toEqual(["w-ctx_d5"]);
    expect(children("continua")).toEqual(["w-ctx_d6"]);
    expect(children("depois")).toEqual(["w-ctx_d7"]);
    for (const id of ["citado", "hifen", "barra", "comentario", "reserva", "antes"]) expect(children(id), id).toEqual([]);
    expect(children("paraojuiz")).toEqual(["w-ctx_f1"]);
    for (const id of ["curioso", "tarde"]) expect(runTree(db, runs.get(id)!.id).edges, id).toEqual([]);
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
