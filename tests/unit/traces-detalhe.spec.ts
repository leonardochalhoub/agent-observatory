// F15b folha 3 (trace-cabecalho): `traceDetail` devolve o cabeçalho de um trace (estatísticas, pai e filhos). Fixture sintética.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { tmp } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
const traces: any = Object.values((import.meta as any).glob("../../src/server/traces.ts", { eager: true }) as Record<string, any>)[0] ?? {};
const NOW = new Date(Date.UTC(2026, 11, 13, 15, 0, 0));
const detalhe = (db: any, id: number): any => {
  expect(typeof traces.traceDetail, "traceDetail exportada").toBe("function");
  return traces.traceDetail(db, id, NOW);
};

function scene() {
  const db = openDb(join(tmp(), "obs.db"));
  const run = (id: number, name: string, role: string | null, start: number, end: number, esp: string | null = null) =>
    db.raw.prepare("INSERT INTO run (id, external_id, source, kind, name, role, started_at, ended_at, project, especialista) VALUES (?,?,'claude-code','main',?,?,?,?,'proj-a',?)").run(id, `r${id}`, name, role, at(start), at(end), esp);
  const edge = (from: number, to: number, kind: string) => db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,'x',0,'x')").run(from, to, kind);
  let n = 0;
  const event = (runId: number, type: string, ts: string, name: string | null, ref: string | null = null, error = 0) =>
    db.raw.prepare("INSERT INTO event (run_id, ts, type, name, ref, error, body, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,?,'x','x',1,'x',?)").run(runId, ts, type, name, ref, error, String(n++));
  const use = (runId: number, msg: string, ts: string, effort: string | null, t: number[]) =>
    db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, effort, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('claude-code',?,?,?,'anthropic','claude-sonnet-5-5',?,?,?,?,?,?,'f.jsonl',7,'x','{}')").run(msg, runId, ts, effort, ...t);
  run(1, "Supervisor sintetico", null, 0, 100, "agentspec:architect:genai-architect");
  run(2, "Worker sintetico", null, 5, 80, "agentspec:python:python-developer");
  run(3, "Juiz sintetico", "judge", 90, 99);
  edge(1, 2, "spawn");
  edge(1, 3, "participated");
  event(2, "message", at(6), "user");
  event(2, "message", at(30), "user");
  event(2, "tool_call", at(7), "Bash", "a");
  event(2, "tool_result", at(8), null, "a", 1);
  event(2, "tool_call", at(9), "Read", "b");
  event(2, "tool_result", at(10), null, "b", 0);
  use(2, "m1", at(7), "low", [100, 50, 10, 5, 1000]);
  use(2, "m2", at(31), "low", [7, 3, 1, 0, 20]);
  return db;
}

describe("traces-detalhe", () => {
  test("TD-1 o cabeçalho traz as estatísticas do trace: tokens por tipo que somam o total, custo e atividade", () => {
    const d = detalhe(scene(), 2);
    const t = d.trace;
    expect([t.id, t.name, t.papel, t.especialista, t.project, t.model, t.effort]).toEqual([2, "Worker sintetico", "worker", "agentspec:python:python-developer", "proj-a", "claude-sonnet-5-5", "low"]);
    expect(t.tokensBy).toEqual({ input: 107, output: 53, cacheWriteShort: 11, cacheWriteLong: 5, cacheRead: 1020 });
    const b = t.tokensBy;
    expect(t.tokens).toBe(b.input + b.output + b.cacheWriteShort + b.cacheWriteLong + b.cacheRead);
    expect(t.nanoUsd).toBeGreaterThan(0);
    expect([t.turnos, t.chamadas, t.tools, t.errors, t.durationMs]).toEqual([2, 2, 2, 1, 75_000]);
  });

  test("TD-2 a soma bate com a linha da lista (mesmos tokens, custo, spans e erros)", () => {
    const db = scene();
    const linha = traces.listTraces(db, { limit: 50 }, NOW).rows.find((r: any) => r.id === 2);
    const t = detalhe(db, 2).trace;
    expect([t.tokens, t.nanoUsd, t.spans, t.errors, t.tools]).toEqual([linha.tokens, linha.nanoUsd, linha.spans, linha.errors, linha.tools]);
  });

  test("TD-3 pai e filhos, cada um com id, nome e papel", () => {
    const db = scene();
    expect(detalhe(db, 2).pai).toEqual({ id: 1, name: "Supervisor sintetico", papel: "supervisor" });
    expect(detalhe(db, 3).pai).toEqual({ id: 1, name: "Supervisor sintetico", papel: "supervisor" });
    const sup = detalhe(db, 1);
    expect(sup.pai).toBeNull();
    expect(sup.filhos).toEqual([{ id: 2, name: "Worker sintetico", papel: "worker" }, { id: 3, name: expect.stringContaining("Juiz"), papel: "juiz" }]);
    expect(detalhe(db, 2).filhos).toEqual([]);
  });

  test("TD-4 a temperatura nunca vem vazia e o trace desconhecido é undefined", () => {
    const db = scene();
    for (const id of [1, 2, 3]) expect(detalhe(db, id).trace.temperature.length).toBeGreaterThan(0);
    expect(detalhe(db, 999)).toBeUndefined();
  });
});
