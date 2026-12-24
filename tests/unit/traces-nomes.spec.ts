// F15b folha 1 (traces-nomes): nome legível, tarefa e projeto de cada trace; nunca "judge" sozinho nem pasta temporária. Fixture sintética.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { tmp } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
// glob em vez de import: a base não muda de módulo, mas a falha tem que ser a asserção, não "Cannot find module"
const traces: any = Object.values((import.meta as any).glob("../../src/server/traces.ts", { eager: true }) as Record<string, any>)[0] ?? {};
const NOW = new Date(Date.UTC(2026, 11, 13, 15, 0, 0));
const TITULO = "Mostrar o custo de cada agente";
const SEM_PROVA = "tarefa não identificada";

interface Row { id: number; name: string; papel: string; project: string; tarefa: string | null; semProva: string | null }
const lista = (db: any): Row[] => {
  expect(typeof traces.listTraces, "listTraces exportada").toBe("function");
  return traces.listTraces(db, { limit: 50 }, NOW).rows;
};

function scene() {
  const db = openDb(join(tmp(), "obs.db"));
  const run = (id: number, o: { name: string; kind?: string; source?: string; role?: string | null; project: string; cwd?: string | null; task?: string | null; esp?: string | null; title?: string | null }) =>
    db.raw
      .prepare("INSERT INTO run (id, external_id, source, kind, name, title, role, started_at, ended_at, project, cwd, task_id, especialista) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(id, `r${id}`, o.source ?? "claude-code", o.kind ?? "main", o.name, o.title ?? null, o.role ?? null, at(id), at(id + 50), o.project, o.cwd ?? null, o.task ?? null, o.esp ?? null);
  const edge = (from: number, to: number, kind: string) => db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,'x',0,'x')").run(from, to, kind);
  // linha de papel da fábrica: o título e o repositório da folha (como o medidor)
  run(90, { name: "supervisor", kind: "fabrica_role", source: "fabrica", role: "supervisor", project: "repo-real", task: "T-20261201-folha-x", title: TITULO });
  run(1, { name: "Supervisor sintetico", project: "repo-real", task: "T-20261201-folha-x" });
  run(2, { name: "worker", project: "cvg-wt-T-20261201-folha-x-c2-99", cwd: "/tmp/cvg-wt-T-20261201-folha-x-c2-99", task: "T-20261201-folha-x-c2-99", esp: "agentspec:python:python-developer" });
  run(21, { name: "judge", role: "judge", project: "cvg-judge-ab12", cwd: "/tmp/cvg-judge-ab12", task: "T-20261201-folha-x-c2-1234" });
  run(22, { name: "judge", role: "judge", project: "tmpab12cd", cwd: "/tmp/tmpab12cd" });
  run(23, { name: "judge", role: "judge", project: "cvg-wt-T-1-2", cwd: "/tmp/ac-9/cvg-judge-9" });
  run(5, { name: "Solo sintetico", project: "proj-b" });
  edge(1, 2, "spawn");
  edge(1, 22, "participated");
  for (const j of [21, 22, 23]) db.raw.prepare("INSERT INTO judgment (run_id, verdict, passes, judge_type, judge_temperature) VALUES (?,'UPHELD',1,'juiz de código e SQL',null)").run(j);
  return db;
}

describe("traces-nomes", () => {
  test("TN-1 o juiz se chama pelo tipo e pela folha; a pasta temporária vira o repositório e o título da folha", () => {
    const by = new Map(lista(scene()).map((r) => [r.id, r]));
    expect([by.get(21)!.name, by.get(21)!.project, by.get(21)!.tarefa, by.get(21)!.semProva]).toEqual([`JUIZ de código e SQL · ${TITULO}`, "repo-real", TITULO, null]);
  });

  test("TN-2 o juiz sem folha própria usa a do pai que o chamou (aresta participated)", () => {
    const r = new Map(lista(scene()).map((x) => [x.id, x])).get(22)!;
    expect([r.name, r.project, r.tarefa]).toEqual([`JUIZ de código e SQL · ${TITULO}`, "repo-real", TITULO]);
  });

  test("TN-3 sem prova da folha: 'tarefa não identificada' e o motivo, nunca a pasta temporária", () => {
    const r = new Map(lista(scene()).map((x) => [x.id, x])).get(23)!;
    expect([r.name, r.project, r.tarefa]).toEqual([`JUIZ de código e SQL · ${SEM_PROVA}`, SEM_PROVA, null]);
    expect(r.semProva).toBe("pasta temporária sem folha registrada");
  });

  test("TN-4 o worker genérico se chama pelo especialista e pela folha; nome próprio não muda", () => {
    const by = new Map(lista(scene()).map((r) => [r.id, r]));
    expect([by.get(2)!.name, by.get(2)!.project, by.get(2)!.tarefa]).toEqual([`python-developer · ${TITULO}`, "repo-real", TITULO]);
    expect([by.get(1)!.name, by.get(1)!.project, by.get(1)!.tarefa]).toEqual(["Supervisor sintetico", "repo-real", TITULO]);
    expect([by.get(5)!.name, by.get(5)!.project, by.get(5)!.tarefa, by.get(5)!.semProva]).toEqual(["Solo sintetico", "proj-b", null, null]);
  });

  test("TN-5 em nenhuma linha o nome é genérico e o projeto é pasta temporária", () => {
    const rows = lista(scene());
    expect(rows.length).toBe(6);
    for (const r of rows) {
      expect(r.name.trim().toLowerCase(), `nome do trace ${r.id}`).not.toMatch(/^(judge|agente|agent|worker|executor|supervisor|sub-?worker)?$/);
      expect(r.project, `projeto do trace ${r.id}`).not.toMatch(/^(tmp|cvg-judge-|cvg-wt-)/);
    }
  });
});
