// Juiz do `cvg loop` roda na pasta cvg-wt-* do executor: liga ao chamador pelo que ficou registrado nos resultados.
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { derive } from "../../src/server/derive";
import { listRuns } from "../../src/server/metrics";
import { layoutGraph } from "../../src/lib/graph-layout";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 31, 23, 59, s)).toISOString(); // cruza a virada do ano
const PROMPT = (task: string) => `You are an adversarial verifier.\n\nYou are reviewing a change for task ${task}. Do not be agreeable.`;
const wt = (name: string) => `/tmp/x/cvg-wt-T-20261231-${name}.AbC123`;
const loop = (name: string) => `isolation: worktree ${wt(name)} (branch loop/T-20261231-${name}-1)`;

/** juiz -> resultados que o citam: [sessão, segundo da chamada, segundo do resultado, texto] e a ligação esperada. */
type Seen = [string, number, number, string];
const CASES: Record<string, { seen: Seen[]; from?: string; inferred?: boolean; cwd?: string; why?: string }> = {
  pasta_coberta: { seen: [["a", 50, 130, `accept-task: ${wt("pasta_coberta")}/cvg/tasks/x.md`], ["leitor", 200, 201, loop("pasta_coberta")]], from: "a", inferred: false },
  duas_cobrem: { seen: [["b", 50, 130, wt("duas_cobrem")], ["c", 60, 140, wt("duas_cobrem")], ["d", 200, 201, loop("duas_cobrem")]] },
  linha_do_loop: { seen: [["e", 200, 201, loop("linha_do_loop")], ["f", 210, 211, `ls\n${wt("linha_do_loop")}  [loop]`]], from: "e", inferred: true },
  duas_linhas: { seen: [["g", 200, 201, loop("duas_linhas")], ["h", 210, 211, `worktree KEPT for inspection: ${wt("duas_linhas")} (branch b)`]] },
  so_citada: { seen: [["i", 200, 201, `ls\n${wt("so_citada")}`]] },
  pasta_parecida: { seen: [["j", 50, 130, `${wt("pasta_parecida")}9/a`]] },
  antes: { seen: [["k", 10, 20, loop("antes")]] },
  tarefa_coberta: { seen: [["l", 50, 130, "cvg/execution/T-20261231-tarefa_coberta/execution-profile\nCHECK_VERIFY=UPHELD"]], from: "l", inferred: true },
  tarefa_sem_marca: { seen: [["m", 50, 130, "grep T-20261231-tarefa_sem_marca"]] },
  tarefa_outro_veredito: { seen: [["n", 50, 130, "T-20261231-tarefa_outro_veredito CHECK_VERIFY=REFUTED"]] },
  tarefa_sufixo: { seen: [["o", 50, 130, "T-20261231-tarefa_sufixo-c2 TASK_LOOP=SETTLED"]] },
  // achados do juiz
  fim_igual: { seen: [["q", 50, 110, wt("fim_igual")]] }, // o resultado não voltou depois do fim do juiz
  sem_motivo: { why: "", seen: [["r", 50, 130, wt("sem_motivo")]], from: "r", inferred: false },
  homonima: { seen: [["homonimo", 50, 130, wt("homonima")]], from: "homonimo", inferred: false }, // mesma pasta em outro lugar
  com_espaco: { cwd: "/tmp/meu projeto/cvg-wt-T-20261231-com_espaco.AbC123", seen: [["s", 200, 201, "isolation: worktree /tmp/meu projeto/cvg-wt-T-20261231-com_espaco.AbC123 (branch b)"]], from: "s", inferred: true },
  outro_lugar: { seen: [["t", 200, 201, "isolation: worktree /tmp/outro/cvg-wt-T-20261231-outro_lugar.AbC123 (branch b)"]] },
  marca_prefixada: { seen: [["u", 50, 130, "T-20261231-marca_prefixada PREV_CHECK_VERIFY=UPHELD LAST_TASK_LOOP=SETTLED"]] },
  linha_backup: { seen: [["v", 200, 201, `${loop("linha_backup").split(" (")[0]}.backup`]] },
  linha_subpasta: { seen: [["w", 200, 201, `worktree KEPT for inspection: ${wt("linha_subpasta")}/sub`]] },
  linha_no_fim: { seen: [["y", 200, 201, `  git -C /r worktree remove --force ${wt("linha_no_fim")}\r\nok`]], from: "y", inferred: true },
  aninhada: { cwd: `${wt("aninhada_pai")}/tmp/cvg-wt-T-20261231-aninhada.AbC123`, seen: [["z", 50, 130, wt("aninhada")]], from: "z", inferred: false },
  linha_de_diff: { seen: [["a2", 50, 130, "-cvg-wt-T-20261231-linha_de_diff.AbC123"]], from: "a2", inferred: false },
  // fora de cvg-wt e de cvg-judge: o pedido do verificador basta, e o parecer impresso liga
  fora: { cwd: "/home/fake/repo", seen: [["p", 50, 130, "reasoning    motivo fora\nCHECK_VERIFY=UPHELD"]], why: "motivo fora", from: "p", inferred: false },
};

test("juiz em pasta do loop liga só a um chamador provado pelo registro", async () => {
  const dir = tmp();
  const sessions = new Map<string, unknown[]>();
  const codex = (name: string, cwd: string, prompt: string, why: string) =>
    writeLines(join(dir, "codex", `${name}.jsonl`), [
      { type: "session_meta", timestamp: at(100), payload: { session_id: name, cwd } },
      { type: "response_item", timestamp: at(100), payload: { type: "message", role: "user", content: [{ text: prompt }] } },
      { type: "response_item", timestamp: at(110), payload: { type: "message", role: "assistant", content: [{ text: JSON.stringify({ verdict: "UPHELD", reasoning: why }) }] } },
    ]);
  for (const [name, c] of Object.entries(CASES)) {
    codex(name, c.cwd ?? wt(name), PROMPT(`T-20261231-${name}`), c.why ?? `parecer ${name}`);
    c.seen.forEach(([session, called, returned, content], n) => {
      const ref = `${name}-${n}`;
      sessions.set(session, [
        ...(sessions.get(session) ?? [userRow(session, at(0), "vai")]),
        { ...asstRow(session, at(called), ref, "claude-x", 1, 1), message: { id: ref, model: "claude-x", content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: "x" } }] } },
        { ...userRow(session, at(returned), "", n + 1), uuid: `${ref}-r`, message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content }] } },
      ]);
    });
  }
  // o executor roda dentro da pasta do juiz e não conta como chamador
  const ref = "exec-0";
  sessions.set("executor", [
    { ...userRow("executor", at(0), "vai"), cwd: wt("pasta_coberta") },
    { ...asstRow("executor", at(40), ref, "claude-x", 1, 1), cwd: wt("pasta_coberta"), message: { id: ref, model: "claude-x", content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: "x" } }] } },
    { ...userRow("executor", at(140), "", 1), cwd: wt("pasta_coberta"), message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: wt("pasta_coberta") }] } },
  ]);
  sessions.set("homonimo", sessions.get("homonimo")!.map((r: any) => ({ ...r, cwd: "/tmp/y/cvg-wt-T-20261231-homonima.AbC123" })));
  for (const [name, rows] of sessions) writeLines(join(dir, "claude", "p", `${name}.jsonl`), rows);
  // codex na pasta do loop sem o pedido do verificador é executor, não juiz
  codex("codex_executor", wt("codex_executor"), "implemente a tarefa", "x");
  const path = config(dir, { codex_roots: [join(dir, "codex")] });
  const { db } = await ingest(path);
  derive(db, loadConfig(path), null); // reler não duplica

  const byExt = new Map(listRuns(db).map((r) => [r.externalId, r]));
  const edges = db.raw.prepare("SELECT * FROM edge").all() as any[];
  for (const [name, c] of Object.entries(CASES)) {
    const judge = byExt.get(name)!;
    expect([name, judge.role, judge.child]).toEqual([name, "judge", true]);
    const into = edges.filter((e) => e.to_id === judge.id);
    expect([name, into.map((e) => [e.from_id, e.kind, !!e.inferred])]).toEqual([name, c.from ? [[byExt.get(c.from)!.id, "spawn", c.inferred]] : []]);
  }
  expect(byExt.get("codex_executor")!.role).toBeNull();
  db.close();
});

test("a seta do juiz vai para quem o chamou", () => {
  const nodes = [{ id: 1, role: null }, { id: 2, role: null }, { id: 3, role: "judge" }];
  const { edges, nodes: placed } = layoutGraph(1, nodes, [{ from: 1, to: 2, kind: "spawn" }, { from: 2, to: 3, kind: "spawn" }]);
  expect(edges.filter((e) => e.kind === "evaluation")).toEqual([{ from: 3, to: 2, kind: "evaluation", judged: 2 }]);
  expect(placed.find((n) => n.id === 3)!.layer).toBe(0);
});
