// Entrada e saída redigidas de um passo de ferramenta.
import { join } from "node:path";
import { expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { spanDetail } from "../../src/server/spans";
import { tmp } from "./helpers";

const secret = "sk-ant-sintetico0000000000";

test("detalhe: só ferramenta de um run da árvore, pareada no próprio run e redigida", () => {
  const db = openDb(join(tmp(), "obs.db"));
  for (const id of [1, 2, 3]) db.raw.prepare("INSERT INTO run (id, external_id, source) VALUES (?,?,'claude-code')").run(id, `r${id}`);
  db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (1,2,'spawn','x',0,'x')").run();
  const event = (id: number, runId: number, type: string, ref: string | null, body: string | null, truncated = 0) =>
    db.raw.prepare("INSERT INTO event (id, run_id, type, ref, body, truncated, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,?,'x',1,'x',?)").run(id, runId, type, ref, body, truncated, String(id));
  event(10, 2, "tool_call", "a", `echo ${secret}`);
  event(11, 1, "tool_result", "a", "de outro run");
  event(12, 2, "tool_result", "a", `saiu ${secret}`, 1);
  event(13, 2, "tool_result", "a", "segundo resultado");
  event(14, 1, "tool_call", null, null);
  event(15, 1, "message", null, "texto");
  event(16, 3, "tool_call", "z", "fora da árvore");
  expect(spanDetail(db, 1, "f10")).toEqual({
    input: { text: "echo [REDIGIDO:anthropic]", truncated: false },
    output: { text: "saiu [REDIGIDO:anthropic]", truncated: true },
  });
  expect(spanDetail(db, 1, "f14")).toEqual({ input: null, output: null });
  for (const passo of ["f15", "f16", "f12", "f999", "a1", "m1", "f010", "f10x", "10", ""]) expect(spanDetail(db, 1, passo), passo).toBeUndefined();
});
