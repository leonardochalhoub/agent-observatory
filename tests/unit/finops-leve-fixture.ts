// Fixture sintética do FinOps leve (nenhum dado real): 2.000 execuções, 3 chamadas cada, 20 projetos;
// 2.000 execuções com cost-state diferente do painel e 100 subagentes (filhos) que entram na conta do pai.
import { join } from "node:path";
import { openDb } from "../../src/server/db";
import { config, tmp } from "./helpers";

export const N = 2000;
export const COM_COST_STATE = 2000;
export const FILHOS = 100;
export const PERIODO = "period=intervalo&from=2026-10-30&to=2027-03-01";

export function monta(): void {
  const dir = tmp();
  process.env.OBS_CONFIG = config(dir);
  process.env.OBS_DB = join(dir, "obs.db");
  const db = openDb(process.env.OBS_DB);
  const run = db.raw.prepare(
    "INSERT INTO run (id, external_id, source, kind, title, project, cwd, branch, billing, started_at, ended_at, outcome, inferred, role, parent_ext) VALUES (?, ?, 'claude-code', ?, ?, ?, ?, 'main', 'unknown', ?, ?, 'done', 0, NULL, ?)",
  );
  const use = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', ?, ?, 100, 0, 0, 0, 'x.jsonl', ?, '2026-12-01T00:00:00Z', ?)",
  );
  const cost = db.raw.prepare("INSERT INTO cost_state (run_id, model, input, output, cache_write, cache_read, cost_usd, src_path, src_line) VALUES (?, 'claude-sonnet-5-5', 10, 10, 0, 0, ?, 'cost-state.json', ?)");
  db.raw.exec("BEGIN");
  for (let i = 0; i < N; i++) {
    const ts = new Date(Date.UTC(2026, 10, 1) + i * 3_600_000).toISOString();
    run.run(i + 1, `s${i}`, "main", `Tarefa ${i}`, `proj-${i % 20}`, `/home/fake/proj-${i % 20}`, ts, ts, null);
    for (let k = 0; k < 3; k++) use.run(`m${i}-${k}`, i + 1, ts, k ? "claude-opus-5-5" : "claude-sonnet-5-5", 1000 + k, i * 10 + k, JSON.stringify({ a: [`t${i}.jsonl`, i * 10 + k + 1] }));
    if (i < COM_COST_STATE) cost.run(i + 1, i % 3 ? 0.5 + i / 1000 : 0.000001, i + 1);
  }
  for (let j = 0; j < FILHOS; j++) {
    const ts = new Date(Date.UTC(2026, 10, 1) + j * 3_600_000 + 60_000).toISOString();
    run.run(N + j + 1, `f${j}`, "subagent", `Filho ${j}`, `proj-${j % 20}`, `/home/fake/proj-${j % 20}`, ts, ts, `s${j}`);
    use.run(`f${j}-0`, N + j + 1, ts, "claude-sonnet-5-5", 500, 90_000 + j, "{}");
  }
  db.raw.exec("COMMIT");
  db.raw.close();
}
