// F26 trace-da-tarefa: na lista e na página, a tarefa de um trace é a do dono, a mesma do caminho no topo; o projeto de uma pasta de cópia é o de quem chamou.
// Dados sintéticos com a forma dos registros reais; relógio fixo.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { caminho } from "../../src/server/recorte";
import { listTraces, traceDetail, type TraceRow } from "../../src/server/traces";
import { tmp } from "./helpers";

const AGORA = new Date("2026-12-22T22:00:00.000Z");
const min = (n: number) => new Date(AGORA.getTime() - n * 60_000).toISOString();
const HORTA = "/home/fake/orca/workspaces/horta-app/canteiro";

let db: Db;
type Linha = { cwd?: string; project?: string; kind?: string; role?: string | null; name?: string; title?: string | null; task?: string | null };
function run(id: number, { cwd = "/tmp/cvg-wt-abc", project = "-tmp-cvg-wt-abc", kind = "main", role = null, name = "worker", title = null, task = null }: Linha = {}) {
  const ini = min(400 - id);
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, name, title, project, cwd, task_id, started_at, ended_at, outcome, mtime) VALUES (?, ?, 'claude-code', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'done', ?)")
    .run(id, `r${id}`, kind, role, name, title, project, cwd, task, ini, ini, AGORA.getTime() - 100 * 60_000);
  for (const n of [1, 2])
    db.raw.prepare(`INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins)
      VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-sonnet-5-5', ?, 10, 0, 0, 0, 'fake.jsonl', ?, ?, '{}')`).run(`m${id}-${n}`, id, ini, 100 * id * n, n, ini);
}
const liga = (de: number, para: number, kind = "spawn") => db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, ?, 'teste', 0, 'teste')").run(de, para, kind);
const despacho = (ref: string, startedAt: string | null, latest: string | null = null) => ({ ref, latest, title: `Despacho ${ref}`, state: "completed", startedAt, settledAt: null });
const tarefa = (number: number, title: string, dispatches: any[]) => ({ number, title, description: null, status: "in_progress", bot: "bot-a", createdAt: min(600), updatedAt: min(60), dispatches });
/** O 1º pedido do supervisor traz o `--dispatch-id`: é o que liga a sessão à tarefa. */
const pedido = (id: number, ref: string) =>
  db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'message', 'user', ?, 'fake.jsonl', 1, ?, ?)")
    .run(id, min(300), `You are working inside Orca. Use --dispatch-id ${ref} here.\n=== TASK ===\nfaça`, min(300), `e${id}`);
const projeto = { cwd: HORTA, project: "horta-app", name: "Supervisor sintético" };

/**
 * Tarefa 10: o supervisor 2 chamou o worker 3 (folha já registrada), o 3 chamou o sub-worker 4, o juiz 5 avaliou o 3, e o worker 6 ainda está sem folha registrada.
 * Tarefas 11 e 12: o supervisor 7 foi chamado para as duas; a 12 é a mais nova. Tarefas 13 e 14: o supervisor 8, com o mesmo instante nas duas.
 * Conversa 9, aberta à mão, com o agente 10 numa pasta de cópia. Executor 11, solto numa pasta de cópia. Executor 12, solto, de uma folha registrada.
 */
beforeEach(() => {
  db = openDb(join(tmp(), "obs.db"));
  run(1, { cwd: HORTA, project: "horta-app", kind: "fabrica_role", role: "supervisor", name: "supervisor", title: "O regador novo", task: "T-20261222-regador" });
  run(2, projeto); run(3, { task: "T-20261222-regador" }); run(4); run(5, { cwd: "/tmp/cvg-judge-abc", project: "-tmp-cvg-judge-abc", role: "judge", name: "judge" }); run(6);
  run(7, projeto); run(8, projeto); run(9, projeto); run(10); run(11); run(12, { task: "T-20261222-regador" });
  liga(2, 3); liga(3, 4); liga(3, 5, "participated"); liga(2, 6); liga(9, 10); liga(10, 9); // 9 e 10 dão a volta: a busca não pode girar
  pedido(2, "ctx_a1"); pedido(7, "ctx_b2"); pedido(8, "ctx_c3");
  db.raw.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify({ items: [
    tarefa(15, "Cerca viva", [despacho("ctx_a1", null)]), // sem horário: perde para a 10
    tarefa(10, "Horta com regador automático", [despacho("ctx_a1", min(390))]),
    tarefa(11, "Cerca da horta", [despacho("ctx_b2", min(380))]),
    tarefa(12, "Portão da horta", [despacho("ctx_novo", min(350), "ctx_b2")]),
    tarefa(14, "Sementes de inverno", [despacho("ctx_c3", min(340))]),
    tarefa(13, "Sementes de verão", [despacho("ctx_c3", min(340))]),
  ] }));
  const declaracao = join(tmp(), "factories.yaml");
  writeFileSync(declaracao, "- { id: horta, nome: Factory Horta, resumo: O app da horta., repos: [horta-app] }\n");
  vi.stubEnv("OBS_FACTORIES", declaracao);
  vi.stubEnv("OBS_NOW", AGORA.toISOString());
});

const linhas = (f = {}) => new Map(listTraces(db, { limit: 100, ...f }, AGORA).rows.map((r): [number, TraceRow] => [r.id, r]));

test("TD-1: supervisor, worker, sub-worker e juiz mostram a tarefa do dono, não a etapa", () => {
  const l = linhas();
  expect([2, 3, 4, 5, 6].map((id) => l.get(id)!.tarefa)).toEqual(Array(5).fill("Horta com regador automático"));
  // sem tarefa do dono, vale a folha registrada; sem as duas, nada é inventado
  expect(l.get(12)!.tarefa).toBe("O regador novo");
  expect([9, 10, 11].map((id) => l.get(id)!.tarefa)).toEqual([null, null, null]);
});

test("TD-2: o supervisor chamado para duas tarefas fica na do despacho mais novo; no empate, na tarefa mais nova", () => {
  const l = linhas();
  expect(l.get(7)!.tarefa).toBe("Portão da horta");
  expect(l.get(8)!.tarefa).toBe("Sementes de inverno");
});

test("TD-3: numa pasta de cópia, o projeto é o de quem chamou; só fica sem origem a sessão que ninguém explica", () => {
  const l = linhas();
  expect([4, 5, 6, 10].map((id) => [l.get(id)!.project, l.get(id)!.semProva])).toEqual(Array(4).fill(["horta-app", null]));
  expect([l.get(11)!.project, l.get(11)!.semProva]).toEqual(["tarefa não identificada", "pasta temporária sem folha registrada"]);
});

test("TD-4: o nome do agente segue dizendo a etapa; sem ela, a tarefa", () => {
  const l = linhas();
  expect(l.get(3)!.name).toContain("O regador novo");
  expect(l.get(5)!.name).toContain("O regador novo"); // a etapa é a do worker que ele avaliou
  expect(l.get(6)!.name).not.toContain("tarefa não identificada");
});

test("TD-5: o filtro e as opções falam da tarefa do dono, cada título uma vez", () => {
  const { opcoes } = listTraces(db, { limit: 1 }, AGORA);
  expect(opcoes.tarefas).toEqual(["Horta com regador automático", "O regador novo", "Portão da horta", "Sementes de inverno"]);
  expect([...linhas({ tarefa: "Horta com regador automático" }).keys()].sort((a, b) => a - b)).toEqual([2, 3, 4, 5, 6]);
  expect([...linhas({ q: "regador automático" }).keys()].sort((a, b) => a - b)).toEqual([2, 3, 4, 5, 6]);
  expect(opcoes.projetos).toEqual(["horta-app"]);
});

test("TD-6: a lista, a página do trace e o caminho no topo dizem a mesma coisa em toda sessão", () => {
  for (const [id, l] of linhas()) {
    const { trace } = traceDetail(db, id)!;
    expect([trace.name, trace.tarefa, trace.project, trace.semProva], `página do trace ${id}`).toEqual([l.name, l.tarefa, l.project, l.semProva]);
    const passo = caminho(db, { tipo: "trace", id }, AGORA)!.passos.find((p) => p.tipo === "tarefa")!;
    if (passo.href) expect(l.tarefa, `caminho do trace ${id}`).toBe(passo.nome);
  }
});

test("TD-7: a lista lê as chamadas de todas as sessões de uma vez, com os mesmos números de antes", () => {
  const antes = db.raw.prepare;
  let leituras = 0;
  db.raw.prepare = ((sql: string) => { if (/FROM usage WHERE run_id/.test(sql)) leituras++; return antes.call(db.raw, sql); }) as typeof antes;
  const l = linhas();
  db.raw.prepare = antes;
  expect(leituras, "leituras da tabela de chamadas por sessão").toBeLessThanOrEqual(1);
  for (const [id, r] of l) expect(r.tokens, `tokens do trace ${id}`).toBe(300 * id + 20);
  expect([...linhas({ tarefa: "Portão da horta" }).values()].map((r) => r.tokens)).toEqual([2_120]);
});
