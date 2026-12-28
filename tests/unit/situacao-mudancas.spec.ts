// F330: cada mudança de situação de uma tarefa do Orca vira uma linha em `mudanca_situacao`. Tudo inventado (Loja Aurora).
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import { lerConversas } from "../../src/server/agile/conversas";
import { comenta, DONO, muda, mundo, ORCA, quando, tarefa } from "./conversas-fixture";
import { tmp } from "./helpers";

const COLUNAS = ["item", "numero", "evento", "anterior", "nova", "em", "origem"];
const NOTA = "segredo inventado da Loja Aurora";
const linhas = (db: Db) => db.raw.prepare("SELECT numero, evento, anterior, nova, em, origem FROM mudanca_situacao ORDER BY numero, em").all();
const linha = (evento: number, anterior: string | null, nova: string, origem: string) => ({ numero: 1, evento: `e${evento}`, anterior, nova, em: quando(evento), origem });

/** A tarefa 1 nasce (e1000, planned, pelo bot), recebe um comentário e passa por quatro mudanças; a e1004 não muda nada. */
const cenaDaTarefa = () => {
  const t = tarefa(1, 1);
  t.events.push(
    comenta(1_001, "comentário sem mudança"),
    muda(1_002, "planned", "in_progress"),
    muda(1_003, "in_progress", "waiting", undefined, ORCA),
    muda(1_004, "waiting", "waiting", NOTA),
    muda(1_005, "waiting", "done", NOTA, DONO),
  );
  t.status = "done";
  return t;
};
// 5 eventos de situação (e1000, e1002, e1003, e1004, e1005) menos o e1004 (de igual a para) = 4 linhas
const ESPERADAS = [linha(1_000, null, "planned", "id-horta"), linha(1_002, "planned", "in_progress", "id-horta"), linha(1_003, "in_progress", "waiting", "orca"), linha(1_005, "waiting", "done", "owner")];

async function cena() {
  const m = mundo([cenaDaTarefa()]);
  const db = m.banco();
  await ingestAll(db, m.cfg());
  await lerConversas(db, m.bin);
  return { m, db };
}

describe("MS mudanças de situação", () => {
  test("MS-1 (B-1) cada mudança vira uma linha com situação anterior, nova, hora e origem; comentário e repetição de situação não", async () => {
    const { db } = await cena();
    expect(linhas(db)).toEqual(ESPERADAS);
  });

  test("MS-2 (B-1) reler e reabrir o banco não repete, e a mudança nova entra uma vez", async () => {
    const { m, db } = await cena();
    m.muda((w) => w.tarefas[0]!.events.push(muda(1_006, "done", "in_progress", undefined, DONO)));
    await ingestAll(db, m.cfg());
    await lerConversas(db, m.bin);
    await lerConversas(db, m.bin);
    db.close();
    const de_novo = openDb(join(m.dir, "obs.db"));
    expect(linhas(de_novo)).toEqual([...ESPERADAS, linha(1_006, "done", "in_progress", "owner")]);
  });

  test("MS-3 (B-2) o banco da versão 8 ganha as linhas do histórico que já tinha, sem mexer no resto", () => {
    const path = join(tmp(), "obs.db");
    const antes = openDb(path);
    const ins = antes.raw.prepare("INSERT INTO item_evento (item, numero, evento, ordem, em, tipo, quem, dados) VALUES ('u1', 1, ?, ?, ?, ?, 'owner', ?)");
    ins.run("e1", 1, quando(1), "made", JSON.stringify({ status: "planned", title: "Loja Aurora" }));
    ins.run("e2", 2, quando(2), "commented", JSON.stringify({ text: NOTA }));
    ins.run("e3", 3, quando(3), "status", JSON.stringify({ from: "planned", to: "in_progress", note: NOTA }));
    ins.run("e4", 4, quando(4), "status", JSON.stringify({ from: "in_progress", to: "in_progress" }));
    antes.raw.exec("INSERT INTO run (external_id, source) VALUES ('sintetica', 'claude-code')");
    // um banco da versão 8 não tem a tabela nem gatilho que a encha
    for (const { name } of antes.raw.prepare("SELECT name FROM sqlite_schema WHERE type = 'trigger'").all() as { name: string }[]) antes.raw.exec(`DROP TRIGGER "${name}"`);
    antes.raw.exec("DROP TABLE IF EXISTS mudanca_situacao; PRAGMA user_version = 8");
    antes.close();
    const agora = openDb(path);
    // 4 eventos: o comentário não é de situação e o e4 não muda nada, sobram e1 e e3
    expect(agora.raw.prepare("SELECT evento, anterior, nova FROM mudanca_situacao ORDER BY em").all()).toEqual([
      { evento: "e1", anterior: null, nova: "planned" },
      { evento: "e3", anterior: "planned", nova: "in_progress" },
    ]);
    expect(agora.raw.prepare("PRAGMA user_version").get()).toEqual({ user_version: 9 });
    expect(agora.raw.prepare("SELECT count(*) AS n FROM item_evento").get()).toEqual({ n: 4 });
    expect(agora.raw.prepare("SELECT external_id FROM run").all()).toEqual([{ external_id: "sintetica" }]);
  });

  test("MS-4 (B-3) a tabela e cada coluna nascem comentadas, e nenhum texto do evento vai para ela", async () => {
    const { m, db } = await cena();
    const tudo = JSON.stringify(db.raw.prepare("SELECT * FROM mudanca_situacao").all());
    expect(tudo).not.toContain("segredo");
    expect(tudo).not.toContain("comentário");
    db.close();
    const leitor = new DatabaseSync(join(m.dir, "obs.db"), { readOnly: true });
    const sql = (leitor.prepare("SELECT sql FROM sqlite_schema WHERE name = 'mudanca_situacao'").get() as { sql: string } | undefined)?.sql;
    expect(sql, "a tabela mudanca_situacao existe").toBeDefined();
    const texto = sql!.split("\n").map((l) => l.trim());
    expect(texto[1], "a tabela diz o que guarda").toMatch(/^-- .{30,}/);
    const colunas = leitor.prepare("PRAGMA table_info(mudanca_situacao)").all() as { name: string; notnull: number }[];
    expect(colunas.map((c) => c.name)).toEqual(COLUNAS);
    for (const c of colunas) {
      expect(c.notnull, `${c.name} obrigatória, salvo anterior (a criação não tem)`).toBe(c.name === "anterior" ? 0 : 1);
      expect(texto.find((l) => l.startsWith(`${c.name} `)), `comentário de ${c.name}`).toMatch(/-- .{15,}$/);
    }
  });
});
