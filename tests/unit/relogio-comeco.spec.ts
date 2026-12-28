// F58 desempenho-rota: a tarefa retomada conta desde o primeiro pedido, e não desde a última retomada. Tudo inventado (Horta).
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { relogioPorTarefa } from "../../src/server/relogio";
import { tmp } from "./helpers";

const T0 = Date.UTC(2026, 11, 20, 12);
const iso = (min: number) => new Date(T0 + min * 60_000).toISOString();
const emMin = (t: number) => (t - T0) / 60_000;

/** sessão: id do despacho no 1º pedido (null = worker, sem pedido) e os minutos em que há registro */
type Sessao = [ctx: string | null, minutos: number[]];

function relogio(ref: string, latest: string, de: number, sessoes: Record<string, Sessao>, arestas: [string, string][] = []) {
  const db = openDb(join(tmp(), "obs.db"));
  const items = [{
    uid: "u7", number: 7, title: "Horta 7", description: null, status: "done", bot: "bot-a", createdAt: iso(-300), updatedAt: iso(300),
    dispatches: [{ ref, latest, title: "", state: "completed", startedAt: iso(de), settledAt: iso(200), pr: null }],
  }];
  db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items }));
  const id = new Map<string, number>();
  for (const [nome, [ctx, minutos]] of Object.entries(sessoes)) {
    const run = Number(db.raw.prepare("INSERT INTO run (external_id, source) VALUES (?, 'claude-code')").run(nome).lastInsertRowid);
    id.set(nome, run);
    const grava = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'message', ?, ?, 'x', 1, ?, ?)");
    if (ctx) grava.run(run, iso(minutos[0]!), "user", `You are working inside Orca. You are a dispatched worker.\n--task-id task_1 --dispatch-id ${ctx}`, iso(0), `${nome}-p`);
    for (const m of minutos) grava.run(run, iso(m), "assistant", "ok", iso(0), `${nome}-${m}`);
  }
  for (const [a, b] of arestas) db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'teste', 0, 'fabrica')").run(id.get(a)!, id.get(b)!);
  const x = relogioPorTarefa(db, T0 + 500 * 60_000).get(7)!;
  return { inicio: emMin(x.inicio), fim: emMin(x.fim), faixas: x.faixas.map((f) => [f.parte, emMin(f.de), emMin(f.ate)]), soma: x.faixas.reduce((s, f) => s + emMin(f.ate) - emMin(f.de), 0) };
}

describe("relogioPorTarefa: o começo do despacho", () => {
  test("C-a retomado: começa no pedido original e o trabalho até a retomada não some", () => {
    const x = relogio("ctx_a1", "ctx_b2", 60, {
      antes: ["ctx_a1", [0, 8, 16, 24, 32, 40, 48, 56]],
      worker: [null, [20, 28]],
      depois: ["ctx_b2", [60, 68, 76]],
    }, [["antes", "worker"]]);
    expect([x.inicio, x.fim]).toEqual([0, 76]);
    expect(x.faixas).toEqual([["preparando", 0, 20], ["escrevendo", 20, 28], ["preparando", 28, 76]]);
  });

  test("C-b sem retomada (latest = ref) nada muda, mesmo com registro anterior ao startedAt", () => {
    const x = relogio("ctx_a1", "ctx_a1", 60, { sup: ["ctx_a1", [30, 60, 68, 76]] });
    expect([x.inicio, x.fim]).toEqual([60, 76]);
  });

  test("C-c sessão que começou antes por outro despacho não puxa o começo desta tarefa", () => {
    const x = relogio("ctx_a1", "ctx_c9", 100, { outra: ["ctx_c9", [0, 8, 104]], sup: ["ctx_a1", [100, 108]] });
    expect([x.inicio, x.fim]).toEqual([100, 108]);
  });

  test("C-d com um vão antes da retomada, as faixas continuam somando o relógio", () => {
    const x = relogio("ctx_a1", "ctx_b2", 60, { antes: ["ctx_a1", [0, 8]], depois: ["ctx_b2", [60, 68]] });
    expect([x.inicio, x.fim]).toEqual([0, 68]);
    expect(x.soma).toBe(68);
    expect(x.faixas).toEqual([["preparando", 0, 8], ["parada", 8, 60], ["preparando", 60, 68]]);
  });
});
