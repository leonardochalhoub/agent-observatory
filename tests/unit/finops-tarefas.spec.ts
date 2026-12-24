// Folha tempo-e-custo-na-resposta: o bloco `tarefas` da resposta de /api/finops (blocoDasTarefas) e a lista que cada número abre (listaDoBloco).
// finops() não muda: tests/unit/finops-leve.spec.ts fixa as chaves dele.
// Registro, declaração, tarefas do Orca e chamadas inventados ("Loja Aurora", "Horta", "Padaria"). Nenhum arquivo real é lido.
// Datas em São Paulo (UTC-3, sem horário de verão). Agora = 24/12/2026 12:00 (quinta): semana de 21 a 27/12, mês de dezembro.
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
  "- id: horta",
  "  nome: Factory Horta",
  "  resumo: O app da horta.",
  "  repos:",
  "    - horta-app",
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

const registro = (...linhas: string[]) => appendFileSync(join(process.env.OBS_AGILE!, "factory.jsonl"), linhas.map((l) => l + "\n").join(""));
const epico = (chave: string, factory: string) => JSON.stringify({ tipo: "epico", chave, factory, nome: `Épico ${chave}`, objetivo: "o", pronto_quando: "p", cor: "ocre" });
const historia = (numero: number, epicoChave: string | null) => JSON.stringify({ tipo: "historia", numero, epico: epicoChave });

/** Execução inventada no repositório `repo` (pasta de mentira), com o papel que a ingestão grava (`run.papel`). */
function execucao(id: number, repo: string, papel: string | null = null): void {
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, project, cwd, started_at, ended_at, outcome, mtime, papel) VALUES (?, ?, 'claude-code', 'main', NULL, '', ?, NULL, NULL, 'done', 0, ?)")
    .run(id, `e${id}`, `/home/fake/${repo}`, papel);
}

/**
 * Uma chamada da execução `id` em `ts`, com `input` de entrada e 10 de saída. Custo = input x 2000 + 10 x 10000 nanodólares
 * (claude-sonnet-5-5 em config/prices.json: US$ 2 de entrada e US$ 10 de saída por milhão). Ex.: 1000 de entrada = 2 100 000.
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

const q = (over: Record<string, unknown> = {}) => ({ period: "mes", now: AGORA, ...over });
/** O bloco `tarefas` da resposta de /api/finops (função nova de metrics.ts, chamada pela rota). */
const bloco = (over: Record<string, unknown> = {}): any => (metrics as any).blocoDasTarefas(db, q(over));
/** A lista que um número abre (`listaDoBloco`, função nova de metrics.ts). */
const lista = (medida: string, over: Record<string, unknown> = {}): any => (metrics as any).listaDoBloco(db, q(over), medida);
const fabrica = (b: any, id: string): any => b.porFactory.find((r: any) => r.factory === id);

/** Tarefas 530 (21/12, execução 6) e 531 (22/12, execução 7 de SUPERVISOR e a 6 de novo no despacho dela). */
function compartilhada(): void {
  execucao(6, "loja-aurora-site", "supervisor");
  uso(6, sp(21, "10:00"));
  uso(6, sp(21, "10:05"));
  execucao(7, "loja-aurora-site", "supervisor");
  uso(7, sp(22, "10:00"));
  orca.tarefas = [
    tarefa(530, [despacho(sp(21, "10:00"), [6], sp(21, "11:00"))]),
    tarefa(531, [despacho(sp(22, "10:00"), [7, 6], sp(22, "15:00"))]),
  ];
}

/** Quatro tarefas da padaria, de 10, 20, 30 e 40 min (registros de 10 em 10 min), numeradas 561 a 564. */
function quatroDaPadaria(): void {
  [10, 20, 30, 40].forEach((minutos, k) => {
    const id = 21 + k;
    execucao(id, "padaria-site", "supervisor");
    for (let m = 0; m <= minutos; m += 10) uso(id, depois(sp(22, "10:00"), m));
  });
  orca.tarefas = [0, 1, 2, 3].map((k) => tarefa(561 + k, [despacho(sp(22, "10:00"), [21 + k], sp(22, "11:30"))]));
}

test("FT-1: o bloco tarefas tem o formato da tela: periodo, atual e porFactory, com as mesmas medidas em cada recorte", () => {
  execucao(1, "loja-aurora-site", "supervisor");
  uso(1, sp(22, "10:00"));
  uso(1, sp(22, "10:04"));
  orca.tarefas = [tarefa(501, [despacho(sp(22, "10:00"), [1], sp(22, "10:04"))])];
  const b = bloco();
  expect(Object.keys(b).sort()).toEqual(["atual", "periodo", "porFactory"]);
  expect(b.periodo).toEqual({ de: "2026-12-01", ate: "2026-12-31" });
  expect(Object.keys(b.atual).sort()).toEqual(["abertas", "custo", "factory", "nome", "papeis", "semRegistro", "soma", "tempo", "top10"]);
  expect(b.atual.factory).toBeNull();
  expect(b.atual.nome).toBeNull();
  expect(Object.keys(b.atual.tempo).sort()).toEqual(["media", "n", "p90", "poucas", "tipico"]);
  expect(Object.keys(b.atual.custo).sort()).toEqual(["media", "n", "p90", "poucas", "tipico"]);
  expect(Object.keys(b.atual.papeis).sort()).toEqual(["sub-worker", "supervisor", "worker"]);
  expect(Object.keys(b.atual.top10).sort()).toEqual(["fracao", "nano", "totalNano"]);
  expect(Object.keys(b.atual.abertas).sort()).toEqual(["maisAntigaDias", "n"]);
  expect(Object.keys(b.atual.soma).sort()).toEqual(["concluidasNano", "diferencaNano", "foraNano", "outrasNano", "tarefasNano", "totalNano"]);
  expect(b.porFactory.map((r: any) => r.factory)).toEqual(["horta", "loja-aurora", "padaria", "sem-factory"]);
  expect(Object.keys(fabrica(b, "loja-aurora")).sort()).toEqual(Object.keys(b.atual).sort());
});

test("FT-2: o tempo é o de trabalho, com pausa de até 10 min, e não o do começo ao fim da tarefa", () => {
  execucao(1, "loja-aurora-site", "supervisor");
  execucao(2, "loja-aurora-site", "worker");
  filho(1, 2);
  // execução 1: registros às 10:00, 10:05 e 10:08 -> pausas de 5 e 3 min, um trecho só de 8 min
  for (const h of ["10:00", "10:05", "10:08"]) uso(1, sp(22, h));
  // execução 2: registros às 10:30 e 10:33 -> um trecho de 3 min (a pausa de 22 min não entra)
  for (const h of ["10:30", "10:33"]) uso(2, sp(22, h));
  // tarefa de 10:00 a 10:33 (33 min do começo ao fim): o trabalho são 8 + 3 = 11 min
  orca.tarefas = [tarefa(501, [despacho(sp(22, "10:00"), [1, 2], sp(22, "10:33"))])];
  expect(bloco().atual.tempo).toMatchObject({ tipico: 11, n: 1, poucas: true, p90: null, media: null });
});

test("FT-3: pausa de exatos 10 min continua trabalho; tarefa aberta fica fora do tempo, e a mais antiga conta em dias", () => {
  // tarefa 510 (concluída em 22/12): registros às 10:00 e 10:10 -> pausa de 10 min é trabalho: 10 min
  execucao(3, "loja-aurora-site", "supervisor");
  uso(3, sp(22, "10:00"));
  uso(3, sp(22, "10:10"));
  // tarefa 511 (em andamento, criada em 10/12 às 09:00): registros de 10 em 10 min por 300 h, de 10/12 09:00 a 22/12 21:00
  // (12 dias e 12 h = 288 h + 12 h = 300 h = 18 000 min; 18 000 / 10 + 1 = 1 801 registros)
  execucao(4, "loja-aurora-site", "supervisor");
  for (let m = 0; m <= 300 * 60; m += 10) uso(4, depois(sp(10, "09:00"), m));
  orca.tarefas = [
    tarefa(510, [despacho(sp(22, "10:00"), [3], sp(22, "10:10"))]),
    tarefa(511, [despacho(sp(10, "09:00"), [4], null)], { estado: "in_progress", terminadaEm: null, criadaEm: sp(10, "09:00"), atualizadaEm: sp(22, "21:00") }),
  ];
  const a = bloco().atual;
  // só a 510 entra no tempo: 10 min. As 18 000 min da 511 não mudam o típico nem a quantidade
  expect(a.tempo).toMatchObject({ tipico: 10, n: 1, poucas: true });
  // aberta agora: 1. A mais antiga foi criada em 10/12 às 09:00; até 24/12 às 12:00 são 14 dias e 3 h, então 14
  expect(a.abertas).toEqual({ n: 1, maisAntigaDias: 14 });
});

test("FT-4: tarefa concluída sem registro de tempo conta em sem registro, e nunca vira zero", () => {
  // 520: a execução 5 não tem nenhum registro, nem custo
  execucao(5, "loja-aurora-site", "supervisor");
  // 521: a execução 6 tem um só registro (10:00): duração zero, então não há trecho de trabalho
  execucao(6, "loja-aurora-site", "supervisor");
  uso(6, sp(22, "10:00"));
  orca.tarefas = [
    tarefa(520, [despacho(sp(22, "10:00"), [5], sp(22, "11:00"))]),
    tarefa(521, [despacho(sp(22, "12:00"), [6], sp(22, "12:30"))]),
  ];
  const a = bloco().atual;
  expect(a.semRegistro).toBe(2);
  expect(a.tempo).toMatchObject({ tipico: null, p90: null, media: null, n: 0, poucas: true });
  // o custo só tem a 521: uma chamada de 1000 de entrada = 2 100 000. A 520 não tem chamada e não entra no custo.
  expect(a.custo).toMatchObject({ tipico: 2_100_000, n: 1, poucas: true });
});

test("FT-5: o custo de uma tarefa é a soma das suas execuções; a compartilhada conta nas duas, mas só uma vez na soma", () => {
  compartilhada();
  const a = bloco().atual;
  // custo da 530 = execução 6 = 2 chamadas x 2 100 000 = 4 200 000
  // custo da 531 = execução 7 + execução 6 = 2 100 000 + 4 200 000 = 6 300 000
  // típico com 2 valores = a média dos dois = (4 200 000 + 6 300 000) / 2 = 5 250 000
  expect(a.custo).toMatchObject({ tipico: 5_250_000, n: 2, poucas: true });
  // na soma, a 6 fica com a 531 (o despacho dela começa depois, 22/12 10:00 > 21/12 10:00): 4 200 000 (6) + 2 100 000 (7) = 6 300 000
  expect(a.soma).toMatchObject({ tarefasNano: 6_300_000, concluidasNano: 6_300_000, foraNano: null, totalNano: 6_300_000, diferencaNano: 0 });
  // a lista do custo: 531 com 6 300 000 e 530 com 4 200 000; somadas dão 10 500 000, porque a 6 aparece nas duas
  const linhas = lista("custo").linhas;
  expect(linhas.map((l: any) => [l.tarefa, l.nanoUsd])).toEqual([[531, 6_300_000], [530, 4_200_000]]);
  expect(linhas.reduce((s: number, l: any) => s + l.nanoUsd, 0)).toBe(10_500_000); // 6 300 000 + 4 200 000
});

test("FT-6: tarefas + fora de tarefa = total do FinOps, com diferença zero em semana, mês e intervalo, em Todas e em cada factory", () => {
  compartilhada();
  // execução 8: sem tarefa, no repositório da padaria; duas chamadas de 2000 de entrada em 23/12 = 2 x (2000 x 2000 + 100 000) = 8 200 000
  execucao(8, "padaria-site");
  uso(8, sp(23, "09:00"), 2000);
  uso(8, sp(23, "09:10"), 2000);
  // mês e semana: tarefas 6 300 000 + fora 8 200 000 = 14 500 000, o total do FinOps
  for (const over of [{ period: "mes" }, { period: "semana" }]) {
    expect(bloco(over).atual.soma, JSON.stringify(over)).toMatchObject({ tarefasNano: 6_300_000, foraNano: 8_200_000, totalNano: 14_500_000, diferencaNano: 0 });
  }
  // intervalo 22/12 a 24/12: entram a chamada da 7 (22/12: 2 100 000) e as da 8 (23/12: 8 200 000); as da 6 são de 21/12
  // tarefas 2 100 000 + fora 8 200 000 = total 10 300 000
  expect(bloco({ period: "intervalo", from: "2026-12-22", to: "2026-12-24" }).atual.soma).toMatchObject({ tarefasNano: 2_100_000, foraNano: 8_200_000, totalNano: 10_300_000, diferencaNano: 0 });
  // por factory (mês): loja-aurora = 6 300 000 de tarefas; padaria = 8 200 000 fora de tarefa; horta sem dado (null, não zero)
  const b = bloco();
  expect(fabrica(b, "loja-aurora").soma).toMatchObject({ tarefasNano: 6_300_000, totalNano: 6_300_000, diferencaNano: 0 });
  expect(fabrica(b, "padaria").soma).toMatchObject({ tarefasNano: null, foraNano: 8_200_000, totalNano: 8_200_000, diferencaNano: 0 });
  expect(fabrica(b, "horta").soma).toMatchObject({ tarefasNano: null, foraNano: null, totalNano: null, diferencaNano: null });
  // a soma das factories é o total: 6 300 000 + 8 200 000 + 0 + 0 = 14 500 000
  expect(b.porFactory.reduce((s: number, r: any) => s + (r.soma.totalNano ?? 0), 0)).toBe(b.atual.soma.totalNano);
  // com a factory escolhida, o atual é ela e fecha sozinho
  const f = bloco({ factory: "loja-aurora" }).atual;
  expect(f.factory).toBe("loja-aurora");
  expect(f.soma).toMatchObject({ totalNano: 6_300_000, diferencaNano: 0 });
});

test("FT-7: a factory da tarefa sai do épico, mesmo quando o supervisor roda no projeto de outra factory", () => {
  registro(epico("cartao-do-mes", "horta"), historia(540, "cartao-do-mes"));
  // execução 9 roda no projeto da loja (loja-aurora-site), mas a tarefa 540 é do épico da horta
  execucao(9, "loja-aurora-site", "supervisor");
  uso(9, sp(22, "10:00"));
  uso(9, sp(22, "10:05"));
  orca.tarefas = [tarefa(540, [despacho(sp(22, "10:00"), [9], sp(22, "10:05"))])];
  const b = bloco();
  // duas chamadas de 1000 = 2 x 2 100 000 = 4 200 000, na horta
  expect(fabrica(b, "horta").soma).toMatchObject({ tarefasNano: 4_200_000, totalNano: 4_200_000, diferencaNano: 0 });
  // 10:00 a 10:05 = 5 min
  expect(fabrica(b, "horta").tempo).toMatchObject({ tipico: 5, n: 1 });
  // a loja não tem tarefa nem gasto no mês: null e n 0
  expect(fabrica(b, "loja-aurora").tempo.n).toBe(0);
  expect(fabrica(b, "loja-aurora").soma).toMatchObject({ tarefasNano: null, totalNano: null, diferencaNano: null });
});

test("FT-8: com menos de 10 tarefas, a linha diz poucas: típico e quantidade, sem o 9 em cada 10 e sem a média", () => {
  quatroDaPadaria();
  // 10, 20, 30 e 40 min: típico = (20 + 30) / 2 = 25
  expect(fabrica(bloco(), "padaria").tempo).toEqual({ tipico: 25, p90: null, media: null, n: 4, poucas: true });
});

test("FT-9: a duração de uma execução sai por papel: SUPERVISOR, WORKER e SUB-WORKER", () => {
  execucao(10, "loja-aurora-site", "supervisor");
  execucao(11, "loja-aurora-site", "worker");
  filho(10, 11);
  execucao(12, "loja-aurora-site", "sub-worker");
  filho(11, 12);
  // supervisor: registros de 10 em 10 min, de 10:00 a 10:30 = 30 min; worker: 10:05 e 10:15 = 10 min; sub-worker: 10:06 e 10:08 = 2 min
  for (const h of ["10:00", "10:10", "10:20", "10:30"]) uso(10, sp(22, h));
  for (const h of ["10:05", "10:15"]) uso(11, sp(22, h));
  for (const h of ["10:06", "10:08"]) uso(12, sp(22, h));
  orca.tarefas = [tarefa(550, [despacho(sp(22, "10:00"), [10, 11, 12], sp(22, "10:30"))])];
  const p = bloco().atual.papeis;
  expect(p.supervisor).toMatchObject({ tipico: 30, n: 1 });
  expect(p.worker).toMatchObject({ tipico: 10, n: 1 });
  expect(p["sub-worker"]).toMatchObject({ tipico: 2, n: 1 });
});

test("FT-10: a parte das dez mais caras, com onze tarefas de custo 2 000 000 x k + 100 000 (k de 1 a 11)", () => {
  // total = 2 000 000 x (1 + 2 + ... + 11) + 11 x 100 000 = 2 000 000 x 66 + 1 100 000 = 133 100 000
  // dez mais caras = total - a de k = 1 (2 100 000) = 131 000 000
  const tarefas: any[] = [];
  for (let k = 1; k <= 11; k++) {
    execucao(100 + k, "loja-aurora-site", "supervisor");
    uso(100 + k, sp(22, "10:00"), 1000 * k);
    tarefas.push(tarefa(600 + k, [despacho(sp(22, "10:00"), [100 + k], sp(22, "10:30"))]));
  }
  orca.tarefas = tarefas;
  const t = bloco().atual.top10;
  expect(t.nano).toBe(131_000_000);
  expect(t.totalNano).toBe(133_100_000);
  expect(t.fracao).toBeCloseTo(131 / 133.1, 10);
  // a lista abre as dez, da mais cara para a menos: a 611 com 2 000 000 x 11 + 100 000 = 22 100 000; a 602 com 4 100 000
  const linhas = lista("top10").linhas;
  expect(linhas).toHaveLength(10);
  expect(linhas[0]).toMatchObject({ tarefa: 611, nanoUsd: 22_100_000 });
  expect(linhas.at(-1)).toMatchObject({ tarefa: 602, nanoUsd: 4_100_000 });
});

test("FT-11: cada factory tem linha, na ordem do factories.yaml, e 'Sem factory' fica por último, mesmo sem dado", () => {
  const b = bloco();
  expect(b.porFactory.map((r: any) => [r.factory, r.nome])).toEqual([
    ["horta", "Horta"],
    ["loja-aurora", "Loja Aurora"],
    ["padaria", "Padaria"],
    ["sem-factory", "Sem factory"],
  ]);
  // sem tarefa nenhuma: a linha diz n 0 e não traz número
  expect(b.porFactory[0].tempo).toEqual({ tipico: null, p90: null, media: null, n: 0, poucas: true });
});

test("FT-12: cada número abre a lista de onde saiu, com tantas linhas quanto a quantidade diz; medida que não existe não tem lista", () => {
  quatroDaPadaria();
  const tempo = lista("tempo", { factory: "padaria" }).linhas;
  expect(tempo).toHaveLength(4); // tempo.n = 4
  expect(tempo.map((l: any) => [l.tarefa, l.minutos])).toEqual([[564, 40], [563, 30], [562, 20], [561, 10]]);
  expect(tempo[0].titulo).toBe("Cartão 564");
  expect(lista("sem-registro", { factory: "padaria" }).linhas).toHaveLength(0);
  expect(lista("medida-que-nao-existe")).toBeNull();
});
