// Tarefa 413: chamada que só espera não é trabalho. Comandos inventados (Loja Aurora).
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { tempoDoGrupo } from "../../src/server/contas-tarefas";
import { openDb } from "../../src/server/db";
import { calls, metric, soEspera, trechosDasExecucoes } from "../../src/server/metrics";
import { tmp } from "./helpers";

const MIN = 60_000;
const iso = (m: number) => new Date(Date.UTC(2026, 11, 20, 12, m)).toISOString();
type Passo = [min: number, type: string, name: string, body?: string, ref?: string];

const chamada = (de: number, ate: number, body: string, name = "Bash"): Passo[] => [[de, "tool_call", name, body, `r${de}`], [ate, "tool_result", name, "ok", `r${de}`]];
const cmd = (de: number, ate: number, command: string) => chamada(de, ate, JSON.stringify({ command }));
const fala = (m: number): Passo => [m, "message", "assistant"];

function banco(...sessoes: Passo[][]) {
  const db = openDb(join(tmp(), "obs.db"));
  const grava = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, ref, src_path, src_line, read_at, key) VALUES (?, ?, ?, ?, ?, ?, 'x', 1, ?, ?)");
  const uso = db.raw.prepare(`INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins)
    VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-sonnet-5-5', 1000000, 0, 0, 0, 0, 'x', 1, ?, '{}')`);
  const ids = sessoes.map((passos, n) => {
    const run = Number(db.raw.prepare("INSERT INTO run (external_id, source) VALUES (?, 'claude-code')").run(`s${n}`).lastInsertRowid);
    passos.forEach(([m, type, name, body, ref], i) => grava.run(run, iso(m), type, name, body ?? "ok", ref ?? null, iso(m), `${n}-${i}`));
    uso.run(`u${n}`, run, iso(passos[0]![0]), iso(passos[0]![0]));
    return run;
  });
  return { db, ids };
}
function trabalho(...sessoes: Passo[][]) {
  const { db, ids } = banco(...sessoes);
  return tempoDoGrupo(trechosDasExecucoes(db, ids), { inicio: null, fim: null }).trabalhoMs! / MIN;
}
const volta = (meio: Passo[]) => [fala(0), ...meio, fala(32)];

describe("soEspera", () => {
  test("B-1 só esperar: sleep sozinho ou em laço, --watch do gh, check --wait e ask do Orca", () => {
    for (const comando of [
      "sleep 900",
      "export PATH=/opt/bin:$PATH; sleep 700; git -C loja log --oneline",
      "cd loja && sleep 600; date; uptime; ls | awk '{print $1}'",
      "for i in $(seq 1 60); do grep -q PRONTO /tmp/loja.log && break; sleep 30; done; tail -5 /tmp/loja.log",
      "until [ -f /tmp/pronto ]; do sleep 10; done",
      "while ! pgrep -f loja >/dev/null 2>&1; do\n  sleep 5\ndone",
      "sleep 60; timeout 900 gh pr checks 3 --watch | tail -3; git log --oneline | head -2",
      "gh run watch 42",
      "orca orchestration check --wait --timeout-ms 900000",
      "orca orchestration ask --from a --question 'posso seguir?'",
    ]) expect(soEspera(comando), comando).toBe(true);
  });

  test("B-2 quem também trabalha conta, e na dúvida conta", () => {
    for (const comando of [
      "sleep 5 && npm test",
      "export R=$(npm test); sleep 700",
      "sleep 700; git -C loja push",
      "npm run build",
      "for i in 1 2 3; do npx vitest run; sleep 5; done",
      "gh pr merge 3 && gh run watch 42",
      "sleep 600 && sed -i s/a/b/ loja.ts",
      "sleep 600; echo ok > loja.txt",
      "sleep 1; cat > loja.ts <<'EOF'\nx\nEOF",
      "sleep 600; echo \"$(npm test)\"",
      "npm test & wait",
      "ferramenta-desconhecida --wait",
      "orca orchestration check",
      "ls -la",
      "echo 'sleep 900'",
    ]) expect(soEspera(comando), comando).toBe(false);
  });
});

describe("espera na conta de trabalho", () => {
  test("B-1 chamada de 30 min que só espera sai como pausa", () => {
    expect(trabalho(volta(cmd(1, 31, "sleep 1800")))).toBe(2); // 0 a 1 e 31 a 32
  });

  test("B-1 o trabalho de outra sessão durante a espera continua contando", () => {
    expect(trabalho(volta(cmd(1, 31, "sleep 1800")), [fala(13), fala(19)])).toBe(8);
  });

  test("B-2 comando que trabalha, outra ferramenta e corpo ilegível continuam contando", () => {
    expect(trabalho(volta(cmd(1, 31, "sleep 5 && npm test")))).toBe(32);
    expect(trabalho(volta(chamada(1, 31, '{"cell_id":"1"}', "wait")))).toBe(32);
    expect(trabalho(volta(chamada(1, 31, "sleep 1800")))).toBe(32);
    expect(trabalho(volta(chamada(1, 31, JSON.stringify({ cmd: "sleep 1800" }), "exec_command")))).toBe(2);
  });

  test("B-3 custo, chamadas e execuções ficam iguais", () => {
    const conta = (comando: string) => {
      const { db, ids } = banco(volta(cmd(1, 31, comando)), [fala(40)]);
      return metric(calls(db, "run_id IN (?, ?)", ...ids));
    };
    const [espera, faz] = [conta("sleep 1800"), conta("npm test")];
    expect([espera.nanoUsd, espera.calls, espera.missing]).toEqual([faz.nanoUsd, faz.calls, faz.missing]);
    expect([espera.nanoUsd, espera.calls]).toEqual([4e9, 2]);
  });
});
