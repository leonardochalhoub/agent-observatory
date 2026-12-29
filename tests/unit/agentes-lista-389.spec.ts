import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { contaDosAgentes } from "../../src/server/agentes";
import { resumoPorFactory } from "../../src/server/metrics";
import { periodRange } from "../../src/lib/period";
import { LINHAS } from "../fixtures/agentes-lista";

const DIR = mkdtempSync(join(tmpdir(), "r18-agentes-lista-"));
afterAll(() => rmSync(DIR, { recursive: true, force: true }));

test("A-1/R-18: lista e cartão Agentes coincidem na semana com e sem factory, inclusive executor de laço sem papel", ({ onTestFinished }) => {
  const db = openDb(join(DIR, "loop.db"));
  onTestFinished(() => db.close());
  const run = db.raw.prepare(
    "INSERT INTO run (id, external_id, source, kind, role, project, billing, started_at, ended_at, especialista, catalogo, papel, inferred) VALUES (?, ?, 'claude-code', ?, ?, 'Loja Aurora', 'unknown', ?, ?, ?, ?, NULL, 0)",
  );
  const usage = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, effort, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', ?, 10, 5, 0, 0, 0, ?, 'fixture.jsonl', 1, '2026-12-25T00:00:00.000Z', '[]')",
  );
  // Dois executores do laço sem papel derivado; só um pertence à factory selecionada e ao período.
  run.run(1, "loop-a", "fabrica_role", "executor", "2026-12-10T10:00:00.000Z", "2026-12-10T10:02:00.000Z", "loop-aurora", "AgentSpec");
  run.run(2, "loop-b", "fabrica_role", "executor", "2026-12-10T10:00:00.000Z", "2026-12-10T10:02:00.000Z", "loop-sol", "AgentSpec");
  run.run(3, "loop-c", "fabrica_role", "executor", "2026-11-10T10:00:00.000Z", "2026-11-10T10:02:00.000Z", "loop-fora", "AgentSpec");
  usage.run("u-a", 1, "2026-12-10T10:01:00.000Z", "modelo-fixture-6", "high");
  usage.run("u-a-2", 1, "2026-12-10T10:01:30.000Z", "modelo-fixture-7", "low");
  usage.run("u-b", 2, "2026-12-10T10:01:00.000Z", "modelo-fixture-6", "medium");
  usage.run("u-c", 3, "2026-11-10T10:01:00.000Z", "modelo-fixture-6", "low");

  const donos = new Map([[1, "factory-aurora"], [2, "factory-sol"], [3, "factory-aurora"]]);
  const now = new Date("2026-12-10T12:00:00.000Z");
  const range = periodRange("semana", now);
  const base = { period: "semana" as const, now };
  const apoio = { dona: donos, tarefas: [], projetos: new Map(), catalogo: [] };
  const papeis: (string | null | undefined)[] = [];
  for (const factory of [undefined, "factory-aurora"] as const) {
    const q = factory === undefined ? base : { ...base, factory };
    const lista = contaDosAgentes(db, q, apoio);
    const cartao = resumoPorFactory(db, range, donos, [{ id: "factory-aurora" }, { id: "factory-sol" }]);
    const linhaLaco = lista.find((l) => l.especialidade === "loop-aurora");

    expect(lista.map((l) => l.especialidade).sort()).toEqual(factory === undefined ? ["loop-aurora", "loop-sol"] : ["loop-aurora"]);
    expect(linhaLaco).toMatchObject({ chamadas: 1, chamadasModelo: 2 });
    expect(linhaLaco?.modelos.map((m) => m.modelo)).toEqual(["modelo-fixture-6", "modelo-fixture-7"]);
    expect(linhaLaco?.temperaturas.map((e) => e.temperatura)).toEqual(["high", "low"]);
    expect(lista.reduce((s, l) => s + l.chamadas, 0)).toBe(factory === undefined ? cartao.total.metric.agents : cartao.porFactory[factory]!.metric.agents);
    expect(cartao.total.metric.agents).toBe(2);
    expect(cartao.porFactory["factory-aurora"]!.metric.agents).toBe(1);
    papeis.push(linhaLaco?.papel);
  }
  expect(papeis).toEqual(["worker", "worker"]);
});

const AGORA = new Date("2026-12-10T12:00:00.000Z");
const SEMANA = periodRange("semana", AGORA);
const ANTES = "2026-12-06T20:00:00.000Z";
const DENTRO = "2026-12-07T10:00:00.000Z";
const DEPOIS = "2026-12-14T03:01:00.000Z";

function bancoDaSemana(nome: string) {
  const db = openDb(join(DIR, nome));
  const run = db.raw.prepare(
    "INSERT INTO run (id, external_id, source, kind, role, started_at, ended_at, especialista, inferred) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)",
  );
  const usage = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', 'modelo-fixture-6', 10, 5, 'fixture.jsonl', 1, ?, '[]')",
  );
  run.run(1, "sessao-vitrine", "claude-code", "main", "executor", ANTES, DENTRO, "vitrine");
  run.run(2, "sessao-estoque", "claude-code", "main", "executor", DENTRO, DEPOIS, "estoque");
  run.run(3, "sessao-entrega", "claude-code", "main", "executor", DENTRO, DENTRO, "entrega");
  usage.run("resposta-vitrine", 1, SEMANA.from.toISOString(), DENTRO);
  usage.run("resposta-estoque", 2, SEMANA.to.toISOString(), DEPOIS);
  usage.run("resposta-entrega", 3, DENTRO, DENTRO);
  // O adapter grava tempo de parede e marcadores de gate. Eles não provam trabalho no recorte.
  run.run(4, "fabrica:folha-catalogo:supervisor", "fabrica", "fabrica_role", "supervisor", ANTES, DENTRO, "catalogo");
  run.run(5, "fabrica:folha-balanco:supervisor", "fabrica", "fabrica_role", "supervisor", DENTRO, DEPOIS, "balanco");
  const gate = db.raw.prepare(
    "INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'gate', 'run', '{}', 'factory/runs.jsonl', ?, ?, ?)",
  );
  gate.run(4, DENTRO, 1, DEPOIS, "gate-catalogo");
  gate.run(5, DEPOIS, 2, DEPOIS, "gate-balanco");

  // Cada factory tem uma execução, permitindo verificar o pertencimento pelo total do cartão.
  const dona = new Map([[1, "aurora"], [2, "brisa"], [3, "cedro"], [4, "duna"], [5, "estrela"]]);
  const declaradas = [...dona.values()].map((id) => ({ id }));
  return { db, dona, declaradas };
}

test("A-1: cartão Agentes conta chamadas na semana e exclui registros com apenas tempo de parede", ({ onTestFinished }) => {
  const { db, dona, declaradas } = bancoDaSemana("semana-cartao.db");
  onTestFinished(() => db.close());
  const cartao = resumoPorFactory(db, SEMANA, dona, declaradas);

  expect.soft(cartao.total.metric.agents).toBe(2);
  expect(Object.fromEntries(declaradas.map(({ id }) => [id, cartao.porFactory[id]!.metric.agents]))).toEqual({
    aurora: 1,
    brisa: 0,
    cedro: 1,
    duna: 0,
    estrela: 0,
  });
});

test("A-1: lista Agentes usa o mesmo pertencimento semanal no total e por factory", ({ onTestFinished }) => {
  const { db, dona } = bancoDaSemana("semana-lista.db");
  onTestFinished(() => db.close());
  const apoio = { dona, tarefas: [], projetos: new Map(), catalogo: [] };
  const base = { period: "semana" as const, now: AGORA };
  const entrega = { especialidade: "entrega", chamadas: 1, chamadasModelo: 1 };
  const vitrine = { especialidade: "vitrine", chamadas: 1, chamadasModelo: 1 };
  const recortes = [
    { factory: undefined, esperado: [entrega, vitrine] },
    { factory: "aurora", esperado: [vitrine] },
    { factory: "brisa", esperado: [] },
    { factory: "cedro", esperado: [entrega] },
    { factory: "duna", esperado: [] },
    { factory: "estrela", esperado: [] },
  ];

  for (const { factory, esperado } of recortes) {
    const lista = contaDosAgentes(db, { ...base, factory }, apoio);
    const linhas = lista.map(({ especialidade, chamadas, chamadasModelo }) => ({ especialidade, chamadas, chamadasModelo }));
    expect.soft(linhas.sort((a, b) => (a.especialidade ?? "").localeCompare(b.especialidade ?? "")), factory ?? "global").toEqual(esperado);
  }
});

test("A-1/R-18: fixtures preservam custo zero versus ausência e enumerações completas em ordem", () => {
  const zero = LINHAS.find((l) => l.especialidade === "segurança")!;
  const ausente = LINHAS.find((l) => l.especialidade === "dados")!;
  expect(zero.nanoUsd).toBe(0);
  expect(ausente.nanoUsd).toBeNull();
  expect(LINHAS[0]!.modelos.map((m) => m.modelo)).toEqual(["Haiku 5.5", "Sonnet 5.6"]);
  expect(LINHAS[0]!.temperaturas.map((e) => e.temperatura)).toEqual(["low", "medium", "high"]);
});
