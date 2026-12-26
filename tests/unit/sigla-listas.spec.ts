// A linha de Traces diz o número da tarefa do dono; título de folha não tem número (tarefa 333, folha sigla-listas).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { listTraces, traceDetail } from "../../src/server/traces";
import { tmp } from "./helpers";

const AGORA = new Date("2026-12-22T22:00:00.000Z");
const QUANDO = "2026-12-22T15:00:00.000Z";
let db: Db;

function run(id: number, task: string | null = null, kind = "main", title: string | null = null) {
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, name, title, project, cwd, task_id, started_at, ended_at, outcome, mtime) VALUES (?, ?, 'claude-code', ?, ?, 'worker', ?, 'loja-app', '/home/fake/loja-app', ?, ?, ?, 'done', ?)")
    .run(id, `r${id}`, kind, kind === "fabrica_role" ? "supervisor" : null, title, task, QUANDO, QUANDO, AGORA.getTime() - 6_000_000);
}

beforeEach(() => {
  db = openDb(join(tmp(), "obs.db"));
  run(1, "T-20261222-vitrine", "fabrica_role", "Vitrine nova");
  run(2); run(3); run(4, "T-20261222-vitrine");
  db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (2, 3, 'spawn', 'teste', 0, 'teste')").run();
  db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (2, ?, 'message', 'user', 'You are working inside Orca. Use --dispatch-id ctx_a1 here.\n=== TASK ===\nfaça', 'fake.jsonl', 1, ?, 'e2')").run(QUANDO, QUANDO);
  db.raw.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify({ items: [{
    number: 101, title: "Rever a vitrine", description: null, status: "in_progress", bot: "bot-a", createdAt: QUANDO, updatedAt: QUANDO,
    dispatches: [{ ref: "ctx_a1", latest: null, title: "Despacho", state: "completed", startedAt: QUANDO, settledAt: null }],
  }] }));
  const declaracao = join(tmp(), "factories.yaml");
  writeFileSync(declaracao, "- { id: loja, nome: Factory Loja Aurora, resumo: Loja inventada., repos: [loja-app] }\n");
  vi.stubEnv("OBS_FACTORIES", declaracao);
  vi.stubEnv("OBS_NOW", AGORA.toISOString());
});

test("SL-U1: a tarefa do dono leva o número; título de folha e sessão sem tarefa ficam sem número", () => {
  const linhas = new Map(listTraces(db, { limit: 100 }, AGORA).rows.map((r) => [r.id, r]));
  expect([2, 3, 4].map((id) => [linhas.get(id)!.tarefa, linhas.get(id)!.tarefaNumero])).toEqual([["Rever a vitrine", 101], ["Rever a vitrine", 101], ["Vitrine nova", null]]);
  expect(traceDetail(db, 3)!.trace.tarefaNumero).toBe(101);
});
