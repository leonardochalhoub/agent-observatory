// Item 482 (T-20261230-indice-de-registro): índice parcial event_registro, o da consulta das linhas de registro. Banco inventado (Loja Aurora), em pasta temporária.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { tmp } from "./helpers";

// a mesma consulta de citadasNoRegistro (src/server/factories.ts)
const CONSULTA = "SELECT run_id, body FROM event WHERE type = 'registro' ORDER BY id";

// id, execução, tipo e corpo; os de registro saem em ordem de id, e não na de inserção
const EVENTOS: [number, number, string, string][] = [
  [10, 1, "registro", "Registro da Loja Aurora: vitrine pronta."],
  [2, 1, "message", "Pedido sintético da Loja Aurora."],
  [7, 2, "registro", "Registro da Loja Aurora: testes verdes."],
  [4, 3, "tool_call", '{"command":"ls vitrine"}'],
  [5, 3, "registro", "Registro da Loja Aurora: revisão pedida."],
];
const ESPERADO = [
  { run_id: 3, body: "Registro da Loja Aurora: revisão pedida." },
  { run_id: 2, body: "Registro da Loja Aurora: testes verdes." },
  { run_id: 1, body: "Registro da Loja Aurora: vitrine pronta." },
];

/** Os índices event_registro que o catálogo do banco tem: nenhum ou um. */
const indices = (db: Db) =>
  db.raw.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'index' AND name = 'event_registro'").all() as { name: string; sql: string }[];

describe("índice event_registro (item 482)", () => {
  test("IR-1 (B-1): banco novo tem o índice em event(id), só para type = 'registro'", () => {
    const db = openDb(join(tmp(), "novo.db"));
    const lista = db.raw.prepare("PRAGMA index_list(event)").all() as { name: string; partial: number }[];
    expect(lista.find((i) => i.name === "event_registro")?.partial, "event_registro é parcial").toBe(1);
    expect((db.raw.prepare("PRAGMA index_info(event_registro)").all() as { name: string }[]).map((c) => c.name)).toEqual(["id"]);
    expect(indices(db)[0]?.sql).toMatch(/ON event\s*\(\s*id\s*\)\s+WHERE\s+type\s*=\s*'registro'/);
    db.close();
  });

  test("IR-2 (B-1, legado): banco sem o índice ganha o índice ao ser aberto para escrita", () => {
    const caminho = join(tmp(), "legado.db");
    const antigo = openDb(caminho);
    antigo.raw.exec("DROP INDEX event_registro");
    expect(indices(antigo)).toEqual([]);
    antigo.close();
    const reaberto = openDb(caminho);
    expect(indices(reaberto).map((i) => i.name)).toEqual(["event_registro"]);
    reaberto.close();
  });

  test("IR-3 (B-1, colisão): abrir duas vezes o mesmo banco não falha e deixa um índice só", () => {
    const caminho = join(tmp(), "colisao.db");
    const primeiro = openDb(caminho);
    const segundo = openDb(caminho);
    expect(indices(segundo).map((i) => i.name)).toEqual(["event_registro"]);
    segundo.close();
    primeiro.close();
  });

  test("IR-4 (B-1, falha): abrir só para leitura não cria o índice", () => {
    const caminho = join(tmp(), "so-leitura.db");
    const escrita = openDb(caminho);
    escrita.raw.exec("DROP INDEX event_registro");
    escrita.close();
    const leitura = openDb(caminho, { readOnly: true });
    expect(indices(leitura)).toEqual([]);
    leitura.close();
  });

  test("IR-5 (B-2): o plano da consulta cita event_registro, e as linhas são as de registro, na ordem do id", () => {
    const db = openDb(join(tmp(), "plano.db"));
    const insere = db.raw.prepare("INSERT INTO event (id, run_id, type, body, src_path, src_line, read_at, key) VALUES (?, ?, ?, ?, 'inventado.jsonl', 1, 'teste', ?)");
    for (const [id, run, tipo, corpo] of EVENTOS) insere.run(id, run, tipo, corpo, `chave-${id}`);
    const plano = (db.raw.prepare(`EXPLAIN QUERY PLAN ${CONSULTA}`).all() as { detail: string }[]).map((l) => l.detail);
    expect(plano.join(" | "), "plano da consulta").toContain("event_registro");
    expect(db.raw.prepare(CONSULTA).all()).toEqual(ESPERADO);
    db.close();
  });
});
