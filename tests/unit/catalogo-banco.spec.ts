// Tarefa 352: cada tabela e coluna do banco do painel tem um texto no catálogo, em banco novo e em banco antigo migrado.
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, test } from "vitest";
import { CATALOGO, type Campo } from "../../src/server/catalogo";
import { openDb, type Db } from "../../src/server/db";
import { campoBom, textoBom } from "./catalogo-comum";
import { tmp } from "./helpers";

// esquema congelado da versão 2, escrito aqui: sem as 7 colunas novas de run, sem request_id, purpose e effort em usage, sem item_evento
const ANTIGO = `
CREATE TABLE run (id INTEGER PRIMARY KEY, external_id TEXT NOT NULL UNIQUE, source TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'main',
  name TEXT, title TEXT, role TEXT, project TEXT NOT NULL DEFAULT '', cwd TEXT, branch TEXT, task_id TEXT, parent_ext TEXT, tool_use_id TEXT,
  billing TEXT NOT NULL DEFAULT 'unknown', observed_billing TEXT, started_at TEXT, ended_at TEXT, start_path TEXT, start_line INTEGER,
  start_read_at TEXT, end_path TEXT, end_line INTEGER, end_read_at TEXT, outcome TEXT, inferred INTEGER NOT NULL DEFAULT 1,
  src_path TEXT, src_line INTEGER, read_at TEXT, mtime REAL, origin_removed INTEGER NOT NULL DEFAULT 0);
CREATE TABLE event (id INTEGER PRIMARY KEY, run_id INTEGER NOT NULL, ts TEXT, type TEXT NOT NULL, name TEXT, body TEXT,
  truncated INTEGER NOT NULL DEFAULT 0, ref TEXT, error INTEGER NOT NULL DEFAULT 0, mark TEXT,
  src_path TEXT NOT NULL, src_line INTEGER NOT NULL, read_at TEXT NOT NULL, key TEXT NOT NULL UNIQUE);
CREATE TABLE usage (id INTEGER PRIMARY KEY, source TEXT NOT NULL, message_id TEXT NOT NULL, run_id INTEGER NOT NULL, ts TEXT,
  provider TEXT NOT NULL, model TEXT, input INTEGER, output INTEGER, cache_write_short INTEGER, cache_write_long INTEGER,
  cache_read INTEGER, reasoning INTEGER, speed TEXT, geo TEXT,
  src_path TEXT NOT NULL, src_line INTEGER NOT NULL, read_at TEXT NOT NULL, origins TEXT NOT NULL, UNIQUE (source, message_id));
CREATE TABLE decision (id INTEGER PRIMARY KEY, run_id INTEGER NOT NULL, task_id TEXT, who TEXT NOT NULL, what TEXT NOT NULL, why TEXT,
  evidence_ref TEXT NOT NULL, ts TEXT, src_path TEXT NOT NULL, src_line INTEGER NOT NULL, read_at TEXT NOT NULL, key TEXT NOT NULL UNIQUE);
CREATE TABLE judgment (run_id INTEGER PRIMARY KEY, verdict TEXT, passes INTEGER, judge_type TEXT, judge_temperature REAL);
CREATE TABLE edge (from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, kind TEXT NOT NULL, evidence TEXT NOT NULL,
  inferred INTEGER NOT NULL, origin TEXT NOT NULL, origin_removed INTEGER NOT NULL DEFAULT 0, UNIQUE (from_id, to_id, kind));
CREATE TABLE cost_state (run_id INTEGER NOT NULL, model TEXT NOT NULL, input INTEGER, output INTEGER, cache_write INTEGER,
  cache_read INTEGER, cost_usd REAL, src_path TEXT NOT NULL, src_line INTEGER NOT NULL, UNIQUE (run_id, model));
CREATE TABLE cursor (path TEXT PRIMARY KEY, inode INTEGER, size INTEGER, mtime REAL, offset INTEGER NOT NULL, line INTEGER NOT NULL,
  state TEXT NOT NULL, updated_at TEXT NOT NULL, removed INTEGER NOT NULL DEFAULT 0, tail TEXT NOT NULL DEFAULT '', side TEXT NOT NULL DEFAULT '');
CREATE TABLE ingest_issue (path TEXT NOT NULL, line INTEGER NOT NULL, reason TEXT NOT NULL, ignored INTEGER NOT NULL, UNIQUE (path, line));
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
PRAGMA user_version = 2;
`;

/** Colunas que o painel calcula: texto simples não basta. */
const DERIVADAS: Record<string, string> = {
  run: "role kind project billing outcome inferred name papel especialista catalogo fontes origin_removed src_path src_line read_at start_path start_line start_read_at end_path end_line end_read_at",
  event: "key mark truncated",
  usage: "effort origins",
  decision: "key",
  judgment: "run_id verdict passes judge_type judge_temperature",
  edge: "from_id to_id kind evidence inferred origin origin_removed",
  cursor: "path inode size mtime offset line state updated_at removed tail side",
  ingest_issue: "path line reason ignored",
  item_evento: "ordem",
};

const banco = CATALOGO.banco as Record<string, { porque: string; colunas: Record<string, Campo> }>;
const doCatalogo = () => Object.fromEntries(Object.entries(banco).map(([t, v]) => [t, Object.keys(v.colunas).sort()]));
function doBanco(db: Db): Record<string, string[]> {
  const tabelas = db.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[];
  return Object.fromEntries(tabelas.map(({ name }) => [name, (db.raw.prepare(`PRAGMA table_info(${name})`).all() as { name: string }[]).map((c) => c.name).sort()]));
}

describe("catálogo do banco", () => {
  test("CB-1 banco novo: as tabelas e colunas do catálogo são as do banco, nos dois sentidos", () => {
    const db = openDb(join(tmp(), "novo.db"));
    expect(doCatalogo()).toEqual(doBanco(db));
    db.close();
  });

  test("CB-2 banco antigo migrado: o mesmo, coluna por coluna", () => {
    const caminho = join(tmp(), "antigo.db");
    const velho = new DatabaseSync(caminho);
    velho.exec(ANTIGO);
    velho.close();
    const db = openDb(caminho);
    expect(doCatalogo()).toEqual(doBanco(db));
    db.close();
  });

  test("CB-3 toda tabela e toda coluna tem texto; a derivada diz de onde vem e para onde vai", () => {
    for (const [tabela, { porque, colunas }] of Object.entries(banco)) {
      textoBom(porque, tabela);
      const derivadas = (DERIVADAS[tabela] ?? "").split(" ");
      for (const [coluna, campo] of Object.entries(colunas)) campoBom(campo, coluna, `${tabela}.${coluna}`, derivadas.includes(coluna));
    }
    for (const [tabela, colunas] of Object.entries(DERIVADAS))
      for (const coluna of colunas.split(" ")) expect(banco[tabela]?.colunas[coluna], `${tabela}.${coluna}`).toBeDefined();
  });
});
