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
-- índice parcial: só as linhas de registro, em ordem de id; citadasNoRegistro lê por ele, sem varrer event
CREATE INDEX IF NOT EXISTS event_registro ON event(id) WHERE type = 'registro';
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
CREATE TABLE IF NOT EXISTS item_evento (
  -- Cada acontecimento de uma tarefa do Orca: criada, comentada, mudou de situação, editada, ligada. Cópia só para leitura; o original fica no Orca.
  item TEXT NOT NULL, -- uid da tarefa no Orca; é o que a identifica, porque o número é só o que se vê
  numero INTEGER NOT NULL, -- número da tarefa, o mesmo que o dono vê (249)
  evento TEXT NOT NULL, -- identificador do acontecimento no Orca (e3263), único entre todas as tarefas
  ordem INTEGER NOT NULL, -- a parte numérica do identificador, que cresce com o tempo: ordena sem comparar texto
  em TEXT NOT NULL, -- quando aconteceu, em UTC, no formato ISO 8601
  tipo TEXT NOT NULL, -- made, commented, status, edited, linked ou wait_ended, como o Orca escreve
  quem TEXT NOT NULL, -- quem fez: owner (o dono), orca (o sistema) ou o id do bot
  dados TEXT NOT NULL, -- o conteúdo em JSON, já sem segredos; pode ter dado pessoal, por isso nunca sai do computador
  PRIMARY KEY (item, evento)
);
CREATE TABLE IF NOT EXISTS mudanca_situacao (
  -- Cada mudança de situação de uma tarefa do Orca, para auditoria. Cópia derivada de item_evento, sem nenhum texto do evento.
  item TEXT NOT NULL, -- uid da tarefa no Orca; é o que a identifica, junto com o evento
  numero INTEGER NOT NULL, -- número da tarefa, o mesmo que o dono vê (249)
  evento TEXT NOT NULL, -- identificador do acontecimento no Orca (e3263) de onde a linha veio
  anterior TEXT, -- situação antes da mudança; nula na criação da tarefa
  nova TEXT NOT NULL, -- situação depois da mudança, como o Orca escreve
  em TEXT NOT NULL, -- quando mudou, em UTC, no formato ISO 8601
  origem TEXT NOT NULL, -- quem mudou: owner (o dono), orca (o sistema) ou o id do bot
  PRIMARY KEY (item, evento)
);
`;

// as linhas de item_evento (alias `e`) que mudam a situação: a criação e a troca; `from` igual a `to` não muda nada
const mudancas = (e: string): string => `INSERT OR IGNORE INTO mudanca_situacao (item, numero, evento, anterior, nova, em, origem)
SELECT ${e}.item, ${e}.numero, ${e}.evento,
  CASE ${e}.tipo WHEN 'status' THEN json_extract(${e}.dados, '$.from') END,
  json_extract(${e}.dados, CASE ${e}.tipo WHEN 'made' THEN '$.status' ELSE '$.to' END),
  ${e}.em, ${e}.quem`;
const MUDA = (e: string): string => `((${e}.tipo = 'made' AND json_extract(${e}.dados, '$.status') IS NOT NULL)
  OR (${e}.tipo = 'status' AND json_extract(${e}.dados, '$.to') IS NOT NULL AND json_extract(${e}.dados, '$.from') IS NOT json_extract(${e}.dados, '$.to')))`;
// cada evento novo entra junto, na mesma transação de quem o grava
const GATILHO = `CREATE TRIGGER IF NOT EXISTS item_evento_mudanca AFTER INSERT ON item_evento WHEN ${MUDA("NEW")}
BEGIN
${mudancas("NEW")} WHERE ${MUDA("NEW")};
END`;
// banco anterior à versão 9: preenche com o histórico que já tem; repetir não duplica
const PREENCHE = `${mudancas("item_evento")} FROM item_evento WHERE ${MUDA("item_evento")}`;

// banco anterior à versão 7 (v1: julgamento e início; v6: hora do fim que faltava, ended_at): o cursor da Fábrica deixa de valer e o registro é relido
const FABRICA_RELIDA = "UPDATE cursor SET size = -1, tail = '' WHERE path LIKE '%factory%runs.jsonl'";
// banco da versão 3: papel e especialista (src/server/papel.ts); só as colunas que faltam, sem tocar nas linhas
const PAPEL_COLUMNS = ["papel TEXT", "especialista TEXT", "catalogo TEXT", "fontes TEXT", "declarado TEXT", "agente_aberto TEXT", "aberto_por TEXT"];
// a versão 8 é a tabela item_evento (conversa das tarefas do Orca) e a 9, a mudanca_situacao; nada do que já existe muda
const VERSION = 9;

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
    raw.exec(GATILHO);
    if (user_version < 9) raw.exec(PREENCHE);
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

/**
 * Roda `conta` sobre uma só leitura do banco: o que a ingestão gravar no meio não entra em parte das somas.
 * SAVEPOINT, e não BEGIN, porque quem chama pode já estar numa transação.
 */
export function numaLeitura<T>(db: Db, conta: () => T): T {
  db.raw.exec("SAVEPOINT leitura");
  try {
    return conta();
  } finally {
    db.raw.exec("RELEASE leitura");
  }
}
