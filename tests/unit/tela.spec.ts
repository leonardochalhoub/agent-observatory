// Propriedades P1, P2 e P9 da tela (lista fechada de tela-execucoes-v2): o que o servidor entrega a ela.
import { join } from "node:path";
import { expect, test } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { formatDateTime, periodRange } from "../../src/lib/period";
import { finops, runTree, sources } from "../../src/server/metrics";
import { tmp } from "./helpers";

const at = (time: string, day = "2026-12-12") => `${day}T${time}.000Z`;

function run(db: Db, id: number, role: string | null, start: string, end: string) {
  db.raw
    .prepare("INSERT INTO run (id, external_id, source, role, started_at, ended_at, start_path, start_line, start_read_at, end_path, end_line, end_read_at) VALUES (?, ?, 'claude-code', ?, ?, ?, ?, 1, ?, ?, 9, ?)")
    .run(id, `r${id}`, role, start, end, `/fake/r${id}.jsonl`, start, `/fake/r${id}.jsonl`, end);
}
function call(db: Db, runId: number, ts: string) {
  db.raw
    .prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-sonnet-5-5', 1, 1, ?, 5, ?, ?)")
    .run(`m${runId}`, runId, ts, `/fake/r${runId}.jsonl`, ts, JSON.stringify({ input: [`/fake/r${runId}.jsonl`, 5, ts] }));
}
const spawn = (db: Db, to: number) => db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (1, ?, 'spawn', 'fake', 0, 'fake')").run(to);

function db(roles: (string | null)[]) {
  const d = openDb(join(tmp(), "obs.db"));
  run(d, 1, "supervisor", at("10:00:00"), at("11:00:00"));
  roles.forEach((role, i) => {
    run(d, i + 2, role, at("10:00:00"), at("10:01:00"));
    spawn(d, i + 2);
  });
  return d;
}

test("P1 só workers do mesmo papel viram grupo", () => {
  const mixed = db(["a", "b", "c", "d", "e"]);
  expect(runTree(mixed, 1).groups).toEqual([]);
  const two = db(["a", "a", "a", "a", "a", "b", "b", "b", "b", "b", "c", "c", "c", "c"]);
  const groups = runTree(two, 1).groups;
  expect(groups.map((g) => [g.role, g.members])).toEqual([["a", [2, 3, 4, 5, 6]], ["b", [7, 8, 9, 10, 11]]]);
  expect(new Set(groups.map((g) => g.id)).size).toBe(2);
});

test("P2 a contagem do grupo é provada também pelo membro que ainda não chamou o modelo", () => {
  const d = db(["a", "a", "a", "a", "a"]);
  for (const id of [2, 3, 4, 5]) call(d, id, at("10:00:30"));
  const found = sources(d, { field: "agents", runs: [2, 3, 4, 5, 6] });
  expect(found.items.map((i) => `${i.sourcePath}:${i.line}`).sort()).toEqual(["/fake/r2.jsonl:5", "/fake/r3.jsonl:5", "/fake/r4.jsonl:5", "/fake/r5.jsonl:5", "/fake/r6.jsonl:1"]);
  expect(found.rule).toContain("ainda não têm");

  // sem início registrado, vale a linha que declarou a execução; sem linha nenhuma, fica fora do grupo
  d.raw.exec("UPDATE run SET start_path = NULL, start_line = NULL, src_path = '/fake/decl.jsonl', src_line = 3, read_at = started_at WHERE id = 6");
  expect(sources(d, { field: "agents", runs: [6] }).items.map((i) => `${i.sourcePath}:${i.line}`)).toEqual(["/fake/decl.jsonl:3"]);
  expect(runTree(d, 1).groups[0]!.members).toEqual([2, 3, 4, 5, 6]);
  d.raw.exec("UPDATE run SET src_path = NULL, src_line = NULL WHERE id = 6");
  expect(runTree(d, 1).groups).toEqual([]);
});

test("P9 o tempo de parede somado e a procedência dele cobrem cada execução do período", () => {
  const d = db([]); // supervisor: 1 h
  run(d, 2, "a", at("10:30:00"), at("10:45:00")); // em paralelo: 15 min, contam também
  run(d, 3, "a", at("10:00:00", "2026-10-01"), at("12:00:00", "2026-10-01")); // fora do mês
  for (const id of [1, 2]) call(d, id, at("10:40:00"));
  call(d, 3, at("11:00:00", "2026-10-01"));
  const now = new Date(at("15:00:00"));
  expect(finops(d, { period: "mes", now }).total.durationMs).toBe(75 * 60_000);
  const found = sources(d, { field: "duracao", finops: { period: "mes", now } });
  expect(found.items.map((i) => `${i.sourcePath}:${i.line}`).sort()).toEqual(["/fake/r1.jsonl:1", "/fake/r1.jsonl:9", "/fake/r2.jsonl:1", "/fake/r2.jsonl:9"]);
  expect(found.rule).toMatch(/^Soma do tempo de parede/);
});

test("P1 filhos sem papel declarado não viram grupo, mesmo sendo do mesmo tipo", () => {
  expect(runTree(db([null, null, null, null, null]), 1).groups).toEqual([]);
  const mixed = db(["a", "a", "a", "a", "a", null, null, null, null, null]);
  expect(runTree(mixed, 1).groups.map((g) => [g.role, g.members])).toEqual([["a", [2, 3, 4, 5, 6]]]);
});

test("P7 número só do Codex: nenhuma regra de escrita de cache fala em 5 min", () => {
  const d = db(["a"]);
  call(d, 2, at("10:00:30"));
  d.raw.exec("UPDATE usage SET source = 'codex', provider = 'openai', model = 'gpt-5.5' WHERE run_id = 2");
  const rule = (field: string) => sources(d, { field, runs: [2] }).rule;
  expect(rule("cache_write")).toBe("Tokens de escrita de cache (trinta min, suposição), cada chamada uma vez");
  expect(rule("cache_write_short")).toBe("Tokens de escrita de cache de trinta min (suposição), cada chamada uma vez");
  expect(rule("cache_write_long")).toBe("Tokens de escrita de cache longa (o Codex não registra), cada chamada uma vez");
});

test("P9 execução cortada no limite do período: a fonte diz o corte e os limites", () => {
  const d = db([]);
  const now = new Date(at("15:00:00"));
  const range = periodRange("mes", now);
  const from = range.from.getTime();
  d.raw.prepare("UPDATE run SET started_at = ?, ended_at = ? WHERE id = 1").run(new Date(from - 3_600_000).toISOString(), new Date(from + 1_800_000).toISOString());
  call(d, 1, new Date(from + 60_000).toISOString());
  expect(finops(d, { period: "mes", now }).total.durationMs).toBe(1_800_000);
  const found = sources(d, { field: "duracao", finops: { period: "mes", now } });
  expect(found.rule).toContain("cortado nos limites do período");
  expect(found.rule).toContain(formatDateTime(range.from));
  expect(found.rule).toContain(formatDateTime(range.to));
  expect(found.items.map((i) => i.line).sort()).toEqual([1, 9]);

  // sem corte, a regra continua a de sempre
  d.raw.prepare("UPDATE run SET started_at = ? WHERE id = 1").run(new Date(from + 60_000).toISOString());
  expect(sources(d, { field: "duracao", finops: { period: "mes", now } }).rule).toBe("Fim − início (tempo de parede, inclui esperas)");
});

test("P9 corte no limite superior e mistura de execução cortada e inteira", () => {
  const d = db([]); // execução 1: atravessa o fim do período
  run(d, 2, "a", at("10:00:00"), at("10:15:00")); // inteira
  const now = new Date(at("15:00:00"));
  const range = periodRange("intervalo", now, { from: "2026-12-12", to: "2026-12-12" });
  const to = range.to.getTime();
  d.raw.prepare("UPDATE run SET started_at = ?, ended_at = ? WHERE id = 1").run(new Date(to - 1_800_000).toISOString(), new Date(to + 3_600_000).toISOString());
  call(d, 1, new Date(to - 60_000).toISOString());
  call(d, 2, at("10:05:00"));
  const q = { period: "intervalo" as const, from: "2026-12-12", to: "2026-12-12", now };
  expect(finops(d, q).total.durationMs).toBe(45 * 60_000);
  const found = sources(d, { field: "duracao", finops: q });
  expect(found.rule).toBe(`Soma do tempo de parede das execuções (em paralelo contam cada uma), cortado nos limites do período (${formatDateTime(range.from)} a ${formatDateTime(range.to)})`);
  expect(found.items.map((i) => `${i.sourcePath}:${i.line}`).sort()).toEqual(["/fake/r1.jsonl:1", "/fake/r1.jsonl:9", "/fake/r2.jsonl:1", "/fake/r2.jsonl:9"]);
});
