// F15a folha 3 (traces-api): uma linha por trace (sessão de agente), filtros, ordenação, página e totais do recorte. Fixture sintética.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { tmp } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
// glob em vez de import: sem o módulo (a base) a falha é a asserção abaixo, não "Cannot find module"
const traces: any = Object.values((import.meta as any).glob("../../src/server/traces.ts", { eager: true }) as Record<string, any>)[0] ?? {};
const NOW = new Date(Date.UTC(2026, 11, 13, 15, 0, 0));

interface Row { id: number; name: string; papel: string; especialista: string | null; project: string; model: string | null; effort: string | null; temperature: string; startedAt: string | null; durationMs: number | null; tokens: number | null; nanoUsd: number | null; spans: number; tools: number; errors: number; status: string }
interface Stats { traces: number; spans: number; tokens: number | null; nanoUsd: number | null; durationMs: number; tools: number; errors: number }
interface Page { total: number; count: number; rows: Row[]; stats: Stats }
type Q = Record<string, unknown>;
// a função ainda não existe na base: a falha tem que ser a asserção, não TypeError
const listTraces = (db: any, q: Q = {}): Page => {
  expect(typeof traces.listTraces, "listTraces exportada").toBe("function");
  return traces.listTraces(db, q, NOW);
};

function scene() {
  const db = openDb(join(tmp(), "obs.db"));
  const run = (id: number, name: string, source: string, role: string | null, start: string, end: string | null, project: string, especialista: string | null = null) =>
    db.raw.prepare("INSERT INTO run (id, external_id, source, name, role, started_at, ended_at, project, especialista) VALUES (?,?,?,?,?,?,?,?,?)").run(id, `r${id}`, source, name, role, start, end, project, especialista);
  const edge = (from: number, to: number, kind: string) => db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,'x',0,'x')").run(from, to, kind);
  let n = 0;
  const event = (runId: number, type: string, ts: string, ref: string | null, name: string | null, error = 0) =>
    db.raw.prepare("INSERT INTO event (run_id, ts, type, name, ref, error, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,?,'x',1,'x',?)").run(runId, ts, type, name, ref, error, String(n++));
  const use = (runId: number, msg: string, ts: string, provider: string, model: string, effort: string | null, t: number[]) =>
    db.raw
      .prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, effort, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'f.jsonl',7,'x','{}')")
      .run(provider === "codex" ? "codex" : "claude-code", msg, runId, ts, provider, model, effort, ...t);
  run(1, "Supervisor sintetico", "claude-code", null, at(0), at(100), "proj-a", "agentspec:architect:genai-architect");
  run(2, "Worker sintetico", "claude-code", null, at(5), at(80), "proj-a", "agentspec:python:python-developer");
  run(3, "Sub sintetico", "codex", null, at(10), at(60), "proj-a");
  run(4, "Juiz sintetico", "claude-code", "judge", at(90), at(99), "proj-a");
  run(5, "Solo sintetico", "claude-code", null, "2026-12-01T10:00:00.000Z", "2026-12-01T10:30:00.000Z", "proj-b");
  edge(1, 2, "spawn");
  edge(2, 3, "spawn");
  edge(1, 4, "participated");
  db.raw.prepare("INSERT INTO judgment (run_id, verdict, passes, judge_type, judge_temperature) VALUES (4,'UPHELD',1,'codigo',null)").run();
  event(1, "tool_call", at(1), "a", "Bash");
  event(1, "tool_result", at(2), "a", null, 1);
  event(1, "tool_call", at(3), "b", "Read");
  event(1, "tool_result", at(4), "b", null, 0);
  event(1, "context", at(0), null, "system");
  event(5, "tool_call", "2026-12-01T10:01:00.000Z", "z", "Edit");
  use(1, "m1", at(2.5), "anthropic", "claude-sonnet-5-5", "low", [100, 50, 10, 5, 1000]);
  use(1, "m2", at(70), "anthropic", "claude-sonnet-5-5", null, [7, 3, 0, 0, 20]);
  use(2, "m3", at(30), "anthropic", "claude-haiku-5-5", "high", [200, 80, 0, 0, 500]);
  use(3, "m4", at(40), "codex", "gpt-5-codex", null, [300, 90, 0, 0, 0]);
  use(4, "m5", at(95), "anthropic", "claude-opus-5-5", "medium", [40, 20, 0, 0, 0]);
  use(5, "m6", "2026-12-01T10:02:00.000Z", "anthropic", "claude-haiku-5-5", "low", [10, 10, 0, 0, 0]);
  return db;
}

const ids = (p: Page) => p.rows.map((r) => r.id);

describe("traces-api", () => {
  test("TR-1 uma linha por sessão, com papel, especialista, modelo, esforço, temperatura e contagens", () => {
    const p = listTraces(scene(), { sort: "nome", dir: "asc" });
    expect([p.total, p.count]).toEqual([5, 5]);
    const by = new Map(p.rows.map((r) => [r.id, r]));
    expect([1, 2, 3, 4, 5].map((i) => by.get(i)!.papel)).toEqual(["supervisor", "worker", "sub-worker", "juiz", "agente"]);
    const sup = by.get(1)!;
    expect([sup.name, sup.especialista, sup.project, sup.model, sup.effort, sup.temperature]).toEqual(["Supervisor sintetico", "agentspec:architect:genai-architect", "proj-a", "claude-sonnet-5-5", "low", "1,0 · padrão fixo da API"]);
    // spans próprios do trace: 1 agente + 2 ferramentas + 2 modelos + 1 contexto
    expect([sup.spans, sup.tools, sup.errors, sup.tokens, sup.durationMs]).toEqual([6, 2, 1, 1195, 100_000]);
    expect(sup.nanoUsd).toBeGreaterThan(0);
    expect(by.get(2)!.especialista).toBe("agentspec:python:python-developer");
    expect(by.get(3)!.especialista).toBeNull();
  });

  test("TR-2 cada filtro recorta a lista e o total do recorte (count) acompanha", () => {
    const db = scene();
    const q = (f: Q) => listTraces(db, f);
    expect(ids(q({ papel: "juiz" })).sort()).toEqual([4]);
    expect(ids(q({ papel: "worker,sub-worker" })).sort()).toEqual([2, 3]);
    expect(ids(q({ projeto: "proj-b" }))).toEqual([5]);
    expect(ids(q({ modelo: "claude-haiku-5-5" })).sort()).toEqual([2, 5]);
    expect(ids(q({ erro: true }))).toEqual([1]);
    expect(ids(q({ q: "sub sint" }))).toEqual([3]);
    expect(ids(q({ periodo: "dia" })).sort()).toEqual([1, 2, 3, 4]);
    expect(ids(q({ periodo: "mes" })).sort()).toEqual([1, 2, 3, 4, 5]);
    const done = q({ estado: q({}).rows[0]!.status });
    expect(done.count).toBe(q({}).rows.filter((r) => r.status === q({}).rows[0]!.status).length);
    const filtered = q({ papel: "juiz" });
    expect([filtered.total, filtered.count]).toEqual([5, 1]);
    expect(q({ papel: "inexistente" }).count).toBe(0);
  });

  test("TR-3 ordenação por coluna nos dois sentidos; padrão: início, o mais novo primeiro", () => {
    const db = scene();
    expect(ids(listTraces(db, {}))[0]).toBe(4);
    expect(ids(listTraces(db, { sort: "inicio", dir: "asc" }))[0]).toBe(5);
    expect(ids(listTraces(db, { sort: "tokens", dir: "desc" }))[0]).toBe(1);
    expect(ids(listTraces(db, { sort: "tokens", dir: "asc" }))[0]).toBe(5);
    expect(ids(listTraces(db, { sort: "duracao", dir: "desc" }))[0]).toBe(5);
    expect(ids(listTraces(db, { sort: "erros", dir: "desc" }))[0]).toBe(1);
  });

  test("TR-4 página: limit e offset recortam as linhas, nunca o total nem os totais do recorte", () => {
    const db = scene();
    const all = listTraces(db, { limit: 100 });
    const page = listTraces(db, { limit: 2, offset: 2 });
    expect(ids(page)).toEqual(ids(all).slice(2, 4));
    expect([page.total, page.count]).toEqual([5, 5]);
    expect(page.stats).toEqual(all.stats);
  });

  test("TR-5 os totais do recorte são a soma das linhas do recorte, com e sem filtro", () => {
    const db = scene();
    for (const f of [{}, { papel: "worker,sub-worker,juiz" }, { projeto: "proj-a" }, { erro: true }]) {
      const p = listTraces(db, { ...f, limit: 100 });
      const sum = (k: "spans" | "tools" | "errors" | "tokens" | "nanoUsd" | "durationMs") => p.rows.reduce((a, r) => a + (r[k] ?? 0), 0);
      expect(p.stats, JSON.stringify(f)).toEqual({ traces: p.rows.length, spans: sum("spans"), tokens: sum("tokens"), nanoUsd: sum("nanoUsd"), durationMs: sum("durationMs"), tools: sum("tools"), errors: sum("errors") });
    }
  });

  test("TR-6 o custo e os tokens das linhas somam os da execução inteira", () => {
    const db = scene();
    const p = listTraces(db, { projeto: "proj-a", limit: 100 });
    expect(p.stats.tokens).toBe(1195 + 780 + 390 + 60);
  });
});
