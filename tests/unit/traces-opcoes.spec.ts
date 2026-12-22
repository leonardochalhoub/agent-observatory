// F15b folha 2 (traces-filtros-mais): a API devolve as opções de Tarefa, Projeto e Modelo e filtra por tarefa. Fixture sintética.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { tmp } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
const traces: any = Object.values((import.meta as any).glob("../../src/server/traces.ts", { eager: true }) as Record<string, any>)[0] ?? {};
const NOW = new Date(Date.UTC(2026, 11, 13, 15, 0, 0));
const lista = (db: any, q: Record<string, unknown> = {}): any => {
  expect(typeof traces.listTraces, "listTraces exportada").toBe("function");
  return traces.listTraces(db, { limit: 50, ...q }, NOW);
};

function scene() {
  const db = openDb(join(tmp(), "obs.db"));
  const run = (id: number, name: string, project: string, task: string | null, start: string) =>
    db.raw.prepare("INSERT INTO run (id, external_id, source, kind, name, started_at, ended_at, project, task_id) VALUES (?,?,?,?,?,?,?,?,?)").run(id, `r${id}`, "claude-code", "main", name, start, start, project, task);
  const fab = (id: number, task: string, title: string, project: string) =>
    db.raw.prepare("INSERT INTO run (id, external_id, source, kind, name, title, role, project, task_id) VALUES (?,?,'fabrica','fabrica_role','supervisor',?, 'supervisor', ?, ?)").run(id, `f${id}`, title, project, task);
  const use = (runId: number, msg: string, model: string) =>
    db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('claude-code',?,?,?,'anthropic',?,1,1,0,0,0,'f.jsonl',1,'x','{}')").run(msg, runId, at(1), model);
  fab(90, "T-20261201-folha-a", "Folha A", "repo-a");
  fab(91, "T-20261201-folha-b", "Folha B", "repo-b");
  run(1, "Um", "repo-a", "T-20261201-folha-a", at(0));
  run(2, "Dois", "repo-b", "T-20261201-folha-b", at(0));
  run(3, "Tres", "proj-avulso", null, "2026-11-01T10:00:00.000Z");
  use(1, "m1", "claude-sonnet-5-5");
  use(2, "m2", "claude-haiku-5-5");
  use(3, "m3", "claude-haiku-5-5");
  return db;
}

describe("traces-opcoes", () => {
  test("TO-1 a resposta traz as opções de tarefa, projeto e modelo, sem repetição e em ordem alfabética", () => {
    const p = lista(scene());
    expect(p.opcoes).toEqual({ tarefas: ["Folha A", "Folha B"], projetos: ["proj-avulso", "repo-a", "repo-b"], modelos: ["claude-haiku-5-5", "claude-sonnet-5-5"] });
  });

  test("TO-2 as opções não mudam com o filtro (são do conjunto inteiro)", () => {
    const db = scene();
    const todas = lista(db).opcoes;
    expect(todas?.tarefas).toEqual(["Folha A", "Folha B"]);
    expect(lista(db, { tarefa: "Folha A" }).opcoes).toEqual(todas);
  });

  test("TO-3 o filtro por tarefa vale o título exato e os totais do recorte batem", () => {
    const p = lista(scene(), { tarefa: "Folha B" });
    expect([p.count, p.rows.map((r: any) => r.id), p.stats.traces]).toEqual([1, [2], 1]);
  });

  test("TO-4 tarefa, projeto, modelo e período se combinam (E)", () => {
    const db = scene();
    expect(lista(db, { projeto: "repo-a", modelo: "claude-sonnet-5-5", tarefa: "Folha A" }).rows.map((r: any) => r.id)).toEqual([1]);
    expect(lista(db, { projeto: "repo-a", modelo: "claude-haiku-5-5" }).count).toBe(0);
    expect(lista(db, { tarefa: "Folha A", projeto: "repo-b" }).count).toBe(0);
    expect(lista(db, { periodo: "dia" }).rows.map((r: any) => r.id).sort()).toEqual([1, 2]);
  });
});
