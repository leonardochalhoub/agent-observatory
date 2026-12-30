// Tarefa 413 (lembra): a leitura de cada sessão de bot fica na conexão enquanto a fonte e a assinatura do cursor não mudam.
// Tudo inventado (Loja Aurora); a fonte é um nome de teste, sem caminho real.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { composicaoDaTarefa, type Composicao } from "../../src/server/composicao";
import { openDb, type Db } from "../../src/server/db";
import { tmp } from "./helpers";

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 20, 12);
const iso = (min: number) => new Date(T0 + min * MIN).toISOString();
const min = (ms: number | null) => (ms === null ? null : ms / MIN);
/** A composição da tarefa 7 no minuto 500, com o relógio aberto até lá. */
const da = (db: Db): Composicao => composicaoDaTarefa(db, 7, T0 + 500 * MIN)!;

interface Passo { min: number; type: string; name: string; body: string; ref?: string }
const pergunta = (min: number, body: string): Passo => ({ min, type: "message", name: "user", body });
const resposta = (min: number): Passo => ({ min, type: "message", name: "assistant", body: "ok" });
/** Um comando de terminal: a chamada e o resultado, um minuto depois, com o mesmo ref. */
const comando = (min: number, command: string): Passo[] => [
  { min, type: "tool_call", name: "Bash", body: JSON.stringify({ command }), ref: `t${min}` },
  { min: min + 1, type: "tool_result", name: "Bash", body: "ok", ref: `t${min}` },
];

/** Um lote de registros da sessão e de uso de modelo; `rotulo` é o que torna cada linha única. */
interface Lote { rotulo: string; passos: Passo[]; usos: number[] }
// A: grava na tarefa 7 (minutos 0 a 4); B: só lê a tarefa 7 (100 a 102); C: grava de novo (200 a 202)
const A: Lote = { rotulo: "a", passos: [pergunta(0, "crie a vitrine da Loja Aurora"), ...comando(2, 'orca bot item comment 7 "anotado"'), resposta(4)], usos: [2] };
const B: Lote = { rotulo: "b", passos: [pergunta(100, "junte os dois"), ...comando(101, "orca bot item show 7")], usos: [101] };
const C: Lote = { rotulo: "c", passos: [pergunta(200, "e agora?"), ...comando(201, 'orca bot item comment 7 "de novo"')], usos: [201] };

const FONTE = "fonte-sintetica-bot-1";
/** A tarefa 7 do Orca, inventada: em andamento, com os despachos dados. */
const tarefaSete = (despachos: unknown[] = []) => ({
  uid: "u7", number: 7, title: "Loja Aurora", description: null, status: "in_progress", bot: "bot-a", createdAt: iso(0), updatedAt: iso(0), dispatches: despachos,
});
const metaDoOrca = (despachos: unknown[] = []) => JSON.stringify({ chats: {}, worktrees: [], items: [tarefaSete(despachos)] });

interface Casa { dbPath: string; db: Db; run: number; fonte: string | null }

/** Um banco com a tarefa 7 e uma sessão de bot. Sem `comCursor`, a sessão não tem fonte com cursor. */
function casa(comCursor: boolean): Casa {
  const dbPath = join(tmp(), "obs.db");
  const db = openDb(dbPath);
  db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(metaDoOrca());
  const fonte = comCursor ? FONTE : null;
  const run = Number(db.raw.prepare("INSERT INTO run (external_id, source, kind, started_at, ended_at, src_path) VALUES ('bot-1', 'claude-code', 'bot', ?, ?, ?)").run(iso(0), iso(200), fonte).lastInsertRowid);
  if (fonte !== null) db.raw.prepare("INSERT INTO cursor (path, inode, size, mtime, offset, line, state, updated_at) VALUES (?, 1, 100, 1, 100, 10, '{}', ?)").run(fonte, iso(0));
  return { dbPath, db, run, fonte };
}

/** Acrescenta o lote à sessão. Com `ingestao`, a ingestão também avança o cursor da fonte, como faz ao ler linhas novas. */
function anexa(c: Casa, lote: Lote, ingestao: boolean): void {
  const evento = c.db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, ref, src_path, src_line, read_at, key) VALUES (?, ?, ?, ?, ?, ?, 'x', 1, ?, ?)");
  lote.passos.forEach((p, i) => evento.run(c.run, iso(p.min), p.type, p.name, p.body, p.ref ?? null, iso(p.min), `${lote.rotulo}-${i}`));
  const uso = c.db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-sonnet-5-5', 1000000, 0, 0, 0, 0, 'x', 1, ?, '{}')");
  for (const m of lote.usos) uso.run(`${lote.rotulo}-${m}`, c.run, iso(m), iso(m));
  if (ingestao && c.fonte !== null) c.db.raw.prepare("UPDATE cursor SET offset = offset + 50, line = line + 3, updated_at = ? WHERE path = ?").run(iso(999), c.fonte);
}

describe("composicaoDaTarefa lembra a leitura das sessões de bot", () => {
  test("B-1 a sessão cuja fonte não mudou não é lida outra vez na mesma conexão", () => {
    const c = casa(true);
    anexa(c, A, false);
    anexa(c, B, false);
    const primeira = da(c.db);
    expect([primeira.comBots.turnos, primeira.comBots.chamadas, primeira.comBots.nanoUsd]).toEqual([2, 2, 4e9]);
    anexa(c, C, false); // o turno chega sem a ingestão avançar o cursor: a leitura guardada não o vê
    expect(da(c.db)).toEqual(primeira);
  });

  test("B-2 turno novo lido pela ingestão entra na conta", () => {
    const c = casa(true);
    anexa(c, A, false);
    anexa(c, B, false);
    expect(da(c.db).comBots.turnos).toBe(2);
    anexa(c, C, true); // a ingestão grava o turno e avança o cursor da fonte
    const depois = da(c.db);
    expect([depois.comBots.turnos, depois.comBots.chamadas, depois.comBots.nanoUsd]).toEqual([3, 3, 6e9]);
    expect(min(depois.comBots.ms)).toBe(8); // 4 minutos de A, 2 de B e 2 de C
  });

  test("B-3 as mesmas fontes dão a mesma conta: na mesma conexão, de novo e em outra conexão", () => {
    const c = casa(true);
    anexa(c, A, false);
    anexa(c, B, false);
    anexa(c, C, true);
    const quente = da(c.db);
    expect([quente.comBots.turnos, quente.comBots.chamadas, quente.comBots.nanoUsd]).toEqual([3, 3, 6e9]);
    expect(da(c.db)).toEqual(quente);
    const outra = openDb(c.dbPath);
    expect(da(outra)).toEqual(quente);
    outra.close();
  });

  test("colisão: outra conexão tem a própria lembrança e lê o que a primeira ainda não viu", () => {
    const c = casa(true);
    anexa(c, A, false);
    anexa(c, B, false);
    expect(da(c.db).comBots.turnos).toBe(2);
    anexa(c, C, false); // sem a fonte mudar, a conexão 1 segue com a leitura guardada
    const outra = openDb(c.dbPath);
    expect(da(outra).comBots.turnos).toBe(3); // a conexão 2 não tem lembrança: lê tudo
    expect(da(c.db).comBots.turnos).toBe(2);
    outra.close();
  });

  test("sessão sem cursor é lida a cada pedido", () => {
    const c = casa(false);
    anexa(c, A, false);
    anexa(c, B, false);
    expect(da(c.db).comBots.turnos).toBe(2);
    anexa(c, C, false);
    expect(da(c.db).comBots.turnos).toBe(3);
  });

  test("sessão removida do banco sai da lembrança: o pedido seguinte não a conta", () => {
    const c = casa(true);
    anexa(c, A, false);
    anexa(c, B, false);
    expect(da(c.db).comBots.turnos).toBe(2);
    c.db.raw.prepare("DELETE FROM usage WHERE run_id = ?").run(c.run);
    c.db.raw.prepare("DELETE FROM event WHERE run_id = ?").run(c.run);
    c.db.raw.prepare("DELETE FROM run WHERE id = ?").run(c.run); // o cursor da fonte fica: a lembrança não pode trazer a sessão de volta
    const sem = da(c.db);
    expect([sem.comBots.turnos, sem.comBots.motivo]).toEqual([null, "sem-conversa"]);
  });

  test("o despacho é ligado a cada pedido: mudar o Orca muda a conta, a fonte não", () => {
    const c = casa(true);
    anexa(c, { rotulo: "d", passos: [pergunta(0, "mande o pedido"), ...comando(2, "orca orchestration send --dispatch-id ctx_bb02")], usos: [2] }, false);
    expect(da(c.db).comBots.motivo).toBe("sem-conversa"); // ctx_bb02 ainda não é desta tarefa
    const despacho = { ref: "ctx_bb02", latest: null, title: "", state: "completed", startedAt: iso(9), settledAt: iso(40), pr: null };
    c.db.raw.prepare("UPDATE meta SET value = ? WHERE key = 'orca'").run(metaDoOrca([despacho]));
    const ligada = da(c.db);
    expect(ligada.comBots.turnos).toBe(1);
    const outra = openDb(c.dbPath);
    expect(ligada).toEqual(da(outra));
    outra.close();
  });
});
