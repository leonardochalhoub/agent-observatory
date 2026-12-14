// Árvore de passos (agentes e ferramentas) com linhas sintéticas.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { runTree } from "../../src/server/metrics";
import { runSpans } from "../../src/server/spans";
import { tmp } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();

function scene() {
  const db = openDb(join(tmp(), "obs.db"));
  const run = (id: number, name: string, source: string, start: string | null, end: string | null) =>
    db.raw.prepare("INSERT INTO run (id, external_id, source, name, started_at, ended_at) VALUES (?,?,?,?,?,?)").run(id, `r${id}`, source, name, start, end);
  const edge = (from: number, to: number) => db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,'spawn','x',0,'x')").run(from, to);
  let n = 0;
  const event = (runId: number, type: string, ts: string | null, ref: string | null, name: string | null = null, error = 0) =>
    db.raw.prepare("INSERT INTO event (run_id, ts, type, name, ref, error, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,?,'x',1,'x',?)").run(runId, ts, type, name, ref, error, String(n++));
  run(1, "raiz", "claude-code", at(0), at(100));
  run(2, "filho", "codex", at(5), null);
  run(3, "neto", "claude-code", at(20), at(10));
  edge(1, 2);
  edge(2, 3);
  edge(1, 3); // neto: vale a primeira aresta que chega (de 1)
  edge(3, 1); // ciclo não repete nem trava
  event(1, "tool_call", at(1), "a", "Read");
  event(1, "tool_result", at(3), "a");
  event(1, "tool_call", at(30), "b", "Bash");
  event(1, "tool_result", at(31), "b", null, 1);
  event(1, "tool_call", at(40), "c", "Edit");
  event(1, "tool_call", at(50), "d", "Grep");
  event(1, "tool_result", at(49), "d");
  event(1, "tool_call", null, null, "SemRef");
  event(1, "message", at(2), null);
  event(2, "tool_call", at(6), "a", "shell"); // mesmo ref em outro run não pareia com o de 1
  event(2, "tool_result", at(7), "a");
  return db;
}

describe("passos", () => {
  test("chamadas de modelo com tokens, custo e duração inferida do evento anterior do mesmo run", () => {
    const db = scene();
    const use = (runId: number, msg: string, ts: string | null, model: string | null) =>
      db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code',?,?,?,'anthropic',?,10,5,'x',1,'x','{}')").run(msg, runId, ts, model);
    use(1, "m1", at(2), "claude-x"); // o evento no mesmo instante não conta: o anterior é o de at(1)
    use(2, "m2", at(5.5), null); // o run 2 não tem evento antes: os do run 1 não servem
    use(1, "m3", null, "claude-x");
    const got = runSpans(db, 1).filter((s) => s.kind === "modelo");
    expect(got.map((s) => [s.depth, s.name, s.durationMs, s.inferred, s.tokens, s.nanoUsd, s.status])).toEqual([
      [1, "claude-x", 1000, true, 15, null, null],
      [2, "modelo não registrado", null, true, 15, null, null],
      [1, "claude-x", null, true, 15, null, null],
    ]);
  });


  test("o evento anterior é o de maior instante, mesmo gravado fora de ordem e a árvore já calculado", () => {
    const db = scene();
    db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code','m9',1,?,'anthropic','claude-x',1,1,'x',1,'x','{}')").run(at(45));
    const [call] = runSpans(db, 1, runTree(db, 1)).filter((s) => s.kind === "modelo");
    expect(call!.durationMs).toBe(5000); // at(40); at(49) e at(50) vieram depois
  });

  test("início: o registrado no agente e na ferramenta; no modelo, o evento anterior; sem instante é null", () => {
    const db = scene();
    db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code','m8',1,?,'anthropic','claude-x',1,1,'x',1,'x','{}')").run(at(45));
    const got = runSpans(db, 1);
    const start = (name: string) => got.find((s) => s.name === name)!.startMs;
    expect([start("raiz"), start("Read"), start("claude-x"), start("SemRef")]).toEqual([Date.parse(at(0)), Date.parse(at(1)), Date.parse(at(40)), null]);
  });

  test("agentes indentados sob o pai, ferramentas por ts, duração e status só com prova", () => {
    const got = runSpans(scene(), 1).map((s) => [s.depth, s.kind, s.name, s.durationMs, s.status]);
    expect(got).toEqual([
      [0, "agente", "raiz", 100_000, null],
      [1, "ferramenta", "Read", 2000, "ok"],
      [1, "agente", "filho", null, null],
      [2, "ferramenta", "shell", 1000, null], // Codex não registra erro
      [1, "agente", "neto", null, null], // fim antes do início
      [1, "ferramenta", "Bash", 1000, "erro"],
      [1, "ferramenta", "Edit", null, null],
      [1, "ferramenta", "Grep", null, "ok"],
      [1, "ferramenta", "SemRef", null, null],
    ]);
    const ids = runSpans(scene(), 1).map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
