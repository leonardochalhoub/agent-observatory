// Detalhe dos passos de agente e de modelo: entrada e saída redigidas.
import { join } from "node:path";
import { expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { spanDetail } from "../../src/server/spans";
import { tmp } from "./helpers";

const secret = "sk-ant-sintetico0000000000";
const t = (s: number) => `2026-12-14T10:00:${String(s).padStart(2, "0")}.000Z`;

function db() {
  const db = openDb(join(tmp(), "obs.db"));
  for (const [id, source] of [[1, "claude-code"], [2, "codex"], [3, "claude-code"], [4, "claude-code"]] as const)
    db.raw.prepare("INSERT INTO run (id, external_id, source) VALUES (?,?,?)").run(id, `r${id}`, source);
  db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (1,2,'spawn','x',0,'x')").run();
  let n = 0;
  const event = (runId: number, s: number | null, type: string, name: string | null, body: string, truncated = 0) =>
    db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, truncated, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,?,'x',1,'x',?)").run(runId, s === null ? null : t(s), type, name, body, truncated, String(n++));
  const usage = (id: number, runId: number, s: number | null) =>
    db.raw.prepare("INSERT INTO usage (id, source, message_id, run_id, ts, provider, src_path, src_line, read_at, origins) VALUES (?,'x',?,?,?,'anthropic','x',1,'x','{}')").run(id, String(id), runId, s === null ? null : t(s));
  event(1, 1, "message", "user", `pedido ${secret}`);
  usage(10, 1, 2);
  event(1, 2, "message", "thinking", "penso");
  event(1, 3, "tool_call", "Bash", `echo ${secret}`);
  event(1, 4, "tool_result", null, "saiu", 1);
  event(1, 4, "context", "system", "contexto não entra");
  usage(11, 1, 5);
  event(1, 5, "message", "assistant", `fim ${secret}`);
  event(2, 1, "message", "user", "revise");
  usage(12, 2, 2);
  event(2, 3, "message", "assistant", "ok");
  usage(13, 1, null);
  usage(14, 3, 1); // fora da árvore de 1
  usage(15, 4, 2);
  usage(16, 4, 2);
  event(4, 2, "message", "assistant", "de qual chamada?");
  return db;
}

const part = (text: string, truncated = false) => ({ text, truncated });

test("agente: o primeiro pedido e a última resposta do próprio run", () => {
  const d = db();
  expect(spanDetail(d, 1, "a1")).toEqual({ input: part("pedido [REDIGIDO:anthropic]"), output: part("fim [REDIGIDO:anthropic]") });
  expect(spanDetail(d, 1, "a2")).toEqual({ input: part("revise"), output: part("ok") });
  expect(spanDetail(d, 4, "a4")).toEqual({ input: null, output: part("de qual chamada?") });
});

test("modelo do Claude: o que entrou desde a chamada anterior e o que saiu até a seguinte", () => {
  const d = db();
  expect(spanDetail(d, 1, "m10")).toEqual({ input: part("pedido [REDIGIDO:anthropic]"), output: part("penso\n\nBash echo [REDIGIDO:anthropic]") });
  expect(spanDetail(d, 1, "m11")).toEqual({ input: part("saiu", true), output: part("fim [REDIGIDO:anthropic]") });
});

test("sem ligação segura é não registrada: Codex, sem instante, instante repetido", () => {
  const d = db();
  const none = { input: null, output: null };
  expect(spanDetail(d, 1, "m12")).toEqual(none);
  expect(spanDetail(d, 1, "m13")).toEqual(none);
  expect(spanDetail(d, 4, "m15")).toEqual(none);
});

test("passo fora da árvore ou inexistente", () => {
  const d = db();
  for (const passo of ["a3", "m14", "a999", "m999", "j1", "e1", "d1", "a01", "m1x"]) expect(spanDetail(d, 1, passo), passo).toBeUndefined();
});
