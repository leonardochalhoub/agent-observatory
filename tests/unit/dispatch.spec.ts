// Ligação de workers da Orca e juízes a quem os chamou, com transcripts sintéticos.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openable } from "../../src/components/Runs";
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
  // duas sessões verificam a mesma tarefa em segundo plano: juiz ambíguo não liga
  for (const n of ["bg1", "bg2"]) claude(n, [userRow(n, at(4000), "vai"), ...bash(n, 4001, `t-${n}`, "cvg loop --issue T-20261213-dupla &", "ok")]);
  judge("ambiguo", 4500, "T-20261213-dupla");
  // texto em heredoc ou aspas não é execução; outra tarefa rodando na hora não vale
  const script = "cat > x.sh <<'EOF'\ncvg verify --task T-20261213-so-texto\nEOF\necho 'a\ncvg loop T-20261213-so-texto'";
  claude("escritor", [userRow("escritor", at(5000), "vai"), ...bash("escritor", 5001, "t6", script, "ok")]);
  claude("alheio", [userRow("alheio", at(5000), "vai"), ...bash("alheio", 5001, "t7", "cvg loop --issue T-20261213-alheia", "ok")]);
  judge("texto", 5005, "T-20261213-so-texto");
  // tarefa só no comentário, e chamada em primeiro plano já encerrada: não ligam
  claude("comenta", [userRow("comenta", at(6000), "vai"), ...bash("comenta", 6001, "t8", "cvg verify T-20261213-x # retry T-20261213-so-nota", "ok")]);
  judge("nota", 6005, "T-20261213-so-nota");
  claude("antiga", [userRow("antiga", at(7000), "vai"), ...bash("antiga", 7001, "t9", "cvg verify T-20261213-velha", "ok")]);
  judge("solto", 7600, "T-20261213-velha");
  judge("juiz", 35, "T-20261213-folha");
  judge("sem-chamada", 3000, "T-20261213-outra");
  return (await ingest(config(dir, { codex_roots: [join(dir, "codex")] }))).db;
}

describe("workers e juízes", () => {
  test("grafo do coordenador traz worker e juiz; a lista não os abre à parte", async () => {
    const db = await scene();
    const runs = new Map(listRuns(db).map((r) => [r.externalId, r]));
    const tree = runTree(db, runs.get("coord")!.id);
    const ext = new Map(tree.nodes.map((n) => [n.id, n.externalId]));
    expect(tree.edges.map((e) => `${ext.get(e.from)}>${ext.get(e.to)}:${e.kind}:${e.inferred}`).sort()).toEqual([
      "coord>worker:spawn:false",
      "worker>juiz:participated:true",
    ]);
    expect([...runs.values()].filter(openable).map((r) => r.externalId).sort()).toEqual(["alheio", "antiga", "bg1", "bg2", "comenta", "coord", "curioso", "escritor", "leitor", "orfao", "tarde", "w3"]);
    for (const id of ["curioso", "tarde", "bg1", "bg2", "escritor", "alheio", "comenta", "antiga"]) expect(runTree(db, runs.get(id)!.id).edges, id).toEqual([]);
    db.close();
  });
});
