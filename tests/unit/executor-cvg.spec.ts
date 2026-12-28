// Executor do `cvg loop` (sessão em cvg-wt-*) liga ao supervisor pelo que ficou registrado nos resultados de ferramenta.
// Fixtures sintéticas no formato da execução real: pasta aleatória, ramo `loop/<id da folha>-<n>`, sem texto de mensagem real.
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { derive } from "../../src/server/derive";
import { listRuns, runTree } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 31, 23, 59, s)).toISOString();
const wt = (n: string) => `/tmp/x/cvg-wt-${n}`;
const loop = (n: string) => `isolation: worktree ${wt(n)} (branch loop/T-20261231-x)`;

/** executor -> [folha (ramo), resultados que o citam: sessão, segundo da chamada, segundo do resultado, texto] e a ligação esperada. */
type Seen = [string, number, number, string];
const CASES: Record<string, { branch: string; seen: Seen[]; from?: string; inferred?: boolean; name?: string }> = {
  pasta_provada: { branch: "loop/T-20261231-fol-1234", seen: [["sup", 50, 130, `HANDOFF path=${wt("pasta_provada")}/cvg/x.json`]], from: "sup", inferred: false, name: "executor fol · c1" },
  ciclo_c2: { branch: "loop/T-20261231-fol-c2-1235", seen: [["sup", 50, 130, `path=${wt("ciclo_c2")}/a`]], from: "sup", inferred: false, name: "executor fol · c2" },
  ciclo_d: { branch: "loop/T-20261231-fol-d-1236", seen: [["sup", 50, 130, `path=${wt("ciclo_d")}/a`]], from: "sup", inferred: false, name: "executor fol · d" },
  linha_do_loop: { branch: "loop/T-20261231-lin-1", seen: [["sup", 200, 201, loop("linha_do_loop")]], from: "sup", inferred: true },
  folha_e_marca: { branch: "loop/T-20261231-mar-9", seen: [["sup", 50, 130, "Runtime contract written: cvg/execution/T-20261231-mar/execution-profile.yaml"]], from: "sup", inferred: true },
  // a chamada que cobriu a execução inteira mostra o fim do loop, sem citar pasta nem folha: inferida
  fundo_cobre: { branch: "loop/T-20261231-fun-1", seen: [["sup", 50, 130, "worktree removed — the work is committed.\nFUNDO=FIM rc=0 log=/x/log"]], from: "sup", inferred: true },
  fundo_nao_cobre_o_fim: { branch: "loop/T-20261231-nfi-1", seen: [["sup", 50, 105, "FUNDO=RODANDO rode o MESMO comando de novo"]] },
  fundo_duas_cobrem: { branch: "loop/T-20261231-fdu-1", seen: [["sup", 50, 130, "FUNDO=FIM rc=0"], ["outra", 60, 140, "worktree removed"]] },
  // sem prova: continua solto, sem ligação inventada
  sem_prova: { branch: "loop/T-20261231-sem-1", seen: [] },
  so_citada_depois: { branch: "loop/T-20261231-dep-1", seen: [["sup", 200, 201, `ls ${wt("so_citada_depois")}`]] },
  pasta_parecida: { branch: "loop/T-20261231-par-1", seen: [["sup", 50, 130, `${wt("pasta_parecida")}9/a`]] },
  duas_provam: { branch: "loop/T-20261231-dup-1", seen: [["sup", 50, 130, wt("duas_provam")], ["outra", 60, 140, wt("duas_provam")]] },
  marca_de_outra_folha: { branch: "loop/T-20261231-uma-1", seen: [["sup", 50, 130, "Runtime contract written: cvg/execution/T-20261231-uma-c2/execution-profile.yaml"]] },
  folha_sem_cobrir: { branch: "loop/T-20261231-cob-1", seen: [["sup", 120, 130, "cvg/execution/T-20261231-cob/execution-profile.yaml"]] }, // a chamada começou depois do executor
};

test("executor do loop liga só ao supervisor provado pelo registro", async () => {
  const dir = tmp();
  const sessions = new Map<string, any[]>([["sup", [userRow("sup", at(0), "vai")]], ["outra", [userRow("outra", at(0), "vai")]]]);
  // cada caso numa janela própria: as chamadas de um não cobrem o executor de outro
  Object.entries(CASES).forEach(([name, c], i) => {
    const off = 1000 * i;
    const rows = [
      { ...userRow(name, at(100 + off), "implemente"), cwd: wt(name), gitBranch: c.branch },
      { ...asstRow(name, at(110 + off), `${name}-a`, "claude-haiku-5-5", 1, 1), cwd: wt(name), gitBranch: c.branch },
    ];
    sessions.set(name, rows);
    c.seen.forEach(([session, called, returned, content], n) => {
      const ref = `${name}-${n}`;
      sessions.get(session)!.push(
        { ...asstRow(session, at(called + off), ref, "claude-x", 1, 1), message: { id: ref, model: "claude-x", content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: "x" } }] } },
        { ...userRow(session, at(returned + off), "", n + 1), uuid: `${ref}-r`, message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content }] } },
      );
    });
  });
  for (const [name, rows] of sessions) writeLines(join(dir, "claude", "p", `${name}.jsonl`), rows);
  const path = config(dir);
  const { db } = await ingest(path);
  derive(db, loadConfig(path), null); // reler não duplica

  const byExt = new Map(listRuns(db).map((r) => [r.externalId, r]));
  const edges = db.raw.prepare("SELECT * FROM edge").all() as any[];
  for (const [name, c] of Object.entries(CASES)) {
    const run = byExt.get(name)!;
    const into = edges.filter((e) => e.to_id === run.id);
    expect([name, into.map((e) => [e.from_id, e.kind, !!e.inferred])]).toEqual([name, c.from ? [[byExt.get(c.from)!.id, "spawn", c.inferred]] : []]);
    expect([name, run.child]).toEqual([name, !!c.from]); // ligado sai da lista; sem prova continua solto
    if (c.name) expect([name, (db.raw.prepare("SELECT name FROM run WHERE id = ?").get(run.id) as any).name]).toEqual([name, c.name]);
  }
  // o executor ligado é worker do supervisor, e o supervisor tem filhos
  const tree = runTree(db, byExt.get("sup")!.id);
  const worker = tree.nodes.find((n: any) => n.externalId === "pasta_provada") as any;
  expect(worker.papel).toBe("worker");
  expect((tree.nodes.find((n: any) => n.externalId === "sup") as any).papel).toBe("supervisor");
  db.close();
});
