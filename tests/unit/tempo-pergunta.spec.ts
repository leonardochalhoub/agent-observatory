// Tarefa 413, folha 0: a espera por uma pergunta aberta não é trabalho na conta da 359. Tudo inventado (Loja Aurora).
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { PERGUNTA_DO_DONO, tempoDoGrupo } from "../../src/server/contas-tarefas";
import { openDb } from "../../src/server/db";
import { perguntasDasExecucoes, trechosDasExecucoes } from "../../src/server/metrics";
import { tmp } from "./helpers";

const MIN = 60_000;
type Passo = [min: number, type: string, name: string, ref?: string];

const registro = (...mins: number[]): Passo[] => mins.map((m) => [m, "message", "assistant"]);
const chamada = (de: number, ate: number, name: string): Passo[] => [[de, "tool_call", name, `r${de}`], [ate, "tool_result", name, `r${de}`]];

function conta(...sessoes: Passo[][]) {
  const db = openDb(join(tmp(), "obs.db"));
  const iso = (m: number) => new Date(Date.UTC(2026, 11, 20, 12, m)).toISOString();
  const grava = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, ref, src_path, src_line, read_at, key) VALUES (?, ?, ?, ?, 'x', ?, 'x', 1, ?, ?)");
  const ids = sessoes.map((passos, n) => {
    const run = Number(db.raw.prepare("INSERT INTO run (external_id, source) VALUES (?, 'claude-code')").run(`s${n}`).lastInsertRowid);
    passos.forEach(([m, type, name, ref], i) => grava.run(run, iso(m), type, name, ref ?? null, iso(m), `${n}-${i}`));
    return run;
  });
  const t = tempoDoGrupo(trechosDasExecucoes(db, ids), { inicio: null, fim: null }, [], perguntasDasExecucoes(db, ids));
  db.close();
  return { trabalho: t.trabalhoMs! / MIN, pausas: t.pausas!.map((p) => [p.duracaoMs / MIN, p.motivo]) };
}

describe("pergunta aberta na conta de trabalho", () => {
  test("B-1 pergunta de 60 min não entra no trabalho e sai como pausa com o motivo", () => {
    expect(conta([...registro(0), ...chamada(1, 61, "AskUserQuestion"), ...registro(62)])).toEqual({ trabalho: 2, pausas: [[60, PERGUNTA_DO_DONO]] });
  });

  test("B-1 espera de até 10 min segue a regra da pausa curta", () => {
    expect(conta([...registro(0), ...chamada(1, 6, "AskUserQuestion"), ...registro(7)])).toEqual({ trabalho: 7, pausas: [] });
  });

  test("B-2 o trabalho de outra sessão durante a pergunta continua contado", () => {
    const perguntou = [...registro(0), ...chamada(1, 61, "AskUserQuestion"), ...registro(62)];
    expect(conta(perguntou, registro(20, 25, 30, 35, 40)).trabalho).toBe(22);
  });

  test("B-3 comando comum de mais de 10 min continua contando", () => {
    expect(conta(chamada(0, 30, "Bash"))).toEqual({ trabalho: 30, pausas: [] });
  });
});
