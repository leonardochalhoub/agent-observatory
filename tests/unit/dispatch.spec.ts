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
  call("fecho", "cat <<EOF\nEOF is the delimiter\norca orchestration dispatch\nEOF", "ctx_e7");
  call("tab", "cat <<EOF\n\tEOF\norca orchestration dispatch\nEOF", "ctx_e8");
  call("varias", "echo 'a\n<<X\norca orchestration dispatch\n'", "ctx_e9");
  call("subst", `echo "$(cat <<'EOF'\nsay "x"; orca orchestration dispatch\nEOF\n)"`, "ctx_ea");
  call("relativo", '"bin/orca" orchestration worker-start', "ctx_d8");
  call("tabfim", "cat <<-EOF\n\ttexto\n\tEOF\norca orchestration worker-start", "ctx_d9");
  call("desloca", 'echo "a << b" $((1<<2))\norca orchestration worker-start', "ctx_da");
  call("atribuido", 'V="$(orca orchestration worker-start --spec x)"; echo $V', "ctx_db");
  call("status", "orca orchestration dispatch-status --id ctx_eb", "ctx_eb");
  call("numerico", "cat <<123\norca orchestration dispatch\n123", "ctx_ec");
  call("conta", "(( n = 1<<2 ))\norca orchestration worker-start", "ctx_dc");
  const argv = (name: string, command: string[], id: string) => {
    writeLines(join(dir, "codex", `${name}.jsonl`), [
      { type: "session_meta", timestamp: at(0), payload: { session_id: name, cwd: "/home/fake/p" } },
      { type: "response_item", timestamp: at(1), payload: { type: "function_call", name: "shell", call_id: name, arguments: JSON.stringify({ command }) } },
      { type: "response_item", timestamp: at(20), payload: { type: "function_call_output", call_id: name, output: `dispatchId=${id}` } },
    ]);
    claude(`w-${id}`, [userRow(`w-${id}`, at(10), brief(id))]);
  };
  argv("argv-eco", ["echo", "example; orca orchestration dispatch"], "ctx_ed");
  argv("argv-grep", ["grep", "-c", "orca orchestration dispatch"], "ctx_ee");
  argv("argv-direto", ["/opt/Orca CLI/orca", "orchestration", "worker-start"], "ctx_dd");
  argv("argv-shell", ["/bin/bash", "-lc", "orca orchestration worker-start"], "ctx_de");
  writeLines(join(dir, "codex", "barrafim.jsonl"), [
    { type: "session_meta", timestamp: at(10), payload: { session_id: "barrafim", cwd: "/tmp/cvg-judge-b/" } },
    { type: "response_item", timestamp: at(11), payload: { type: "message", role: "user", content: [{ text: brief("ctx_f1") }] } },
  ]);
  call("aninhado", 'result="$("$O" orchestration worker-start --spec x)"; echo "$result"', "ctx_e0a");
  call("crase", 'r="`orca orchestration worker-start`"', "ctx_e0b");
  const lote = (name: string, command: string, ids: string[]) => {
    claude(name, [userRow(name, at(0), "vai"), ...bash(name, 1, `c-${name}`, command, ids.map((id) => `dispatchId=${id}`).join("\n"))]);
    for (const id of ids) claude(`w-${id}`, [userRow(`w-${id}`, at(10), brief(id))]);
  };
  lote("dupla", "orca orchestration worker-start --spec a; orca orchestration worker-start --spec b", ["ctx_a1", "ctx_a2"]);
  lote("laco", "for s in a b; do orca orchestration worker-start --spec $s; done", ["ctx_a3", "ctx_a4"]);
  lote("sobra", "cat log; orca orchestration worker-start", ["ctx_a5", "ctx_a6"]);
  call("espacado", "cat <<'END EXAMPLE'\norca orchestration dispatch\nEND EXAMPLE", "ctx_f2");
  call("espacado2", 'cat <<"END EXAMPLE"\norca orchestration dispatch\nEND EXAMPLE', "ctx_f3");
  // worker nascido depois de a chamada ter retornado: o id na saída veio de outro lugar
  claude("antigo", [userRow("antigo", at(0), "vai"), ...bash("antigo", 1, "t9", "false && orca orchestration dispatch; cat log", "dispatchId=ctx_f4")]);
  claude("w-ctx_f4", [userRow("w-ctx_f4", at(50), brief("ctx_f4"))]);
  call("colado", "orca orchestration worker-start", "ctx_f5");
  claude("w-ctx_f5", [userRow("w-ctx_f5", at(10), `revise este transcript:\n${brief("ctx_f5")}`)]);
  call("natarefa", "orca orchestration worker-start", "ctx_f6");
  claude("w-ctx_f6", [userRow("w-ctx_f6", at(10), "You are working inside Orca. You are a dispatched worker.\n=== TASK ===\nleia --dispatch-id ctx_f6")]);
  // condicionado e seguido de outro comando: a saída pode ser só a do outro
  call("falso", "false && orca orchestration dispatch; cat log", "ctx_f7");
  call("falso2", "test -f x &&\n  orca orchestration dispatch\ncat log", "ctx_f8");
  call("ramo", "if false; then orca orchestration dispatch; fi; cat log", "ctx_f9");
  call("se", "if orca orchestration worker-start --spec x; then echo ok; fi", "ctx_ab1");
  call("pasta", "cd /r && orca orchestration worker-start; echo fim", "ctx_ab2");
  call("lerantes", "cat previous.log; test -f spec.json && orca orchestration worker-start", "ctx_ab3");
  call("parenteses", '"/opt/Orca (CLI); v2/bin/orca" orchestration worker-start', "ctx_ab4");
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
    expect(open).toEqual(expect.arrayContaining(["coord", "curioso", "leitor", "orfao", "tarde", "w3", "w-ctx_e1", "w-ctx_e2", "w-ctx_e3", "w-ctx_e4", "w-ctx_e5", "w-ctx_e6", "w-ctx_e7", "w-ctx_e8", "w-ctx_e9", "w-ctx_ea", "w-ctx_eb", "w-ctx_ec", "w-ctx_ed", "w-ctx_ee", "w-ctx_a5", "w-ctx_a6", "w-ctx_f2", "w-ctx_f3", "w-ctx_f4", "w-ctx_f5", "w-ctx_f6", "w-ctx_f7", "w-ctx_f8", "w-ctx_f9", "w-ctx_ab3"]));
    for (const id of ["w-ctx_d1", "w-ctx_d2", "w-ctx_d3", "w-ctx_d4", "w-ctx_d5", "w-ctx_d6", "w-ctx_d7", "w-ctx_d8", "w-ctx_d9", "w-ctx_da", "w-ctx_db", "w-ctx_dc", "w-ctx_dd", "w-ctx_de", "w-ctx_e0a", "w-ctx_e0b", "w-ctx_a1", "w-ctx_a2", "w-ctx_a3", "w-ctx_a4", "w-ctx_f1-juiz", "barrafim"]) expect(open, id).not.toContain(id);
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
    expect(children("relativo")).toEqual(["w-ctx_d8"]);
    expect(children("tabfim")).toEqual(["w-ctx_d9"]);
    expect(children("conta")).toEqual(["w-ctx_dc"]);
    expect(children("argv-direto")).toEqual(["w-ctx_dd"]);
    expect(children("argv-shell")).toEqual(["w-ctx_de"]);
    for (const id of ["status", "numerico", "argv-eco", "argv-grep"]) expect(children(id), id).toEqual([]);
    expect(children("aninhado")).toEqual(["w-ctx_e0a"]);
    expect(children("crase")).toEqual(["w-ctx_e0b"]);
    expect(children("dupla").sort()).toEqual(["w-ctx_a1", "w-ctx_a2"]);
    expect(children("laco").sort()).toEqual(["w-ctx_a3", "w-ctx_a4"]);
    expect(children("sobra")).toEqual([]);
    expect(children("se")).toEqual(["w-ctx_ab1"]);
    expect(children("pasta")).toEqual(["w-ctx_ab2"]);
    expect(children("parenteses")).toEqual(["w-ctx_ab4"]);
    for (const id of ["lerantes", "falso", "falso2", "ramo"]) expect(children(id), id).toEqual([]);
    expect(children("atribuido")).toEqual(["w-ctx_db"]);
    expect(children("desloca")).toEqual(["w-ctx_da"]);
    for (const id of ["espacado", "espacado2", "antigo", "colado", "natarefa", "fecho", "tab", "varias", "subst", "citado", "hifen", "barra", "comentario", "reserva", "antes"]) expect(children(id), id).toEqual([]);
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
