// O detalhe de um trace não relê o banco por agente chamado: nem os eventos inteiros de cada um, nem o estado do Orca (tarefa 386).
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { openDb } from "../../src/server/db";
import { traceDetail } from "../../src/server/traces";
import { tmp } from "./helpers";

function leituras(filhos: number) {
  const db = openDb(join(tmp(), "obs.db"));
  const run = db.raw.prepare("INSERT INTO run (id, external_id, source, kind, project) VALUES (?, ?, 'claude-code', 'main', 'loja-app')");
  run.run(1, "r1");
  for (let id = 2; id < filhos + 2; id++) {
    run.run(id, `r${id}`);
    db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (1, ?, 'spawn', 'teste', 0, 'teste')").run(id);
  }
  const espia = vi.spyOn(db.raw, "prepare");
  expect(traceDetail(db, 1)!.filhos).toHaveLength(filhos);
  const sql = espia.mock.calls.map(([s]) => s);
  espia.mockRestore();
  db.raw.close();
  return { eventosInteiros: sql.filter((s) => s.startsWith("SELECT * FROM event")).length, orca: sql.filter((s) => s.includes("key = 'orca'")).length };
}

test("TD-1: com 30 agentes chamados, as leituras caras são as mesmas de um só", () => {
  const um = leituras(1);
  expect(leituras(30)).toEqual(um);
  expect(um.eventosInteiros).toBe(0);
});
