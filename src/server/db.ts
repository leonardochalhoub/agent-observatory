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
  src_path TEXT NOT NULL, src_line INTEGER NOT NULL, read_at TEXT NOT NULL, key TEXT NOT NULL UNIQUE);
CREATE INDEX IF NOT EXISTS event_run ON event(run_id);
CREATE INDEX IF NOT EXISTS event_ref ON event(ref);
CREATE TABLE IF NOT EXISTS usage (
  id INTEGER PRIMARY KEY, source TEXT NOT NULL, message_id TEXT NOT NULL, run_id INTEGER NOT NULL, ts TEXT,
  provider TEXT NOT NULL, model TEXT, input INTEGER, output INTEGER, cache_write_short INTEGER,
  cache_write_long INTEGER, cache_read INTEGER, reasoning INTEGER, speed TEXT, geo TEXT, effort TEXT,
  request_id TEXT, purpose TEXT, -- purpose: attachment.source cru do registro model-calls; NULL no transcript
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

// banco anterior à versão 7 (v1: julgamento e início; v6: hora do fim que faltava, ended_at): o cursor da Fábrica deixa de valer e o registro é relido
const FABRICA_RELIDA = "UPDATE cursor SET size = -1, tail = '' WHERE path LIKE '%factory%runs.jsonl'";
// banco da versão 3: papel e especialista (src/server/papel.ts); só as colunas que faltam, sem tocar nas linhas
const PAPEL_COLUMNS = ["papel TEXT", "especialista TEXT", "catalogo TEXT", "fontes TEXT", "declarado TEXT", "agente_aberto TEXT", "aberto_por TEXT"];
const VERSION = 7;

// banco da versão 2: só acrescenta as colunas que faltam em usage (o registro model-calls)
const FROM_V2 = [
  ["request_id", "TEXT"],
  ["purpose", "TEXT"],
] as const;
// banco da versão 4: o effort por chamada; as fontes são relidas (cursor invalidado) para preenchê-lo onde está nulo
const FROM_V4_COLUMNS = [["effort", "TEXT"]] as const;
const FROM_V4_CURSOR = "UPDATE cursor SET size = -1, tail = ''";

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
    const { user_version } = raw.prepare("PRAGMA user_version").get() as { user_version: number };
    raw.exec(SCHEMA);
    if (user_version < 7) raw.exec(FABRICA_RELIDA);
    // colunas por existência: um banco chega aqui com a versão 2 ou 3, conforme a branch que o gravou
    if (user_version < VERSION) {
      const cols = (table: string) => new Set((raw.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name));
      const usage = cols("usage");
      for (const [column, type] of FROM_V2) if (!usage.has(column)) raw.exec(`ALTER TABLE usage ADD COLUMN ${column} ${type}`);
      for (const [column, type] of FROM_V4_COLUMNS) if (!usage.has(column)) raw.exec(`ALTER TABLE usage ADD COLUMN ${column} ${type}`);
      if (user_version < 6) raw.exec(FROM_V4_CURSOR);
      const run = cols("run");
      for (const def of PAPEL_COLUMNS) if (!run.has(def.split(" ")[0]!)) raw.exec(`ALTER TABLE run ADD COLUMN ${def}`);
    }
    raw.exec(`PRAGMA user_version = ${VERSION}`);
  }
  return { raw, close: () => raw.close() };
}
