// T5 effort-ingestao: o effort de cada chamada, lido da fonte, nunca presumido.
// Tabela de casos: C1 Claude com effort; C2 Claude sem o campo; C3 Codex com turn_context; C4 Codex sem;
// C5 Codex que muda no meio; C6 Claude que muda no meio; C7 Codex turno sem campo não herda;
// C8 banco antigo relido preenche onde nulo, sem duplicar; C9 chamada repetida mantém um valor só.
import { join } from "node:path";
import { expect, test } from "vitest";
import { claudeCode } from "../../src/server/adapters/claude-code";
import { codex } from "../../src/server/adapters/codex";
import { openDb } from "../../src/server/db";
import { loadConfig } from "../../src/server/config";
import { ingestAll } from "../../src/server/ingest";
import { config, tableCounts, tmp, writeLines } from "./helpers";

const CLAUDE = "/home/fake/projects/p/ef-1.jsonl";
const CODEX = "/home/fake/codex/ef-cx.jsonl";
const ctx = (path: string, state: Record<string, any> = {}) => ({ path, line: 1, db: null as any, config: null as any, state });
const usages = (rows: any[]) => rows.filter((r) => r.kind === "usage");

function asst(id: string, effort?: string | null, ts = "2026-12-14T12:00:00.000Z") {
  return {
    type: "assistant", uuid: `u-${id}`, sessionId: "ef-1", timestamp: ts, cwd: "/home/fake/p", gitBranch: "main",
    ...(effort === undefined ? {} : { effort }),
    message: { id, model: "claude-sonnet-5-5", role: "assistant", content: [{ type: "text", text: "ok" }], usage: { input_tokens: 10, output_tokens: 20 } },
  };
}
const claudeRows = (r: any) => usages(claudeCode.parseLine(JSON.stringify(r), ctx(CLAUDE)));

const meta = { type: "session_meta", timestamp: "2026-12-14T12:00:00.000Z", payload: { session_id: "ef-cx", cwd: "/home/fake/p" } };
const turn = (effort?: string | null) => ({ type: "turn_context", timestamp: "2026-12-14T12:00:01.000Z", payload: { model: "gpt-6.3-astra", ...(effort === undefined ? {} : { effort }) } });
const record = (id: string) => ({
  type: "token_usage_record", timestamp: "2026-12-14T12:00:02.000Z",
  payload: { response_id: id, model: "gpt-6.3-astra", usage: { input_tokens: 10, cached_input_tokens: 0, cache_write_input_tokens: 0, output_tokens: 5, total_tokens: 15 } },
});
/** Lê as linhas na ordem, com o mesmo estado, e devolve o effort de cada chamada de uso. */
function codexEfforts(lines: any[]): (string | null | undefined)[] {
  const state: Record<string, any> = {};
  return lines.flatMap((l) => usages(codex.parseLine(JSON.stringify(l), ctx(CODEX, state)))).map((u) => u.effort);
}

test("C1 Claude com effort: a chamada leva o valor do registro assistant", () => {
  expect(claudeRows(asst("m1", "high")).map((u) => u.effort)).toEqual(["high"]);
});

test("C2 Claude sem o campo: sem dado (null), nunca um padrão presumido", () => {
  expect(claudeRows(asst("m1")).map((u) => u.effort)).toEqual([null]);
  expect(claudeRows(asst("m2", "")).map((u) => u.effort)).toEqual([null]);
});

test("C3 Codex com turn_context: a chamada leva o effort do turno", () => {
  expect(codexEfforts([meta, turn("low"), record("r1")])).toEqual(["low"]);
});

test("C4 Codex sem effort: sem turn_context e com turn_context sem o campo, null", () => {
  expect(codexEfforts([meta, record("r1")])).toEqual([null]);
  expect(codexEfforts([meta, turn(), record("r1")])).toEqual([null]);
});

test("C5 Codex com effort que muda no meio: cada chamada leva o do seu turno", () => {
  expect(codexEfforts([meta, turn("low"), record("r1"), record("r2"), turn("high"), record("r3")])).toEqual(["low", "low", "high"]);
});

test("C7 Codex: turno sem o campo depois de um com o campo não herda", () => {
  expect(codexEfforts([meta, turn("high"), record("r1"), turn(), record("r2")])).toEqual(["high", null]);
});

function bancoClaude(rows: any[]) {
  const dir = tmp();
  const cfgPath = config(dir);
  writeLines(join(dir, "claude", "-home-fake-p", "ef-1.jsonl"), rows);
  return { cfgPath, dir };
}
const efforts = (db: any) => (db.raw.prepare("SELECT message_id, effort FROM usage ORDER BY message_id").all() as any[]).map((r) => [r.message_id, r.effort]);

test("C6 Claude com effort que muda no meio: o banco guarda o de cada chamada", async () => {
  const { cfgPath, dir } = bancoClaude([asst("m1", "low"), asst("m2", "max"), asst("m3")]);
  const db = openDb(join(dir, "obs.db"));
  await ingestAll(db, loadConfig(cfgPath));
  expect(efforts(db)).toEqual([["m1", "low"], ["m2", "max"], ["m3", null]]);
  db.close();
});

test("C8 banco antigo (sem a coluna) relido: preenche o effort, sem duplicar nada", async () => {
  const { cfgPath, dir } = bancoClaude([asst("m1", "low"), asst("m2", "xhigh"), asst("m3")]);
  const path = join(dir, "obs.db");
  const first = openDb(path);
  await ingestAll(first, loadConfig(cfgPath));
  const before = tableCounts(first);
  // volta ao banco da versão 4: sem a coluna effort, com o cursor já no fim do arquivo
  first.raw.exec("ALTER TABLE usage DROP COLUMN effort");
  first.raw.exec("PRAGMA user_version = 4");
  first.close();
  const old = openDb(path);
  expect((old.raw.prepare("PRAGMA table_info(usage)").all() as any[]).map((c) => c.name)).toContain("effort");
  await ingestAll(old, loadConfig(cfgPath));
  expect(efforts(old)).toEqual([["m1", "low"], ["m2", "xhigh"], ["m3", null]]);
  expect(tableCounts(old)).toEqual(before);
  await ingestAll(old, loadConfig(cfgPath)); // reler de novo não muda nada
  expect(tableCounts(old)).toEqual(before);
  old.close();
});

test("C9 chamada repetida em duas linhas: um registro só, com o primeiro effort lido", async () => {
  const { cfgPath, dir } = bancoClaude([asst("m1", "low"), asst("m1", "high", "2026-12-14T12:00:05.000Z")]);
  const db = openDb(join(dir, "obs.db"));
  await ingestAll(db, loadConfig(cfgPath));
  expect(efforts(db)).toEqual([["m1", "low"]]);
  db.close();
});
