// Tarefa 352: cada tabela e coluna do banco do painel tem um texto no catálogo, em banco novo e em banco antigo migrado.
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, test } from "vitest";
import { ATRIBUTOS, CATALOGO, ORIGENS, TAGS, UNIDADES, type Campo } from "../../src/server/catalogo";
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

type Atributo = { unidade: string; origem: string[]; tags: string[] };
type Sabotavel = {
  banco: Record<string, { porque: string; colunas: Record<string, Campo> }>;
  atributos: Record<string, Record<string, Atributo>>;
};

/** Palavras do comentário que não são o nome da tabela nem o da coluna. */
const palavras = (texto: string, nomes: string[]) =>
  (texto.match(/[\p{L}\p{N}_]+/gu) ?? []).filter((p) => !nomes.includes(p.toLowerCase())).length;

/** Cada falha do catálogo contra o esquema, como "CB-Fn tabela.coluna: motivo". Lista vazia: nada a apontar. */
function confere({ banco, atributos }: Sabotavel, esquema: Record<string, string[]>): string[] {
  const falhas: string[] = [];
  const comentario = (texto: string | undefined, onde: string, nomes: string[]) => {
    if (texto === undefined) falhas.push(`CB-F1 ${onde}: sem entrada de porque`);
    else if (!texto.trim()) falhas.push(`CB-F4 ${onde}: comentário vazio`);
    else if (palavras(texto, nomes) < 3) falhas.push(`CB-F5 ${onde}: comentário só repete o nome`);
  };
  const daLista = (valores: string[] | undefined, lista: readonly string[]) => !!valores?.length && valores.every((v) => lista.includes(v));

  for (const [tabela, colunas] of Object.entries(esquema)) {
    comentario(banco[tabela]?.porque, tabela, [tabela]);
    for (const coluna of colunas) {
      const onde = `${tabela}.${coluna}`;
      const campo = banco[tabela]?.colunas[coluna];
      comentario(typeof campo === "object" ? campo.porque : campo, onde, [tabela, coluna]);
      const a = atributos[tabela]?.[coluna];
      if (!a) {
        falhas.push(`CB-F2 ${onde}: sem ATRIBUTOS`);
        continue;
      }
      if (!daLista(a.tags, TAGS)) falhas.push(`CB-F6 ${onde}: tag fora da lista ou nenhuma tag`);
      if (!(UNIDADES as readonly string[]).includes(a.unidade)) falhas.push(`CB-F7 ${onde}: unidade fora da lista`);
      if (!daLista(a.origem, ORIGENS)) falhas.push(`CB-F8 ${onde}: origem fora da lista ou nenhuma origem`);
    }
  }

  const sobras = (entradas: Record<string, object>, de: string) => {
    for (const [tabela, colunas] of Object.entries(entradas)) {
      if (!esquema[tabela]) falhas.push(`CB-F3 ${tabela}: ${de} sem tabela no banco`);
      else for (const coluna of Object.keys(colunas)) if (!esquema[tabela].includes(coluna)) falhas.push(`CB-F3 ${tabela}.${coluna}: ${de} sem coluna no banco`);
    }
  };
  sobras(Object.fromEntries(Object.entries(banco).map(([t, v]) => [t, v.colunas])), "porque");
  sobras(atributos, "ATRIBUTOS");
  return falhas;
}

/** Cópia do catálogo de verdade, estragada por `sabota`, conferida contra um banco novo. */
function sabotado(sabota: (c: Sabotavel) => void): string[] {
  const db = openDb(join(tmp(), "confere.db"));
  const esquema = doBanco(db);
  db.close();
  const copia = structuredClone({ banco, atributos: ATRIBUTOS }) as unknown as Sabotavel;
  sabota(copia);
  return confere(copia, esquema);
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

  test("CB-4 o catálogo de verdade não tem falha: comentário, unidade, origem e tags em toda coluna", () => {
    expect(sabotado(() => {})).toEqual([]);
  });

  test("CB-F1 aponta tabela ou coluna sem entrada de porque", () => {
    expect(sabotado((c) => delete c.banco.run!.colunas.title)).toEqual(["CB-F1 run.title: sem entrada de porque"]);
    expect(sabotado((c) => delete c.banco.meta)).toEqual([
      "CB-F1 meta: sem entrada de porque",
      "CB-F1 meta.key: sem entrada de porque",
      "CB-F1 meta.value: sem entrada de porque",
    ]);
  });

  test("CB-F2 aponta coluna sem ATRIBUTOS, mesmo com o nome repetido em outra tabela", () => {
    expect(sabotado((c) => delete c.atributos.usage!.run_id)).toEqual(["CB-F2 usage.run_id: sem ATRIBUTOS"]);
  });

  test("CB-F3 aponta entrada sem tabela ou coluna no banco", () => {
    expect(sabotado((c) => (c.banco.run!.colunas.inventada = "Coluna que o banco não tem."))).toEqual(["CB-F3 run.inventada: porque sem coluna no banco"]);
    expect(sabotado((c) => (c.atributos.inventada = {}))).toEqual(["CB-F3 inventada: ATRIBUTOS sem tabela no banco"]);
    expect(sabotado((c) => (c.atributos.run!.inventada = c.atributos.run!.id!))).toEqual(["CB-F3 run.inventada: ATRIBUTOS sem coluna no banco"]);
  });

  test("CB-F4 aponta comentário vazio", () => {
    expect(sabotado((c) => (c.banco.run!.colunas.title = "  "))).toEqual(["CB-F4 run.title: comentário vazio"]);
    expect(sabotado((c) => (c.banco.meta!.porque = ""))).toEqual(["CB-F4 meta: comentário vazio"]);
  });

  test("CB-F5 aponta comentário com menos de 3 palavras além dos nomes", () => {
    expect(sabotado((c) => (c.banco.run!.colunas.title = "Title do run."))).toEqual(["CB-F5 run.title: comentário só repete o nome"]);
    expect(sabotado((c) => (c.banco.meta!.porque = "Tabela meta."))).toEqual(["CB-F5 meta: comentário só repete o nome"]);
  });

  test("CB-F6 aponta tag fora da lista ou lista de tags vazia", () => {
    const esperado = ["CB-F6 run.title: tag fora da lista ou nenhuma tag"];
    expect(sabotado((c) => c.atributos.run!.title!.tags.push("inventada"))).toEqual(esperado);
    expect(sabotado((c) => (c.atributos.run!.title!.tags = []))).toEqual(esperado);
  });

  test("CB-F7 aponta unidade fora da lista", () => {
    expect(sabotado((c) => (c.atributos.cost_state!.cost_usd!.unidade = "nano_usd"))).toEqual(["CB-F7 cost_state.cost_usd: unidade fora da lista"]);
  });

  test("CB-F8 aponta origem fora da lista ou vazia", () => {
    const esperado = ["CB-F8 run.title: origem fora da lista ou nenhuma origem"];
    expect(sabotado((c) => (c.atributos.run!.title!.origem = ["inventada"]))).toEqual(esperado);
    expect(sabotado((c) => (c.atributos.run!.title!.origem = []))).toEqual(esperado);
  });
});
