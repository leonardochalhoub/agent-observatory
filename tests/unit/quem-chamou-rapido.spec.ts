// quem-chamou, com sessão grande: juntar a chamada de uma ferramenta ao resultado dela usa o índice do `ref`, nunca lê a
// sessão inteira para cada linha. No banco real isso levou a leitura de 38 s para mais de 5 min (22/12). Dados sintéticos.
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { openDb } from "../../src/server/db";
import { derive } from "../../src/server/derive";
import { config, tmp } from "./helpers";

const INICIO = Date.UTC(2026, 11, 22, 12, 0, 0);
const at = (s: number) => new Date(INICIO + s * 1000).toISOString();
const CONVERSA = "11111111-2222-3333-4444-555555555555";
const COMANDOS = 6000;
const orca = { chats: { [CONVERSA]: "Bot de Teste" }, goneChats: [], worktrees: [{ id: "b", path: "/r/bot", parent: null, bot: "Bot de Teste" }] };

/** Uma sessão de bot com `comandos` comandos (um a cada 100 s, de 20 s cada) e três workers da Orca nascidos no meio de um deles. */
function cena(comandos = COMANDOS) {
  const dir = tmp();
  const db = openDb(join(dir, "obs.db"));
  const run = db.raw.prepare("INSERT INTO run (id, external_id, source, kind, cwd, started_at) VALUES (?, ?, 'claude-code', 'main', ?, ?)");
  const evento = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, ref, src_path, src_line, read_at, key) VALUES (?, ?, ?, ?, ?, ?, 'fake.jsonl', 1, ?, ?)");
  db.raw.exec("BEGIN");
  run.run(1, "b1", "/r/bot", at(0));
  for (let i = 0; i < comandos; i++) {
    const s = 100 * i;
    evento.run(1, at(s), "tool_call", "Bash", "{}", `t${i}`, at(s), `c${i}`);
    evento.run(1, at(s + 20), "tool_result", null, "feito", `t${i}`, at(s), `r${i}`);
  }
  for (const [id, n] of [[2, 10], [3, 700], [4, 1400]] as const) {
    run.run(id, `w${id}`, "/r/w", at(100 * n + 10));
    evento.run(id, at(100 * n + 10), "message", "user", `You are working inside Orca. You are a dispatched worker.\nYour coordinator's Orca session ID is: orca_session_id:${CONVERSA}\n--task-id t --dispatch-id ctx_a${id}\n=== TASK ===\nfaça`, null, at(0), `p${id}`);
  }
  db.raw.exec("COMMIT");
  return { db, cfg: loadConfig(config(dir)) };
}

test("QR-1 as duas consultas que dizem quem chamou juntam chamada e resultado pelo índice do ref", () => {
  const { db, cfg } = cena(20);
  const consultas: string[] = [];
  const prepara = db.raw.prepare.bind(db.raw);
  db.raw.prepare = ((sql: string) => (consultas.push(sql), prepara(sql))) as typeof db.raw.prepare;
  derive(db, cfg, orca);
  db.raw.prepare = prepara;
  const anuncio = consultas.find((sql) => sql.includes("dispatchId"));
  const comandos = consultas.find((sql) => sql.includes("tc.name = 'Bash'") && sql.includes("tc.run_id = ?"));
  for (const sql of [anuncio, comandos]) {
    if (!sql) throw new Error("falta uma das duas consultas de quem-chamou");
    const passos = (prepara(`EXPLAIN QUERY PLAN ${sql}`).all(...Array.from(sql.matchAll(/\?/g), () => 1)) as { detail: string }[]).map((p) => p.detail);
    const dentro = passos.filter((p) => /^(SCAN|SEARCH) t[cr]\b/.test(p))[1];
    expect(dentro, `${sql.replace(/\s+/g, " ").slice(0, 160)}\n${passos.join(" | ")}`).toContain("event_ref (ref=?)");
  }
});

test("QR-2 com 12 mil eventos na sessão do bot, a ligação sai certa e em menos de 3 segundos", () => {
  const { db, cfg } = cena();
  const inicio = performance.now();
  derive(db, cfg, orca);
  const levou = performance.now() - inicio;
  expect(db.raw.prepare("SELECT from_id AS de, to_id AS para, inferred AS i FROM edge WHERE kind = 'spawn' ORDER BY to_id").all()).toEqual([2, 3, 4].map((para) => ({ de: 1, para, i: 1 })));
  expect(levou, "milissegundos").toBeLessThan(3000);
});
