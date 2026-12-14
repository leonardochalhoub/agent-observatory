// Julgamento, gate, contexto e decisão como passos, com linhas sintéticas.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { runSpans } from "../../src/server/spans";
import { tmp } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();

function scene() {
  const db = openDb(join(tmp(), "obs.db"));
  const run = (id: number, name: string) =>
    db.raw.prepare("INSERT INTO run (id, external_id, source, name, started_at, ended_at) VALUES (?,?,'claude-code',?,?,?)").run(id, `r${id}`, name, at(0), at(100));
  run(1, "raiz");
  run(2, "juiz");
  db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (1,2,'participated','x',0,'x')").run();
  let n = 0;
  const event = (runId: number, type: string, ts: string | null, name: string | null) =>
    db.raw.prepare("INSERT INTO event (run_id, ts, type, name, error, src_path, src_line, read_at, key) VALUES (?,?,?,?,0,'x',1,'x',?)").run(runId, ts, type, name, String(n++));
  event(1, "tool_call", at(5), "Read");
  event(1, "gate", at(3), "run");
  event(1, "context", null, null);
  event(1, "context", at(1), "developer");
  event(1, "message", at(2), "assistant");
  db.raw.prepare("INSERT INTO decision (run_id, task_id, who, what, why, evidence_ref, ts, src_path, src_line, read_at, key) VALUES (1,'t','gate','UPHELD',NULL,'e',?,'x',1,'x','k')").run(at(4));
  db.raw.prepare("INSERT INTO judgment VALUES (2,'REFUTED',1,'llm',0.2)").run();
  return db;
}

describe("julgamento, gate, contexto e decisão", () => {
  test("entram sob o agente, por instante, sem duração inventada; sem instante vão ao fim", () => {
    const got = runSpans(scene(), 1);
    expect(got.map((s) => [s.kind, s.depth, s.name])).toEqual([
      ["agente", 0, "raiz"],
      ["agente", 1, "juiz"],
      ["julgamento", 2, "llm"],
      ["contexto", 1, "developer"],
      ["gate", 1, "gate run"],
      ["decisão", 1, "gate: UPHELD"],
      ["ferramenta", 1, "Read"],
      ["contexto", 1, "nome não registrado"],
    ]);
    for (const s of got.filter((s) => ["gate", "contexto", "decisão", "julgamento"].includes(s.kind))) expect([s.durationMs, s.status]).toEqual([null, null]);
    expect(got.find((s) => s.kind === "gate")!.startMs).toBe(Date.parse(at(3)));
    expect(got.find((s) => s.kind === "julgamento")).toMatchObject({ startMs: null, verdict: "REFUTED", temperature: 0.2 });
    expect(new Set(got.map((s) => s.id)).size).toBe(got.length);
  });

  test("julgamento sem tipo, veredito nem temperatura", () => {
    const db = scene();
    db.raw.prepare("UPDATE judgment SET verdict = NULL, judge_type = NULL, judge_temperature = NULL").run();
    expect(runSpans(db, 1).find((s) => s.kind === "julgamento")).toMatchObject({ name: "tipo não registrado", verdict: null, temperature: null });
  });
});
