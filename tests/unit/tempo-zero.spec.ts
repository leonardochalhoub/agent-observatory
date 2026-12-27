import { expect, test } from "vitest";
import { arvore, montaArvore, type EntradaAgile, type EventoDaTarefa } from "../../src/server/agile/arvore";
import type { PontosEscritos, RegistroLido } from "../../src/server/agile/registro";
import type { Tarefa } from "../../src/server/tarefas";
import type { Painel } from "../../src/server/painel-arquivo";
import { openDb } from "../../src/server/db";
import { tmp } from "./helpers";
import { join } from "node:path";
import { metricOfRuns } from "../../src/server/metrics";
import { tarefasDoOrca } from "../../src/server/tarefas";
import { tempoDoGrupo } from "../../src/server/contas-tarefas";
import { trechosDasExecucoes, vidasDasExecucoes, perguntasDasExecucoes } from "../../src/server/metrics";

const minuto = 60_000;

test("A-1/B-1/B-3 arvore(db) liga execução sintética ao dispatch externo e soma conta precificada", () => {
  const db = openDb(join(tmp(), "tempo-zero-arvore-sintetica.db"));
  try {
    db.raw.exec("DELETE FROM cost_state; DELETE FROM usage; DELETE FROM event; DELETE FROM edge; DELETE FROM run; DELETE FROM item_evento; DELETE FROM meta;");
    const run = db.raw.prepare("INSERT INTO run (id, external_id, source, role, started_at, ended_at, outcome) VALUES (?, ?, 'claude-code', 'worker', ?, ?, 'done')");
    run.run(1, "run-fixture", "2026-12-20T09:00:00.000Z", "2026-12-20T13:00:00.000Z");
    const event = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, ref, src_path, src_line, read_at, key) VALUES (1, ?, 'message', 'user', ?, NULL, 'fixture', 1, 'fixture', ?)");
    event.run("2026-12-20T09:00:00.000Z", "You are working inside Orca. You are a dispatched worker.\n... --task-id task_synthetic --dispatch-id ctx_a0000359", "request-fixture");
    const usage = db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, 1, ?, 'anthropic', 'claude-sonnet-5-5', ?, ?, 0, 0, 0, 'fixture', 1, 'fixture', '{}')");
    for (const [i, mins] of [0, 4, 50, 54].entries()) usage.run(`usage-${i}`, new Date(Date.parse("2026-12-20T10:00:00.000Z") + mins * minuto).toISOString(), 1000, 500);
    db.raw.prepare("INSERT INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items: [
      { uid: "item-mae-sintetica", number: 358, title: "Mãe sintética", description: null, status: "planned", bot: "fixture", createdAt: "2026-12-20T09:00:00.000Z", updatedAt: "2026-12-20T09:00:00.000Z", closedAt: null, dispatches: [] },
      { uid: "item-filha-sintetica", number: 359, title: "Filha sintética", description: null, status: "done", bot: "fixture", createdAt: "2026-12-20T09:00:00.000Z", updatedAt: "2026-12-20T13:00:00.000Z", closedAt: "2026-12-20T13:00:00.000Z", dispatches: [{ ref: "ctx_a0000359", latest: null, title: "Despacho externo sintético", state: "completed", startedAt: "2026-12-20T09:00:00.000Z", settledAt: "2026-12-20T13:00:00.000Z", pr: null }] },
    ] }));
    const itemEvent = db.raw.prepare("INSERT INTO item_evento (item, numero, evento, ordem, em, tipo, quem, dados) VALUES ('item-filha-sintetica', 359, ?, ?, ?, ?, 'fixture', ?)");
    itemEvent.run("e1", 1, "2026-12-20T09:00:00.000Z", "made", JSON.stringify({ status: "planned" }));
    itemEvent.run("e2", 2, "2026-12-20T09:30:00.000Z", "status", JSON.stringify({ from: "planned", to: "done" }));
    db.raw.prepare("INSERT INTO item_evento (item, numero, evento, ordem, em, tipo, quem, dados) VALUES ('item-mae-sintetica', 358, 'e3', 3, '2026-12-20T09:31:00.000Z', 'linked', 'fixture', ?)").run(JSON.stringify({ links: ["dispatch:ctx_a0000359"] }));

    const tarefas = tarefasDoOrca(db);
    expect(tarefas.find((t) => t.numero === 358)).toMatchObject({ despachos: [], execucoes: [] });
    expect(tarefas.find((t) => t.numero === 359)).toMatchObject({ despachos: [{ ref: "ctx_a0000359", execucoes: [1] }] });
    const metric = metricOfRuns(db, [1]);
    expect(metric.nanoUsd ?? 0).toBeGreaterThan(0);
    const trabalho = tempoDoGrupo(trechosDasExecucoes(db, [1]), { inicio: null, fim: null }, vidasDasExecucoes(db, [1], Date.parse("2026-12-27T12:00:00.000Z")), perguntasDasExecucoes(db, [1]));
    expect(trabalho.trabalhoMs).toBe(8 * minuto);
    const historiaLida = arvore(db).historias.find((h) => h.numero === 358);
    expect(historiaLida).toMatchObject({ contaExecucao: { origem: "soma", execucoes: 1, trabalhoMs: trabalho.trabalhoMs, custoUsd: (metric.nanoUsd ?? 0) / 1_000_000_000 } });
  } finally {
    db.close();
  }
});
const declaradas = [{ id: "factory-sintetica", nome: "Factory sintética" }];
const historia = (numero: number, pontos: PontosEscritos | null = null) => ({ numero, epico: null, pontos });
const tarefa = (numero: number, over: Record<string, unknown> = {}): Tarefa => ({
  numero,
  titulo: `Tarefa sintética ${numero}`,
  estado: "planned",
  bot: "bot-sintetico",
  criadaEm: "2026-12-20T10:00:00.000Z",
  atualizadaEm: "2026-12-20T10:00:00.000Z",
  terminadaEm: null,
  pergunta: null,
  espera: null,
  despachos: [],
  execucoes: [],
  ...over,
}) as unknown as Tarefa;
const eventoInicio = (numero: number, em: string): EventoDaTarefa => ({ numero, tipo: "status", em, dados: { to: "in_progress" } });
const registro = (historias: Map<number, ReturnType<typeof historia>> = new Map()): RegistroLido => ({
  epicos: new Map(), historias, factories: new Map(), avisos: [],
});
const escolha = (numero: number, valor: number, em: string): Painel => ({
  versao: 1,
  lista: [],
  revisao: new Map(),
  pontos: new Map([[numero, { valor, escala: "cinco", em }]]),
  primeiros: new Map(),
  epicoDaTarefa: new Map(),
  epicos: new Map(),
  mudancas: [],
}) as Painel;
function entrada(over: Partial<EntradaAgile> = {}): EntradaAgile {
  return {
    tarefas: [], etapas: new Map(), fatos: [], eventos: [], registro: registro(), declaradas,
    factoryDe: () => "factory-sintetica", agora: new Date("2026-12-27T12:00:00.000Z"),
    painel: { versao: 0, lista: [] }, emAndamento: new Map(), ...over,
  };
}

test("A-1/B-1 agrega trabalho das filhas sintéticas uma vez e mantém espera e agente-horas separados", () => {
  const origem = Date.parse("2026-12-20T10:00:00.000Z");
  const grupo = tempoDoGrupo(
    [[origem, origem + 60 * minuto], [origem + 30 * minuto, origem + 90 * minuto]],
    { inicio: null, fim: null },
    [[origem, origem + 60 * minuto], [origem + 30 * minuto, origem + 90 * minuto]],
  );
  expect(grupo).toMatchObject({
    trabalhoMs: 90 * minuto,
    esperaMs: 0,
    agenteHorasMs: 120 * minuto,
  });
});

test("A-1/B-2 sem execução sintética preserva ausência em vez de zero", () => {
  const grupo = tempoDoGrupo([], { inicio: null, fim: null });
  expect(grupo).toMatchObject({
    inicio: null, fim: null, decorridoMs: null, trabalhoMs: null, esperaMs: null,
    agenteHorasMs: null, pausas: null, reinicios: null,
  });
  const arvore = montaArvore(entrada({ tarefas: [tarefa(319, { estado: "done", terminadaEm: "2026-12-20T13:00:00.000Z" })] }));
  expect(arvore.historias[0]?.medidoMin).toBeNull();
});

test("A-1/B-2 marcos administrativos em minutos distintos não provam execução", () => {
  const numero = 318;
  const arvore = montaArvore(entrada({
    tarefas: [tarefa(numero, { estado: "done", criadaEm: "2026-12-20T09:00:00.000Z", terminadaEm: "2026-12-20T12:00:00.000Z" })],
    eventos: [eventoInicio(numero, "2026-12-20T10:00:00.000Z")],
  }));
  expect(arvore.historias[0]).toMatchObject({ comecouEm: "2026-12-20T10:00:00.000Z", terminadaEm: "2026-12-20T12:00:00.000Z", medidoMin: null, comparacao: null });
});

test("A-1/B-2 duração no mesmo minuto retorna nulo mesmo com ponto anterior", () => {
  const numero = 319;
  const inicio = "2026-12-20T10:00:05.000Z";
  const fim = "2026-12-20T10:00:50.000Z";
  const arvore = montaArvore(entrada({
    tarefas: [tarefa(numero, { estado: "done", criadaEm: "2026-12-20T09:00:00.000Z", terminadaEm: fim })],
    eventos: [eventoInicio(numero, inicio)],
    registro: registro(new Map([[numero, historia(numero, { valor: 3, origem: "medido", porque: null })]])),
    escolhas: escolha(numero, 1, "2026-12-20T09:30:00.000Z"),
  }));
  const historiaPronta = arvore.historias[0]!;
  expect(historiaPronta.medidoMin).toBeNull();
  expect(historiaPronta.comparacao).toBeNull();
  expect(historiaPronta.comecouEm).toBe(inicio);
  expect(historiaPronta.terminadaEm).toBe(fim);
});

test("A-1/B-3 espera e agente-horas de fixture continuam medidas distintas", () => {
  const inicio = Date.parse("2026-12-20T10:00:00.000Z");
  const grupo = tempoDoGrupo(
    [[inicio, inicio + 20 * minuto], [inicio + 50 * minuto, inicio + 70 * minuto]],
    { inicio, fim: inicio + 120 * minuto },
    [[inicio, inicio + 120 * minuto], [inicio, inicio + 60 * minuto]],
  );
  expect(grupo).toMatchObject({
    decorridoMs: 120 * minuto,
    trabalhoMs: 40 * minuto,
    esperaMs: 80 * minuto,
    agenteHorasMs: 180 * minuto,
  });
});

test("A-1/B-6 regressão sintética da conta soma sobreposições uma vez sem consultar a reconciliação privada", () => {
  const inicio = Date.parse("2026-12-26T17:00:00.000Z");
  const grupo = tempoDoGrupo(
    [[inicio, inicio + 15 * minuto], [inicio + 10 * minuto, inicio + 25 * minuto]],
    { inicio: null, fim: null },
    [[inicio, inicio + 20 * minuto], [inicio + 10 * minuto, inicio + 30 * minuto]],
  );
  expect(grupo).toMatchObject({
    inicio: "2026-12-26T17:00:00.000Z",
    fim: "2026-12-26T17:25:00.000Z",
    decorridoMs: 25 * minuto,
    trabalhoMs: 25 * minuto,
    esperaMs: 0,
    agenteHorasMs: 40 * minuto,
  });
});

test.each([
  { nome: "antes", em: "2026-12-20T11:00:00.000Z", elegivel: true },
  { nome: "no fecho", em: "2026-12-20T12:00:00.000Z", elegivel: true },
  { nome: "depois", em: "2026-12-20T12:01:00.000Z", elegivel: false },
])("A-1/B-5 linked usa conta de execuções comprovadas, deduplica run e $nome", ({ em, elegivel }) => {
  const numero = 319;
  const ref = "ctx_a0000359";
  const inicio = Date.parse("2026-12-20T10:00:00.000Z");
  const execucoes = [
    { runId: "run-fixture-1", despacho: ref, inicio, fim: inicio + 30 * minuto, custoUsd: 0.25 },
    { runId: "run-fixture-1", despacho: ref, inicio, fim: inicio + 30 * minuto, custoUsd: 0.25 },
    { runId: "run-fixture-2", despacho: ref, inicio: inicio + 20 * minuto, fim: inicio + 50 * minuto, custoUsd: null },
    { runId: "run-sem-vinculo", despacho: "ctx-alheio", inicio, fim: inicio + 90 * minuto, custoUsd: 9 },
  ];
  const base = entrada({
    tarefas: [
      tarefa(numero, { estado: "done", criadaEm: "2026-12-20T09:00:00.000Z", terminadaEm: "2026-12-20T12:00:00.000Z" }),
      tarefa(320, { despachos: [{ ref }] }),
    ],
    eventos: [eventoInicio(numero, "2026-12-20T10:00:00.000Z"), { numero, tipo: "linked", em: "2026-12-20T10:01:00.000Z", dados: { links: [`dispatch:${ref}`] } }],
    registro: registro(new Map([[numero, historia(numero, { valor: 3, origem: "medido", porque: null })]])),
    escolhas: escolha(numero, 1, em),
  });
  // Contrato antecipado da fonte tipada; a fixture atravessa montaArvore sem tocar no produto.
  const comprovada = { ...base, contaExecucoes: new Map([[numero, execucoes]]) } as EntradaAgile & { contaExecucoes: Map<number, typeof execucoes> };
  const arvore = montaArvore(comprovada);
  const h = arvore.historias.find((historia) => historia.numero === numero)!;
  expect(h).toMatchObject({ medidoMin: 50, comparacao: elegivel ? expect.anything() : null, contaExecucao: { origem: "soma", execucoes: 2, trabalhoMs: 50 * minuto, custoUsd: 0.25 } });
  expect(h.pontos?.mudado?.em).toBe(em);

  const semLink = montaArvore({ ...comprovada, eventos: [eventoInicio(numero, "2026-12-20T10:00:00.000Z")] } as typeof comprovada);
  expect(semLink.historias.find((historia) => historia.numero === numero)).toMatchObject({ contaExecucao: null });
});
