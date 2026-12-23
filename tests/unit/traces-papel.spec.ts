// F15d traces-papel: na aba Traces, o papel e o projeto de cada agente são os do resto do painel. Fixture sintética, com as pastas na forma em que a ingestão as grava.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { runTree } from "../../src/server/metrics";
import { listTraces, traceDetail } from "../../src/server/traces";
import { tmp } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
const NOW = new Date(Date.UTC(2026, 11, 13, 15, 0, 0));
const SEM_PROVA = "tarefa não identificada";
const [CONVERSA, SUP, EXEC, SUBEXEC, JUIZ, SUP2, WORKER, SUBWORKER, SOLTO, ROTULADO] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Uma conversa chama dois supervisores e um worker; o primeiro supervisor tem um executor, que chama um subagente, e um juiz. */
function cena() {
  const db = openDb(join(tmp(), "obs.db"));
  // o Claude Code grava a pasta como "-tmp-cvg-wt-x": barra e ponto viram hífen, com um hífen na frente
  const crua = (cwd: string) => cwd.replace(/[^\p{L}\d]/gu, "-");
  const run = (id: number, cwd: string, o: { kind?: string; source?: string; role?: string; papel?: string; task?: string; title?: string; project?: string } = {}) =>
    db.raw
      .prepare("INSERT INTO run (id, external_id, source, kind, name, title, role, papel, started_at, ended_at, project, cwd, task_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(id, `r${id}`, o.source ?? "claude-code", o.kind ?? "main", `Agente ${id}`, o.title ?? null, o.role ?? null, o.papel ?? null, at(id), at(id + 50), o.project ?? crua(cwd), cwd, o.task ?? null);
  const edge = (from: number, to: number, kind = "spawn") => db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,'x',0,'x')").run(from, to, kind);
  run(90, "/home/fake/loja", { kind: "fabrica_role", source: "fabrica", role: "supervisor", project: "loja", task: "T-20261201-folha-x", title: "Mostrar o custo" });
  run(CONVERSA, "/home/fake/.orca/bots/coordenador");
  run(SUP, "/home/fake/orca/workspaces/loja/pasta-um", { papel: "supervisor" });
  run(EXEC, "/tmp/cvg-wt-Ab12Cd", { task: "T-20261201-folha-x-4321" });
  run(SUBEXEC, "/tmp/cvg-wt-Ab12Cd");
  run(JUIZ, "/tmp/cvg-judge-9", { role: "judge" });
  run(SUP2, "/home/fake/agenda", { papel: "supervisor" });
  run(WORKER, "/home/fake/agenda", { papel: "worker" });
  run(SUBWORKER, "/home/fake/agenda");
  run(SOLTO, "/tmp/cvg-wt-Ef34Gh");
  run(ROTULADO, "/home/fake/loja", { project: "loja" });
  for (const [de, para] of [[CONVERSA, SUP], [CONVERSA, SUP2], [CONVERSA, WORKER], [SUP, EXEC], [EXEC, SUBEXEC], [WORKER, SUBWORKER]] as const) edge(de, para);
  edge(SUP, JUIZ, "participated");
  return db;
}
const lista = (db: ReturnType<typeof cena>, filtro: object = {}) => new Map(listTraces(db, { limit: 50, ...filtro }, NOW).rows.map((r) => [r.id, r]));

describe("traces-papel", () => {
  test("TP-1: o supervisor chamado por uma conversa é supervisor; quem ele chama é worker; quem um worker chama é sub-worker", () => {
    const by = lista(cena());
    const papeis = [CONVERSA, SUP, EXEC, SUBEXEC, JUIZ, SUP2, WORKER, SUBWORKER, SOLTO].map((id) => by.get(id)!.papel);
    expect(papeis).toEqual(["supervisor", "supervisor", "worker", "sub-worker", "juiz", "supervisor", "worker", "sub-worker", "agente"]);
  });

  test("TP-2: o papel é o do desenho da arquitetura e o mesmo na lista, na página do trace e no filtro", () => {
    const db = cena();
    const by = lista(db);
    const doDesenho = new Map(runTree(db, SUP)!.nodes.map((n) => [n.id, n.papel === "executor" ? "worker" : n.papel]));
    expect(doDesenho.size).toBe(4);
    for (const [id, papel] of doDesenho) expect(by.get(id)!.papel, `agente ${id}`).toBe(papel);
    for (const [id, r] of by) expect(traceDetail(db, id)!.trace.papel, `página do trace ${id}`).toBe(r.papel);
    expect([...lista(db, { papel: "supervisor" }).keys()].sort((a, b) => a - b)).toEqual([CONVERSA, SUP, SUP2]);
  });

  test("TP-3: o projeto é o nome curto do resto do painel, nunca a pasta crua", () => {
    const by = lista(cena());
    expect([SUP, SUP2, ROTULADO].map((id) => by.get(id)!.project)).toEqual(["loja", "agenda", "loja"]);
    for (const [id, r] of by) expect(r.project, `projeto do trace ${id}`).not.toMatch(/^-|cvg-|^tmp|\//);
  });

  test("TP-4: na cópia temporária, vale o projeto da tarefa; sem a tarefa, o motivo", () => {
    const by = lista(cena());
    expect([by.get(EXEC)!.project, by.get(EXEC)!.tarefa]).toEqual(["loja", "Mostrar o custo"]);
    expect([by.get(SOLTO)!.project, by.get(SOLTO)!.tarefa, by.get(SOLTO)!.semProva]).toEqual([SEM_PROVA, null, "pasta temporária sem folha registrada"]);
  });

  test("TP-5: o filtro de projeto oferece os nomes curtos, sem repetir, e acha as linhas de cada um", () => {
    const db = cena();
    const { opcoes } = listTraces(db, { limit: 50 }, NOW);
    expect(opcoes.projetos).not.toContain(SEM_PROVA);
    expect(opcoes.projetos.filter((p) => /^-|cvg-|^tmp/.test(p))).toEqual([]);
    expect(new Set(opcoes.projetos).size).toBe(opcoes.projetos.length);
    expect(opcoes.projetos).toEqual(expect.arrayContaining(["agenda", "loja"]));
    expect([...lista(db, { projeto: "loja" }).keys()]).toEqual(expect.arrayContaining([SUP, EXEC, ROTULADO]));
  });
});
