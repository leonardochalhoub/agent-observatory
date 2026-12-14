import { chmodSync, closeSync, mkdirSync, openSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS run (
  id INTEGER PRIMARY KEY, external_id TEXT NOT NULL UNIQUE, source TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'main', name TEXT, title TEXT, role TEXT, project TEXT NOT NULL DEFAULT '',
  cwd TEXT, branch TEXT, task_id TEXT, parent_ext TEXT, tool_use_id TEXT,
  billing TEXT NOT NULL DEFAULT 'unknown', observed_billing TEXT,
  started_at TEXT, ended_at TEXT, start_path TEXT, start_line INTEGER, start_read_at TEXT, end_path TEXT, end_line INTEGER, end_read_at TEXT,
  outcome TEXT, inferred INTEGER NOT NULL DEFAULT 1,
  src_path TEXT, src_line INTEGER, read_at TEXT, mtime REAL, origin_removed INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS event (
  id INTEGER PRIMARY KEY, run_id INTEGER NOT NULL, ts TEXT, type TEXT NOT NULL, name TEXT, body TEXT,
  truncated INTEGER NOT NULL DEFAULT 0, ref TEXT, error INTEGER NOT NULL DEFAULT 0,
  mark TEXT, -- prova de criação lida do corpo inteiro, antes do corte
  call_id TEXT, -- chamada de modelo que produziu o bloco
  src_path TEXT NOT NULL, src_line INTEGER NOT NULL, read_at TEXT NOT NULL, key TEXT NOT NULL UNIQUE);
CREATE INDEX IF NOT EXISTS event_run ON event(run_id);
CREATE INDEX IF NOT EXISTS event_ref ON event(ref);
CREATE TABLE IF NOT EXISTS usage (
  id INTEGER PRIMARY KEY, source TEXT NOT NULL, message_id TEXT NOT NULL, run_id INTEGER NOT NULL, ts TEXT,
  provider TEXT NOT NULL, model TEXT, input INTEGER, output INTEGER, cache_write_short INTEGER,
  cache_write_long INTEGER, cache_read INTEGER, reasoning INTEGER, speed TEXT, geo TEXT, effort TEXT,
  src_path TEXT NOT NULL, src_line INTEGER NOT NULL, read_at TEXT NOT NULL,
  origins TEXT NOT NULL, -- por campo: [arquivo, linha, lido em]; linha negativa = já não está lá
  UNIQUE (source, message_id));
CREATE INDEX IF NOT EXISTS usage_run ON usage(run_id);
CREATE INDEX IF NOT EXISTS usage_ts ON usage(ts);
CREATE TABLE IF NOT EXISTS decision (
  id INTEGER PRIMARY KEY, run_id INTEGER NOT NULL, task_id TEXT, who TEXT NOT NULL, what TEXT NOT NULL, why TEXT,
  evidence_ref TEXT NOT NULL, ts TEXT, src_path TEXT NOT NULL, src_line INTEGER NOT NULL, read_at TEXT NOT NULL,
  key TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS judgment (
  run_id INTEGER PRIMARY KEY, verdict TEXT, passes INTEGER, judge_type TEXT, judge_temperature REAL);
CREATE TABLE IF NOT EXISTS edge (
  from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, kind TEXT NOT NULL, evidence TEXT NOT NULL,
  inferred INTEGER NOT NULL, origin TEXT NOT NULL, origin_removed INTEGER NOT NULL DEFAULT 0, UNIQUE (from_id, to_id, kind));
CREATE TABLE IF NOT EXISTS cost_state (
  run_id INTEGER NOT NULL, model TEXT NOT NULL, input INTEGER, output INTEGER, cache_write INTEGER, cache_read INTEGER,
  cost_usd REAL, src_path TEXT NOT NULL, src_line INTEGER NOT NULL, UNIQUE (run_id, model));
CREATE TABLE IF NOT EXISTS cursor (
  path TEXT PRIMARY KEY, inode INTEGER, size INTEGER, mtime REAL, offset INTEGER NOT NULL, line INTEGER NOT NULL,
  state TEXT NOT NULL, updated_at TEXT NOT NULL, removed INTEGER NOT NULL DEFAULT 0,
  tail TEXT NOT NULL DEFAULT '', side TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS ingest_issue (
  path TEXT NOT NULL, line INTEGER NOT NULL, reason TEXT NOT NULL, ignored INTEGER NOT NULL, UNIQUE (path, line));
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

// banco da versão 1: o cursor da Fábrica deixa de valer e o arquivo é relido como reescrito (julgamento e início)
const FROM_V1 = "UPDATE cursor SET size = -1, tail = '' WHERE path LIKE '%factory%runs.jsonl'";

// banco anterior à 3: os transcripts são relidos (-2, para não cair no tratamento da v1, que é o -1)
const BEFORE_V3 = "UPDATE cursor SET size = -2, tail = '' WHERE path LIKE '%.jsonl' AND path NOT LIKE '%/factory/runs.jsonl'";

function migrate(raw: DatabaseSync) {
  // versão lida dentro da transação: duas aberturas ao mesmo tempo não criam a coluna duas vezes
  raw.exec("BEGIN IMMEDIATE");
  try {
    const { user_version } = raw.prepare("PRAGMA user_version").get() as { user_version: number };
    raw.exec(SCHEMA);
    if (user_version === 1) raw.exec(FROM_V1);
    // inclui a versão 0 (banco sem versão): vale a coluna que falta; em banco novo não há cursor
    if (user_version < 3) {
      for (const [table, column] of [["usage", "effort"], ["event", "call_id"]] as const)
        if (!raw.prepare("SELECT 1 FROM pragma_table_info(?) WHERE name = ?").get(table, column)) raw.exec(`ALTER TABLE ${table} ADD COLUMN ${column} TEXT`);
      raw.exec(BEFORE_V3);
    }
    if (user_version < 3) raw.exec("PRAGMA user_version = 3");
    raw.exec("COMMIT");
  } catch (e) {
    raw.exec("ROLLBACK");
    throw e;
  }
}

export interface Db {
  raw: DatabaseSync;
  close(): void;
}

/** `readOnly` não cria nem altera nada (reconciliação). */
export function openDb(path: string, { readOnly = false } = {}): Db {
  if (!readOnly) {
    // o banco guarda conteúdo redigido, ainda sensível: 0600 (o WAL herda o modo)
    mkdirSync(dirname(path), { recursive: true });
    closeSync(openSync(path, "a", 0o600));
    chmodSync(path, 0o600);
  }
  const raw = new DatabaseSync(path, { readOnly });
  raw.exec("PRAGMA busy_timeout = 5000");
  if (!readOnly) {
    raw.exec("PRAGMA journal_mode = WAL");
    migrate(raw);
  }
  return { raw, close: () => raw.close() };
}
