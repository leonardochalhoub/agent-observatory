// effort por chamada e call_id (mensagem do modelo que produziu cada bloco), inclusive em banco antigo.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { openDb } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import { runSpans } from "../../src/server/spans";
import { config, tmp, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();

function scene(extra = 0) {
  const dir = tmp();
  const base = (s: number) => ({ sessionId: "s1", timestamp: at(s), cwd: "/r", uuid: `u${s}`, isSidechain: false });
  const msg = (s: number, id: string, block: unknown, effort?: string) => ({ ...base(s), type: "assistant", ...(effort && { effort }), message: { id, role: "assistant", model: "claude-x", content: [block], usage: { input_tokens: 1, output_tokens: 1 } } });
  writeLines(join(dir, "claude", "p", "s1.jsonl"), [
    msg(1, "m1", { type: "text", text: "oi" }, "high"),
    msg(2, "m1", { type: "tool_use", id: "t1", name: "Bash", input: {} }, "high"),
    msg(3, "m2", { type: "text", text: "fim" }),
  ]);
  const x = (s: number, type: string, payload: unknown) => ({ timestamp: at(s), type, payload });
  const say = (s: number) => x(s, "response_item", { type: "message", role: "assistant", content: [{ type: "output_text", text: `r${s}` }] });
  const use = (s: number, id: string) => x(s, "token_usage_record", { response_id: id, usage: { input_tokens: 1, output_tokens: 1 } });
  writeLines(join(dir, "codex", "2026", "rollout-c1.jsonl"), [
    x(0, "session_meta", { id: "c1", cwd: "/r" }),
    x(1, "event_msg", { type: "task_started" }),
    x(1, "turn_context", { model: "gpt-x", effort: "low" }),
    say(2),
    ...(extra < 0 ? [x(2, "token_usage_record", { usage: {} }), say(90)] : []),
    use(3, "r1"),
    x(4, "event_msg", { type: "task_started" }),
    say(5),
    ...Array.from({ length: Math.max(extra, 0) }, (_, i) => say(100 + i)),
    use(6, "r2"),
  ]);
  const cfg = loadConfig(config(dir, { codex_roots: [join(dir, "codex")] }));
  return { db: openDb(join(dir, "obs.db")), cfg, path: join(dir, "obs.db") };
}

const efforts = (db: ReturnType<typeof openDb>) => db.raw.prepare("SELECT message_id, effort FROM usage ORDER BY message_id").all().map((r: any) => [r.message_id, r.effort]);
const calls = (db: ReturnType<typeof openDb>) => db.raw.prepare("SELECT call_id FROM event WHERE type IN ('message','tool_call') ORDER BY call_id").all().map((r: any) => r.call_id);
const want = { efforts: [["m1", "high"], ["m2", null], ["r1", "low"], ["r2", null]], calls: ["m1", "m1", "m2", "r1", "r2"] };

describe("effort e call_id", () => {
  test("gravados na ingestão; turno sem turn_context fica nulo; o passo de modelo leva o effort", async () => {
    const { db, cfg } = scene();
    await ingestAll(db, cfg);
    expect(efforts(db)).toEqual(want.efforts);
    expect(calls(db)).toEqual(want.calls);
    const root = (db.raw.prepare("SELECT id FROM run WHERE external_id = 's1'").get() as any).id;
    expect(runSpans(db, root).filter((s) => s.kind === "modelo").map((s) => s.effort)).toEqual(["high", null]);
  });

  test("banco antigo: relê, preenche o que era nulo e não duplica nem marca como apagado", async () => {
    const { db, cfg, path } = scene();
    await ingestAll(db, cfg);
    const count = () => db.raw.prepare("SELECT (SELECT count(*) FROM event) AS e, (SELECT count(*) FROM usage) AS u, (SELECT count(*) FROM event WHERE src_line < 0) AS stale").get();
    const before = count();
    db.raw.exec("ALTER TABLE event DROP COLUMN call_id; ALTER TABLE usage DROP COLUMN effort; PRAGMA user_version = 0");
    db.close();
    const again = openDb(path);
    await ingestAll(again, cfg);
    expect(efforts(again)).toEqual(want.efforts);
    expect(calls(again)).toEqual(want.calls);
    const after = again.raw.prepare("SELECT (SELECT count(*) FROM event) AS e, (SELECT count(*) FROM usage) AS u, (SELECT count(*) FROM event WHERE src_line < 0) AS stale").get();
    expect(after).toEqual(before);
  });

  test("uso atrasado: mais de 500 blocos pendentes recebem o call_id", async () => {
    const { db, cfg } = scene(600);
    await ingestAll(db, cfg);
    expect(calls(db).filter((c) => c === "r2")).toHaveLength(601);
  });

  test("registro sem response_id não empresta o id seguinte; runs.jsonl fora de factory/ é relido", async () => {
    const { db, cfg, path } = scene(-1);
    await ingestAll(db, cfg);
    expect(calls(db)).toEqual([null, ...want.calls]);
    db.raw.prepare("INSERT INTO cursor (path, size, tail, offset, line, state, updated_at) VALUES ('/logs/factory-x/runs.jsonl', 1, 'a', 0, 0, '{}', ''), ('/r/factory/runs.jsonl', 1, 'a', 0, 0, '{}', '')").run();
    db.raw.exec("PRAGMA user_version = 2");
    db.close();
    const sizes = openDb(path).raw.prepare("SELECT size FROM cursor WHERE tail = 'a' OR path LIKE '%runs.jsonl' ORDER BY path").all().map((r: any) => r.size);
    expect(sizes).toEqual([-2, 1]);
  });
});
