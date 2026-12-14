// Chamadas de modelo do registro model-calls (compactação, recap, side_question). Fixtures 100% sintéticas.
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import { runSpans } from "../../src/server/spans";
import { asstRow, config, count, ingest, runOf, tmp, userRow, writeLines } from "./helpers";

const SESSION = "5533aaaa-0000-4000-8000-000000000001";
const PROJECT = "-home-fake-p";
const SONNET = "claude-sonnet-5-5";
const OPUS = "claude-opus-5-5";
const T = (s: number) => `2026-12-12T12:00:${String(s).padStart(2, "0")}.000Z`;

function setup() {
  const dir = tmp();
  const cfgPath = config(dir);
  const transcript = join(dir, "claude", PROJECT, `${SESSION}.jsonl`);
  const calls = join(dir, "claude", PROJECT, SESSION, "subagents", "model-calls", "calls.jsonl.record");
  // a sessão pai existe: duas linhas de transcript, sem uso
  // modelo "<synthetic>": o adaptador não conta uso nele, então a sessão pai não vira chamada sozinha
  writeLines(transcript, [userRow(SESSION, T(1), "pedido sintético"), { ...asstRow(SESSION, T(2), "msg_main", SONNET, 0, 0), message: { id: "msg_main", type: "message", role: "assistant", model: "<synthetic>", content: [{ type: "text", text: "ok" }] } }]);
  return { dir, cfgPath, transcript, calls };
}

/** Uma chamada do registro: [enviada, meta do usuário, respondida]. Sem `tokens`, a resposta não traz usage (recap, side_question). */
function call(n: number, source: string, model: string, tokens: [number, number] | null, requestId = `req_${n}`): any[] {
  const base = { isSidechain: true, agentId: "model-calls", userType: "external", entrypoint: "orca", cwd: "/home/fake/p", sessionId: SESSION, version: "2.1.346", gitBranch: "HEAD" };
  const sent = `s${n}`;
  const user = `u${n}`;
  const usage = tokens
    ? { usage: { input_tokens: tokens[0], output_tokens: tokens[1], cache_creation_input_tokens: 0, cache_read_input_tokens: 100, cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 0 }, speed: "standard", inference_geo: "global" } }
    : {};
  return [
    { ...base, parentUuid: null, type: "attachment", uuid: sent, timestamp: T(n * 2), attachment: { type: "model_call", source, sent: { model, max_tokens: 128000 } } },
    { ...base, parentUuid: sent, type: "user", uuid: user, timestamp: T(n * 2), isMeta: true, message: { role: "user", content: "CRITICAL sintético" } },
    { ...base, parentUuid: user, type: "attachment", uuid: `c${n}`, timestamp: T(n * 2 + 1), attachment: { type: "model_call", source, came: { requestId, isAborted: false, isAnswered: true, stop_reason: "end_turn", ...usage } } },
  ];
}

const lines = (rows: any[]) => rows.map((r) => JSON.stringify(r)).join("\n") + "\n";
const one = (db: any, sql: string, ...args: unknown[]) => db.raw.prepare(sql).get(...args) as any;
const callRows = (db: any) => db.raw.prepare("SELECT message_id, purpose, model, input, output, src_path, src_line FROM usage WHERE purpose IS NOT NULL ORDER BY src_line").all() as any[];

describe("custo da compactação: registro model-calls", () => {
  test("T-ausente: sem o arquivo, a ingestão segue e não cria chamada", async () => {
    const { cfgPath } = setup();
    const { db, cfg } = await ingest(cfgPath);
    expect(callRows(db)).toHaveLength(0);
    expect(count(db, "usage")).toBe(0);
    await expect(ingestAll(db, cfg)).resolves.toBeTruthy();
    db.close();
  });

  test("T-vazio: arquivo vazio não cria chamada nem problema", async () => {
    const { cfgPath, calls } = setup();
    mkdirSync(dirname(calls), { recursive: true });
    writeFileSync(calls, "");
    const { db } = await ingest(cfgPath);
    expect(callRows(db)).toHaveLength(0);
    expect(count(db, "ingest_issue")).toBe(0);
    db.close();
  });

  test("T-linha-invalida: linha inválida vira ingest_issue e a ingestão segue com as outras", async () => {
    const { cfgPath, calls } = setup();
    mkdirSync(dirname(calls), { recursive: true });
    writeFileSync(calls, lines(call(1, "compact", SONNET, [10, 2])) + "{isto não é json\n" + lines(call(2, "compact", SONNET, [20, 4])));
    const { db } = await ingest(cfgPath);
    expect(callRows(db).map((r) => r.message_id)).toEqual(["req_1", "req_2"]);
    const issue = one(db, "SELECT reason, ignored FROM ingest_issue WHERE path LIKE '%calls.jsonl.record' AND ignored = 1");
    expect(issue).toBeTruthy();
    db.close();
  });

  test("T-repetida-ingestoes: a mesma chamada em duas ingestões conta uma vez", async () => {
    const { cfgPath, calls } = setup();
    mkdirSync(dirname(calls), { recursive: true });
    writeFileSync(calls, lines(call(1, "compact", SONNET, [10, 2])));
    const { db, cfg } = await ingest(cfgPath);
    db.raw.exec("DELETE FROM cursor");
    await ingestAll(db, cfg);
    expect(callRows(db)).toHaveLength(1);
    expect(one(db, "SELECT input FROM usage WHERE message_id = 'req_1'").input).toBe(10);
    db.close();
  });

  test("T-repetida-no-arquivo: o mesmo requestId em duas linhas conta uma vez", async () => {
    const { cfgPath, calls } = setup();
    mkdirSync(dirname(calls), { recursive: true });
    writeFileSync(calls, lines(call(1, "compact", SONNET, [10, 2])) + lines(call(1, "compact", SONNET, [10, 2])));
    const { db } = await ingest(cfgPath);
    expect(callRows(db)).toHaveLength(1);
    db.close();
  });

  test("T-transcript-antes: chamada já no transcript (com o mesmo requestId) não conta de novo", async () => {
    const { cfgPath, transcript, calls } = setup();
    writeLines(transcript, [userRow(SESSION, T(1), "pedido"), { ...asstRow(SESSION, T(3), "msg_c", SONNET, 40, 9), requestId: "req_1" }]);
    mkdirSync(dirname(calls), { recursive: true });
    writeFileSync(calls, lines(call(1, "compact", SONNET, [40, 9])));
    const { db } = await ingest(cfgPath);
    expect(count(db, "usage")).toBe(1);
    expect(one(db, "SELECT request_id, input FROM usage").request_id).toBe("req_1");
    expect(one(db, "SELECT SUM(input) AS s FROM usage").s).toBe(40);
    db.close();
  });

  test("T-transcript-depois: registro lido antes e transcript depois, a chamada conta uma vez", async () => {
    const { cfgPath, transcript, calls } = setup();
    mkdirSync(dirname(calls), { recursive: true });
    writeFileSync(calls, lines(call(1, "compact", SONNET, [40, 9])));
    const { db, cfg } = await ingest(cfgPath);
    expect(callRows(db)).toHaveLength(1);
    writeLines(transcript, [userRow(SESSION, T(1), "pedido"), { ...asstRow(SESSION, T(3), "msg_c", SONNET, 40, 9), requestId: "req_1" }]);
    await ingestAll(db, cfg);
    expect(count(db, "usage")).toBe(1);
    expect(one(db, "SELECT purpose FROM usage").purpose).toBeNull();
    db.close();
  });

  test("T-viva: sessão com o arquivo crescendo soma só o novo, e a origem aponta a linha do registro", async () => {
    const { cfgPath, calls } = setup();
    mkdirSync(dirname(calls), { recursive: true });
    writeFileSync(calls, lines(call(1, "compact", SONNET, [10, 2])));
    const { db, cfg } = await ingest(cfgPath);
    appendFileSync(calls, lines(call(2, "compact", SONNET, [20, 4])));
    await ingestAll(db, cfg);
    const rows = callRows(db);
    expect(rows.map((r) => r.message_id)).toEqual(["req_1", "req_2"]);
    expect(rows[0].src_line).toBe(3);
    expect(rows[1].src_line).toBe(6);
    expect(rows[1].src_path).toContain("calls.jsonl.record");
    db.close();
  });

  test("T-tipos: compactação, recap e side_question aparecem nos Passos com o rótulo; recap sem usage fica sem tokens", async () => {
    const { cfgPath, calls } = setup();
    mkdirSync(dirname(calls), { recursive: true });
    writeFileSync(calls, lines([...call(1, "compact", SONNET, [10, 2]), ...call(2, "recap", SONNET, null), ...call(3, "side_question", OPUS, null)]));
    const { db } = await ingest(cfgPath);
    const names = runSpans(db, runOf(db, SESSION).id).filter((s) => s.kind === "modelo").map((s) => s.name);
    expect(names).toEqual([`${SONNET} · compactação`, `${SONNET} · recap`, `${OPUS} · side_question`]);
    expect(one(db, "SELECT input FROM usage WHERE message_id = 'req_2'").input).toBeNull();
    db.close();
  });

  test("T-tipo-desconhecido: nome cru e marca 'tipo não reconhecido' nos Passos", async () => {
    const { cfgPath, calls } = setup();
    mkdirSync(dirname(calls), { recursive: true });
    writeFileSync(calls, lines(call(1, "tipo-novo-x", SONNET, [1, 1])));
    const { db } = await ingest(cfgPath);
    expect(one(db, "SELECT purpose FROM usage WHERE message_id = 'req_1'").purpose).toBe("tipo-novo-x");
    const names = runSpans(db, runOf(db, SESSION).id).filter((s) => s.kind === "modelo").map((s) => s.name);
    expect(names).toEqual([`${SONNET} · tipo-novo-x · tipo não reconhecido`]);
    db.close();
  });

  test("T-migracao: banco da versão 2 ganha request_id e purpose sem perder linhas", async () => {
    const { dir } = setup();
    const dbPath = join(dir, "antigo.db");
    const db = openDb(dbPath);
    db.raw.exec("ALTER TABLE usage DROP COLUMN request_id; ALTER TABLE usage DROP COLUMN purpose; PRAGMA user_version = 2;");
    db.raw.exec("INSERT INTO run (external_id, source) VALUES ('r', 'claude-code')");
    db.raw.exec("INSERT INTO usage (source, message_id, run_id, provider, src_path, src_line, read_at, origins, input) VALUES ('claude-code', 'msg_old', 1, 'anthropic', 'p', 1, 'x', '{}', 7)");
    db.close();
    const again = openDb(dbPath);
    const cols = (again.raw.prepare("PRAGMA table_info(usage)").all() as any[]).map((c) => c.name);
    expect(cols).toEqual(expect.arrayContaining(["request_id", "purpose"]));
    expect(one(again, "SELECT input FROM usage WHERE message_id = 'msg_old'").input).toBe(7);
    again.close();
  });
});
