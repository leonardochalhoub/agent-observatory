// F15a folha 1 (spans-campos): cada passo traz papel, modelo, esforço, temperatura, tokens por tipo e ferramenta. Fixture sintética.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { passos, runSpans } from "../../src/server/spans";
import { tmp } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();

function scene() {
  const db = openDb(join(tmp(), "obs.db"));
  const run = (id: number, name: string, source: string, role: string | null, start: string, end: string) =>
    db.raw.prepare("INSERT INTO run (id, external_id, source, name, role, started_at, ended_at) VALUES (?,?,?,?,?,?,?)").run(id, `r${id}`, source, name, role, start, end);
  const edge = (from: number, to: number, kind: string) => db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,'x',0,'x')").run(from, to, kind);
  let n = 0;
  const event = (runId: number, type: string, ts: string, ref: string, name: string | null, error = 0) =>
    db.raw.prepare("INSERT INTO event (run_id, ts, type, name, ref, error, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,?,'x',1,'x',?)").run(runId, ts, type, name, ref, error, String(n++));
  const use = (runId: number, msg: string, ts: string, provider: string, model: string | null, effort: string | null, t: number[]) =>
    db.raw
      .prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, effort, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'f.jsonl',7,'x','{}')")
      .run(provider === "codex" ? "codex" : "claude-code", msg, runId, ts, provider, model, effort, ...t);
  run(1, "Supervisor sintetico", "claude-code", null, at(0), at(100));
  run(2, "Worker sintetico", "claude-code", null, at(5), at(80));
  run(3, "Sub sintetico", "codex", null, at(10), at(60));
  run(4, "Juiz sintetico", "claude-code", "judge", at(90), at(99));
  edge(1, 2, "spawn");
  edge(2, 3, "spawn");
  edge(1, 4, "participated");
  db.raw.prepare("INSERT INTO judgment (run_id, verdict, passes, judge_type, judge_temperature) VALUES (4,'UPHELD',1,'codigo',null)").run();
  event(1, "tool_call", at(1), "a", "Bash");
  event(1, "tool_result", at(2), "a", null, 1);
  event(1, "tool_call", at(3), "b", "Read");
  event(1, "tool_result", at(4), "b", null, 0);
  use(1, "m1", at(2.5), "anthropic", "claude-sonnet-5-5", "low", [100, 50, 10, 5, 1000]);
  use(1, "m2", at(70), "anthropic", "claude-sonnet-5-5", null, [7, 3, 0, 0, 20]);
  use(2, "m3", at(30), "anthropic", "claude-haiku-5-5", "high", [200, 80, 0, 0, 500]);
  use(3, "m4", at(40), "codex", "gpt-5-codex", null, [300, 90, 0, 0, 0]);
  use(4, "m5", at(95), "anthropic", "claude-opus-5-5", "medium", [40, 20, 0, 0, 0]);
  return db;
}

describe("spans-campos", () => {
  test("SC-1 cada agente traz papel, modelo, esforço e temperatura, nunca vazia", () => {
    const got = runSpans(scene(), 1).filter((s) => s.kind === "agente");
    expect(got.map((s) => [s.run, s.papel, s.model, s.effort, s.temperature])).toEqual([
      [1, "supervisor", "claude-sonnet-5-5", "low", "1,0 · padrão fixo da API"],
      [2, "worker", "claude-haiku-5-5", "high", "1,0 · padrão fixo da API"],
      [3, "sub-worker", "gpt-5-codex", null, "padrão do provedor · não ajustável no Codex"],
      [4, "juiz", "claude-opus-5-5", "medium", "fixa · parâmetro removido pela API"],
    ]);
  });

  test("SC-2 chamada de modelo: tokens por tipo, esforço, temperatura e fonte; sem esforço fica null", () => {
    const got = runSpans(scene(), 1).filter((s) => s.kind === "modelo" && s.run === undefined);
    const byCall = got.map((s) => [s.model, s.effort, s.tokensBy, s.temperature, s.fonte]);
    expect(byCall).toContainEqual(["claude-sonnet-5-5", "low", { input: 100, output: 50, cacheWrite: 15, cacheRead: 1000 }, "1,0 · padrão fixo da API", "f.jsonl:7"]);
    expect(byCall).toContainEqual(["claude-sonnet-5-5", null, { input: 7, output: 3, cacheWrite: 0, cacheRead: 20 }, "1,0 · padrão fixo da API", "f.jsonl:7"]);
    expect(byCall).toContainEqual(["gpt-5-codex", null, { input: 300, output: 90, cacheWrite: 0, cacheRead: 0 }, "padrão do provedor · não ajustável no Codex", "f.jsonl:7"]);
  });

  test("SC-3 ferramenta: nome e erro", () => {
    const got = runSpans(scene(), 1).filter((s) => s.kind === "ferramenta");
    expect(got.map((s) => [s.tool, s.error])).toEqual([
      ["Bash", true],
      ["Read", false],
    ]);
  });

  test("SC-4 a soma dos tokens e do custo dos passos de modelo é a da execução", () => {
    const db = scene();
    const { spans, total } = passos(db, 1);
    const modelo = spans.filter((s) => s.kind === "modelo");
    expect(modelo.length).toBe(5);
    const sum = modelo.reduce((a, s) => a + (s.tokensBy?.input ?? NaN) + (s.tokensBy?.output ?? NaN) + (s.tokensBy?.cacheWrite ?? NaN) + (s.tokensBy?.cacheRead ?? NaN), 0);
    expect(sum).toBe(total.tokens.total);
    expect(sum).toBe(2425);
    const cost = modelo.reduce((a, s) => a + (s.nanoUsd ?? 0), 0);
    expect(cost).toBe(total.nanoUsd);
    expect(cost).toBeGreaterThan(0);
  });

  test("SC-5 sem modelo registrado a temperatura diz que não há registro", () => {
    const db = scene();
    db.raw.prepare("UPDATE usage SET model = NULL WHERE run_id = 2").run();
    const got = runSpans(db, 1).find((s) => s.kind === "agente" && s.run === 2)!;
    expect([got.model, got.temperature]).toEqual([null, "não registrado"]);
  });
});
