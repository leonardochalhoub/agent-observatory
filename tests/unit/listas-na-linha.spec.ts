// Folha listas-na-linha, LN-1 a LN-3 e LN-5 a LN-7: o cartão (blocoDasTarefas) guarda o que leu e a lista (listaGuardada) sai dele.
// listaDoBloco é a conta de sempre, usada como gabarito. LN-4 (a rota) fica em tests/integration/listas-na-linha.spec.ts.
// Registro, declaração e tarefas do Orca são inventados ("Loja Aurora", "Padaria"). Nenhum arquivo real é lido.
// Datas em São Paulo (UTC-3, sem horário de verão). Agora = 24/12/2026 12:00 (quinta): mês de dezembro.
// Na base a falha esperada é "listaGuardada is not a function" (LN-1 a LN-3 e LN-5 a LN-7).
import { appendFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import * as metrics from "../../src/server/metrics";
import { tmp } from "./helpers";

// as tarefas do Orca vêm desta lista: a leitura do Orca não entra no teste
const orca = vi.hoisted(() => ({ tarefas: [] as any[] }));
vi.mock("../../src/server/tarefas", async (importOriginal) => ({ ...(await importOriginal<any>()), tarefasDoOrca: () => orca.tarefas }));

const AGORA = new Date("2026-12-24T15:00:00.000Z");
const YAML = [
  "- id: loja-aurora",
  "  nome: Loja Aurora",
  "  resumo: As vitrines.",
  "  repos:",
  "    - loja-aurora-site",
  "- id: padaria",
  "  nome: Factory Padaria",
  "  resumo: O site da padaria.",
  "  repos:",
  "    - padaria-site",
  "",
].join("\n");

const OITO = ["tempo", "custo", "top10", "sem-registro", "abertas", "supervisor", "worker", "sub-worker"];
const MES = { period: "mes" };
const INTERVALO_MES = { period: "intervalo", from: "2026-12-01", to: "2026-12-31" };

/** Hora de São Paulo em dezembro de 2026, como o banco guarda (ISO em UTC: a comparação do SQL é de texto). */
const sp = (dia: number, hora: string): string => new Date(Date.UTC(2026, 11, dia, Number(hora.slice(0, 2)) + 3, Number(hora.slice(3)))).toISOString();
const depois = (iso: string, minutos: number): string => new Date(Date.parse(iso) + minutos * 60_000).toISOString();

let db: Db;
let linha = 0;
beforeEach(() => {
  const dir = tmp();
  db = openDb(join(dir, "obs.db"));
  writeFileSync(join(dir, "factory.jsonl"), "");
  writeFileSync(join(dir, "factories.yaml"), YAML);
  vi.stubEnv("OBS_AGILE", dir);
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  orca.tarefas = [];
  linha = 0;
});
afterEach(() => vi.unstubAllEnvs());

/** Execução inventada no repositório `repo` (pasta de mentira), com o papel que a ingestão grava (`run.papel`). */
function execucao(id: number, repo: string, papel: string | null = null): void {
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, project, cwd, started_at, ended_at, outcome, mtime, papel) VALUES (?, ?, 'claude-code', 'main', NULL, '', ?, NULL, NULL, 'done', 0, ?)")
    .run(id, `e${id}`, `/home/fake/${repo}`, papel);
}

/**
 * Uma chamada da execução `id` em `ts`, com `input` de entrada e 10 de saída. Custo = input x 2000 + 10 x 10000 nanodólares.
 * Com 1000 de entrada, cada chamada custa 2 100 000 nanodólares (US$ 0,0021).
 */
function uso(id: number, ts: string, input = 1000): void {
  linha++;
  db.raw.prepare(`INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins)
    VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-sonnet-5-5', ?, 10, 0, 0, 0, 'fake.jsonl', ?, ?, '{}')`).run(`m${linha}`, id, ts, input, linha, ts);
}

/** Execução `filha` criada por `pai` (aresta de criação). */
function filho(pai: number, filha: number): void {
  db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin, origin_removed) VALUES (?, ?, 'spawn', 'fake', 0, 'fake', 0)").run(pai, filha);
}

/** Despacho do Orca: o SUPERVISOR é a 1ª execução. */
const despacho = (inicio: string | null, execucoes: number[], fim: string | null = inicio) => ({ ref: `ctx-${execucoes[0]}`, latest: null, titulo: "Despacho", estado: "done", inicio, fim, motivo: null, execucoes, semSessao: false, voltou: false });
/** Tarefa do Orca inventada, concluída no fim do último despacho (`over` troca campos). */
const tarefa = (numero: number, despachos: any[], over: Record<string, unknown> = {}): any => ({
  numero, titulo: `Cartão ${numero}`, resumo: null, estado: "done", bot: "bot-a", criadaEm: despachos[0]?.inicio ?? null, atualizadaEm: despachos.at(-1)?.fim ?? null,
  terminadaEm: despachos.at(-1)?.fim ?? null, pergunta: null, espera: null, revisao: null, despachos, execucoes: [...new Set(despachos.flatMap((d) => d.execucoes))], ...over,
});

/**
 * A cena das oito medidas, toda inventada. Contas em dezembro, agora = 24/12 12:00.
 * Loja Aurora (loja-aurora-site):
 * - 701, concluída em 22/12 (despacho de 10:00 a 10:30, execuções 1 SUPERVISOR, 4 WORKER e 5 SUB-WORKER):
 *   1 com registros de 10:00 a 10:30 de 10 em 10 min (30 min); 4 de 10:05 a 10:15 (10 min); 5 de 10:06 a 10:08 (2 min).
 *   Tempo da tarefa = união dos trechos = 30 min. Chamadas: 4 + 2 + 2 = 8 x 2 100 000 = 16 800 000.
 * - 702, concluída em 22/12 sem nenhum registro (execução 2): sem registro.
 * - 703, em andamento desde 10/12 às 09:00 (execução 3 sem registro): aberta, 14 dias (10/12 09:00 a 24/12 12:00 = 14 d 3 h).
 * Padaria (padaria-site): 561 a 564, concluídas em 22/12 às 11:30, execuções 21 a 24 de 10, 20, 30 e 40 min de registros de 10 em 10 min.
 *   Chamadas: 2, 3, 4 e 5 x 2 100 000 = 4 200 000, 6 300 000, 8 400 000 e 10 500 000.
 */
function cena(): void {
  execucao(1, "loja-aurora-site", "supervisor");
  for (const h of ["10:00", "10:10", "10:20", "10:30"]) uso(1, sp(22, h));
  execucao(4, "loja-aurora-site", "worker");
  filho(1, 4);
  for (const h of ["10:05", "10:15"]) uso(4, sp(22, h));
  execucao(5, "loja-aurora-site", "sub-worker");
  filho(4, 5);
  for (const h of ["10:06", "10:08"]) uso(5, sp(22, h));
  execucao(2, "loja-aurora-site", "supervisor");
  execucao(3, "loja-aurora-site", "supervisor");
  [10, 20, 30, 40].forEach((minutos, k) => {
    execucao(21 + k, "padaria-site", "supervisor");
    for (let m = 0; m <= minutos; m += 10) uso(21 + k, depois(sp(22, "10:00"), m));
  });
  orca.tarefas = [
    tarefa(701, [despacho(sp(22, "10:00"), [1, 4, 5], sp(22, "10:30"))]),
    tarefa(702, [despacho(sp(22, "11:00"), [2], sp(22, "11:30"))]),
    tarefa(703, [despacho(sp(10, "09:00"), [3], null)], { estado: "in_progress", terminadaEm: null, criadaEm: sp(10, "09:00"), atualizadaEm: sp(22, "21:00") }),
    ...[0, 1, 2, 3].map((k) => tarefa(561 + k, [despacho(sp(22, "10:00"), [21 + k], sp(22, "11:30"))])),
  ];
}

const q = (over: Record<string, unknown> = {}) => ({ period: "mes", now: AGORA, ...over });
/** O bloco `tarefas` (função de metrics.ts): é o cartão, que guarda o período. */
const bloco = (over: Record<string, unknown> = {}): any => (metrics as any).blocoDasTarefas(db, q(over));
/** A conta de sempre (`listaDoBloco`): gabarito, lê o banco. */
const conta = (medida: string, over: Record<string, unknown> = {}): any => (metrics as any).listaDoBloco(db, q(over), medida);
/** A lista sobre o guardado (`listaGuardada`, função nova de metrics.ts, usada pela rota). */
const guardada = (medida: string, over: Record<string, unknown> = {}): any => (metrics as any).listaGuardada(db, q(over), medida);
/** Tempo de cada linha da lista de tempo: [tarefa, minutos]. */
const tempoDe = (over: Record<string, unknown> = {}): [number, number][] => guardada("tempo", over).linhas.map((l: any) => [l.tarefa, l.minutos]);

test("LN-1: depois do cartão, cada uma das oito listas do mesmo período sai do guardado, igual à conta e sem ler o banco", () => {
  cena();
  bloco();
  const esperada = OITO.map((m) => conta(m, INTERVALO_MES));
  // quantas linhas cada medida tem na cena: tempo 5, custo 5 (701, 564, 563, 562, 561), top10 5, sem-registro 1 (702), abertas 1 (703),
  // supervisor 5 (execuções 24, 23, 1, 22, 21), worker 1 (execução 4), sub-worker 1 (execução 5)
  expect(esperada.map((c) => c.linhas.length)).toEqual([5, 5, 5, 1, 1, 5, 1, 1]);
  // o período pedido por `intervalo` com as mesmas datas do mês tem a mesma chave: não pode haver nenhuma leitura do banco
  const prepare = vi.spyOn(db.raw, "prepare").mockImplementation(() => {
    throw new Error("leu o banco");
  });
  try {
    expect(OITO.map((m) => guardada(m, INTERVALO_MES))).toEqual(esperada);
  } finally {
    prepare.mockRestore();
  }
});

test("LN-2: outro período não usa o guardado: lê o banco e dá a lista dele; com factory, só a factory pedida", () => {
  cena();
  bloco();
  // 23 e 24/12: nenhuma tarefa concluída nesses dias (701 e as da padaria são de 22/12), então a lista de tempo é vazia
  const fora = { period: "intervalo", from: "2026-12-23", to: "2026-12-24" };
  const leu = vi.spyOn(db.raw, "prepare");
  const lidasAntes = leu.mock.calls.length;
  const da = guardada("tempo", fora);
  expect(leu.mock.calls.length, "a lista de outro período lê o banco").toBeGreaterThan(lidasAntes);
  leu.mockRestore();
  expect(da).toEqual(conta("tempo", fora));
  expect(da.linhas).toEqual([]);
  // padaria: 564 (40 min), 563 (30), 562 (20), 561 (10); a 701 é da Loja Aurora e não aparece
  expect(tempoDe({ factory: "padaria" })).toEqual([[564, 40], [563, 30], [562, 20], [561, 10]]);
  expect(guardada("tempo", { factory: "padaria" })).toEqual(conta("tempo", { factory: "padaria" }));
});

test("LN-3: um cartão novo troca o guardado: tarefa concluída depois entra na lista seguinte", () => {
  cena();
  bloco();
  const antes = [[564, 40], [563, 30], [701, 30], [562, 20], [561, 10]];
  expect(tempoDe()).toEqual(antes);
  // 704, da Loja Aurora: execução 6 com registros de 10 em 10 min, de 23/12 09:00 a 09:20 (20 min), concluída em 23/12 às 09:30
  // (pausa de mais de 10 min separaria os registros em trechos de zero minuto, e a tarefa ficaria sem tempo)
  execucao(6, "loja-aurora-site", "supervisor");
  for (const h of ["09:00", "09:10", "09:20"]) uso(6, sp(23, h));
  orca.tarefas = [...orca.tarefas, tarefa(704, [despacho(sp(23, "09:00"), [6], sp(23, "09:30"))])];
  // sem cartão novo, a lista segue a do cartão guardado
  expect(tempoDe()).toEqual(antes);
  bloco();
  // 20 min empatam com a 562: o número menor vem antes (562, 704)
  expect(tempoDe()).toEqual([[564, 40], [563, 30], [701, 30], [562, 20], [704, 20], [561, 10]]);
  expect(guardada("tempo")).toEqual(conta("tempo"));
});

test("LN-5: sem cartão guardado, a lista faz a conta e não guarda; e um banco nunca vê o guardado de outro", () => {
  cena();
  // sem cartão: a lista é a conta de sempre e cada pedido lê o banco de novo
  const leu = vi.spyOn(db.raw, "prepare");
  expect(guardada("tempo", MES)).toEqual(conta("tempo", MES));
  const primeira = leu.mock.calls.length;
  expect(primeira).toBeGreaterThan(0);
  guardada("tempo", MES);
  expect(leu.mock.calls.length, "o segundo pedido também lê o banco").toBeGreaterThan(primeira);
  leu.mockRestore();
  // outro banco, com o mesmo período, depois de um cartão no primeiro: o segundo não vê o guardado do primeiro (lista vazia)
  bloco();
  const outro = openDb(join(tmp(), "outro.db"));
  try {
    const lista = (metrics as any).listaGuardada(outro, q(), "tempo");
    expect(lista).toEqual((metrics as any).listaDoBloco(outro, q(), "tempo"));
    expect(lista.linhas).toEqual([]);
  } finally {
    outro.close();
  }
});

test("LN-6: guarda até 4 períodos por banco; o quinto expulsa o mais antigo, que volta a ler o banco", () => {
  cena();
  const dias = [["01", "02"], ["03", "04"], ["05", "06"], ["07", "08"], ["09", "10"]];
  for (const [de, ate] of dias) bloco({ period: "intervalo", from: `2026-12-${de}`, to: `2026-12-${ate}` });
  const leu = vi.spyOn(db.raw, "prepare");
  // os 4 mais novos (03/12 a 10/12) ficam: nenhuma leitura
  for (const [de, ate] of dias.slice(1)) guardada("tempo", { period: "intervalo", from: `2026-12-${de}`, to: `2026-12-${ate}` });
  expect(leu, "os quatro guardados não leem o banco").not.toHaveBeenCalled();
  // o 1º (01/12 a 02/12) foi expulso: a lista sai da conta e lê o banco
  const primeiro = { period: "intervalo", from: "2026-12-01", to: "2026-12-02" };
  expect(guardada("tempo", primeiro)).toEqual(conta("tempo", primeiro));
  expect(leu.mock.calls.length).toBeGreaterThan(0);
});

test("LN-7: a idade das abertas conta até a hora do pedido, não a do cartão", () => {
  cena();
  bloco(); // cartão às 24/12 12:00: 703 com 14 dias
  // pedido às 26/12 12:00: 10/12 09:00 até 26/12 12:00 são 16 dias e 3 h, então 16 (um cartão velho diria 14)
  const daqui2Dias = { now: new Date(AGORA.getTime() + 2 * 86_400_000) };
  expect(guardada("abertas", daqui2Dias).linhas.map((l: any) => l.idadeDias)).toEqual([16]);
  expect(guardada("abertas", daqui2Dias)).toEqual(conta("abertas", daqui2Dias));
  expect(guardada("abertas").linhas.map((l: any) => l.idadeDias)).toEqual([14]);
});
