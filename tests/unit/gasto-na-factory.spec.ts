// Gasto na factory (folha gasto-na-factory): a factory de cada execução segue a da tarefa dela, em todas as abas, e o total não muda.
// Registro, declaração, tarefas do Orca e chamadas inventados ("Loja Aurora", "Horta", "Padaria"). Nenhum arquivo real é lido.
import { appendFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { finops } from "../../src/server/metrics";
import { tmp } from "./helpers";

// as tarefas do Orca vêm desta lista: a leitura do Orca não entra no teste (quem a cobre é tarefas-do-orca.spec.ts)
const orca = vi.hoisted(() => ({ tarefas: [] as any[] }));
vi.mock("../../src/server/tarefas", async (importOriginal) => ({ ...(await importOriginal<any>()), tarefasDoOrca: () => orca.tarefas }));

const AGORA = new Date("2026-12-22T22:00:00.000Z");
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

const dia = (d: number, h = 10) => new Date(Date.UTC(2026, 11, d, h)).toISOString();
const ms = (iso: string) => Date.parse(iso);

/** Uma função nova de `factories.ts`: a falta dela é o vermelho da base, com o nome dela na mensagem. */
async function nova(nome: string): Promise<(...a: any[]) => any> {
  const mod: any = await import("../../src/server/factories");
  expect(typeof mod[nome], `src/server/factories.ts exporta ${nome}`).toBe("function");
  return mod[nome];
}
const declaradas = async () => (await import("../../src/server/factories")).lerDeclaracao().declaradas;

let db: Db;
beforeEach(() => {
  const dir = tmp();
  db = openDb(join(dir, "obs.db"));
  writeFileSync(join(dir, "factory.jsonl"), "");
  writeFileSync(join(dir, "factories.yaml"), YAML);
  vi.stubEnv("OBS_AGILE", dir);
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  orca.tarefas = [];
});
afterEach(() => vi.unstubAllEnvs());

/** Registro inventado: as linhas são gravadas de uma vez; `anexa` põe uma linha no fim (a próxima chamada já vê). */
const registro = (...linhas: string[]) => writeFileSync(join(process.env.OBS_AGILE!, "factory.jsonl"), linhas.map((l) => l + "\n").join(""));
const anexa = (linha: string) => appendFileSync(join(process.env.OBS_AGILE!, "factory.jsonl"), linha + "\n");
const epico = (chave: string, factory: string) => JSON.stringify({ tipo: "epico", chave, factory, nome: `Épico ${chave}`, objetivo: "o", pronto_quando: "p", cor: "ocre" });
const historia = (numero: number, epicoChave: string | null) => JSON.stringify({ tipo: "historia", numero, epico: epicoChave });

/** Uma execução com uma chamada de `tokens`, de 1 hora, no repositório `repo` (pasta inventada). */
function run(id: number, repo: string, ini = dia(18), tokens = 1000 * id): void {
  const fim = new Date(ms(ini) + 3_600_000).toISOString();
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, project, cwd, started_at, ended_at, outcome, mtime) VALUES (?, ?, 'claude-code', 'main', NULL, '', ?, ?, ?, 'done', ?)")
    .run(id, `r${id}`, `/home/fake/${repo}`, ini, fim, ms(fim));
  db.raw.prepare(`INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins)
    VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-sonnet-5-5', ?, 10, 0, 0, 0, 'fake.jsonl', 1, ?, '{}')`).run(`m${id}`, id, ini, tokens, ini);
}

/** Despacho do Orca: o SUPERVISOR é a 1ª execução; `inicio` null é despacho sem hora. */
const despacho = (inicio: string | null, execucoes: number[], fim: string | null = inicio) => ({ ref: `ctx-${execucoes[0]}`, latest: null, titulo: "Despacho", estado: "done", inicio, fim, motivo: null, execucoes });
/** Tarefa do Orca inventada, concluída no fim do primeiro despacho. */
const tarefa = (numero: number, despachos: any[], over: Record<string, unknown> = {}): any => ({
  numero, titulo: `Cartão ${numero}`, estado: "done", bot: "bot-a", criadaEm: despachos[0]?.inicio ?? null, atualizadaEm: despachos.at(-1)?.fim ?? null, terminadaEm: despachos.at(-1)?.fim ?? null,
  pergunta: null, espera: null, revisao: null, despachos, execucoes: [...new Set(despachos.flatMap((d) => d.execucoes))],
  marcos: { pedida: despachos[0]?.inicio ?? null, comecou: despachos[0]?.inicio ?? null, esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: despachos.at(-1)?.fim ?? null, cancelada: null }, ...over,
});
const porNumero = (m: Map<number, string>) => Object.fromEntries([...m].sort(([a], [b]) => a - b));

test("GF-1 uma execução de três tarefas: a do épico de B conta em B; a que serviu a uma tarefa de B e a uma mais nova de C conta em C; a sem tarefa conta em A", async () => {
  const seguem = await nova("seguemATarefa");
  const donas = await nova("donasPeloProjeto");
  registro(epico("EP-1", "loja-aurora"), epico("EP-2", "padaria"), historia(201, "EP-1"), historia(202, "EP-1"), historia(203, "EP-2"));
  [1, 2, 3].forEach((id) => run(id, "horta-app"));
  orca.tarefas = [tarefa(201, [despacho(dia(10), [1])]), tarefa(202, [despacho(dia(11), [2])]), tarefa(203, [despacho(dia(12), [2])])];
  const base = donas(db, await declaradas());
  expect(porNumero(base)).toEqual({ 1: "horta", 2: "horta", 3: "horta" }); // a base não muda: é a regra de hoje
  expect(porNumero(seguem(base, orca.tarefas))).toEqual({ 1: "loja-aurora", 2: "padaria", 3: "horta" });
});

test("GF-2 empate no início: vale a tarefa de número maior; despacho sem início perde para qualquer um com hora", async () => {
  const seguem = await nova("seguemATarefa");
  const donas = await nova("donasPeloProjeto");
  registro(epico("EP-1", "loja-aurora"), epico("EP-2", "padaria"), historia(301, "EP-1"), historia(305, "EP-2"), historia(310, "EP-2"));
  run(4, "horta-app");
  run(5, "horta-app");
  // 4: as tarefas 301 (B) e 305 (C) começaram no mesmo instante; 305 tem o número maior
  // 5: a 310 (C) não tem hora; a 301 (B) tem, ainda que de antes
  orca.tarefas = [
    tarefa(301, [despacho(dia(10), [4]), despacho(dia(9), [5])]),
    tarefa(305, [despacho(dia(10), [4])]),
    tarefa(310, [despacho(null, [5], null)]),
  ];
  expect(porNumero(seguem(donas(db, await declaradas()), orca.tarefas))).toEqual({ 4: "padaria", 5: "loja-aurora" });
});

test("GF-3 os WORKERS do despacho vão junto com o SUPERVISOR; o que está fora do despacho fica na base", async () => {
  const seguem = await nova("seguemATarefa");
  const donas = await nova("donasPeloProjeto");
  registro(epico("EP-1", "loja-aurora"), historia(401, "EP-1"));
  [10, 11, 12].forEach((id) => run(id, "horta-app"));
  orca.tarefas = [tarefa(401, [despacho(dia(10), [10, 11])])];
  expect(porNumero(seguem(donas(db, await declaradas()), orca.tarefas))).toEqual({ 10: "loja-aurora", 11: "loja-aurora", 12: "horta" });
});

test("GF-4 factories(), o byFactory do FinOps, sessoesDe e horasDaFactory põem as execuções no mesmo lugar; a soma das factories é o total", async () => {
  const mod: any = await import("../../src/server/factories");
  const { sessoesDe } = await import("../../src/server/recorte");
  const { horasDaFactory } = await import("../../src/server/horas");
  registro(epico("EP-1", "loja-aurora"), historia(501, "EP-1"));
  run(20, "horta-app");
  run(21, "horta-app");
  run(22, "horta-app");
  run(23, "padaria-site");
  orca.tarefas = [tarefa(501, [despacho(dia(10), [20, 21])])]; // 20 é o supervisor, 21 o worker; 22 e 23 ficam na base
  // as horas são de trabalho: um sinal (sem tokens) a cada 10 min na 1 h de cada execução da loja
  for (const id of [20, 21])
    for (let m = 10; m <= 60; m += 10)
      db.raw.prepare(`INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins)
        VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-sonnet-5-5', 0, 0, 0, 0, 0, 'fake.jsonl', 1, ?, '{}')`).run(`h${id}-${m}`, id, new Date(ms(dia(18)) + m * 60_000).toISOString(), dia(18));
  const decl = await declaradas();
  const f = mod.factories(db, "mes", AGORA, { declaradas: decl, avisos: [] });
  const execs = Object.fromEntries(f.factories.map((x: any) => [x.id, x.execucoes]));
  expect(execs).toEqual({ horta: 1, "loja-aurora": 2, padaria: 1 });
  const soma = f.factories.reduce((s: number, x: any) => s + x.execucoes, 0) + f.sem.execucoes;

  const fin = finops(db, { period: "mes", now: AGORA }, (repos) => mod.factoryDasExecucoes(db, decl, repos), new Map(decl.map((d: any) => [d.id, d.nome])));
  const porFactory = Object.fromEntries(fin.byFactory.map((x: any) => [x.key, x.metric.agents]));
  expect(porFactory).toEqual({ horta: 1, "loja-aurora": 2, padaria: 1 });
  expect(sessoesDe(db, { tipo: "factory", id: "loja-aurora" })).toEqual(new Set([20, 21]));
  expect(horasDaFactory(db, "loja-aurora", decl)).toBe(2);
  // diferença zero: o que as factories somam é o total do FinOps, em execuções e em tokens
  expect(soma).toBe(fin.total.agents);
  const tokens = f.factories.reduce((s: number, x: any) => s + (x.tokens ?? 0), 0) + (f.sem.tokens ?? 0);
  expect(tokens).toBe(fin.total.tokens.total);
});

test("GF-5 tarefa sem épico que dividiu o SUPERVISOR com outra mais nova, de outra factory, continua na dela nas abas de tarefa", async () => {
  const { tarefasDaFactory } = await import("../../src/server/recorte");
  const { quadro } = await import("../../src/server/quadro");
  const { arvore } = await import("../../src/server/agile/arvore");
  registro(epico("EP-1", "loja-aurora"), historia(601, null), historia(602, "EP-1"));
  run(30, "horta-app");
  // 601 (sem épico) e 602 (épico de Loja Aurora) têm o mesmo supervisor, 30; a 602 é a mais nova
  orca.tarefas = [tarefa(601, [despacho(dia(10), [30])]), tarefa(602, [despacho(dia(12), [30])])];
  expect(tarefasDaFactory(db, orca.tarefas, "horta").map((t: any) => t.numero)).toEqual([601]);
  expect(tarefasDaFactory(db, orca.tarefas, "loja-aurora").map((t: any) => t.numero)).toEqual([602]);
  const cartoes = quadro(db, "mes", AGORA).colunas.flatMap((c: any) => c.cartoes);
  expect(Object.fromEntries(cartoes.map((c: any) => [c.numero, c.factory]))).toEqual({ 601: "Factory Horta", 602: "Loja Aurora" });
  const historias = Object.fromEntries(arvore(db).historias.map((h: any) => [h.numero, h.factory]));
  expect(historias).toEqual({ 601: "horta", 602: "loja-aurora" });
  // desempenho: não cabe aqui. Ele lê o relógio do Orca gravado no banco (meta e memória das sessões); a parte da factory é o recorte acima.
});

test("GF-6 tarefa de épico sem-factory, feita dentro do projeto de uma factory: o gasto vai para Sem factory, em Outras pastas, e a soma fecha", async () => {
  const mod: any = await import("../../src/server/factories");
  registro(epico("EP-3", "sem-factory"), historia(701, "EP-3"));
  run(40, "horta-app");
  orca.tarefas = [tarefa(701, [despacho(dia(10), [40])])];
  const f = mod.factories(db, "mes", AGORA, { declaradas: await declaradas(), avisos: [] });
  expect(Object.fromEntries(f.factories.map((x: any) => [x.id, x.execucoes]))).toEqual({ horta: 0, "loja-aurora": 0, padaria: 0 });
  expect(f.sem.execucoes).toBe(1);
  expect(f.sem.partes).toEqual([expect.objectContaining({ nome: "Outras pastas", execucoes: 1 })]);
  expect(f.factories.reduce((s: number, x: any) => s + x.execucoes, 0) + f.sem.execucoes).toBe(1);
});

test("GF-7 borda legado e falha: sem Orca tudo sai como hoje; épico de factory não declarada cai no SUPERVISOR, como hoje", async () => {
  const mod: any = await import("../../src/server/factories");
  run(50, "horta-app");
  const decl = await declaradas();
  const semOrca = mod.factories(db, "mes", AGORA, { declaradas: decl, avisos: [] });
  expect(Object.fromEntries(semOrca.factories.map((x: any) => [x.id, x.execucoes]))).toEqual({ horta: 1, "loja-aurora": 0, padaria: 0 });
  registro(epico("EP-4", "fantasma"), historia(801, "EP-4"));
  orca.tarefas = [tarefa(801, [despacho(dia(10), [50])])];
  const comFalha = mod.factories(db, "mes", AGORA, { declaradas: decl, avisos: [] });
  expect(Object.fromEntries(comFalha.factories.map((x: any) => [x.id, x.execucoes]))).toEqual({ horta: 1, "loja-aurora": 0, padaria: 0 });
});

test("GF-8 borda tempo: a tarefa que muda de épico aparece na chamada seguinte, sem reiniciar", async () => {
  const seguem = await nova("seguemATarefa");
  const donas = await nova("donasPeloProjeto");
  const decl = await declaradas();
  registro(epico("EP-1", "loja-aurora"), historia(801, null));
  run(60, "horta-app");
  orca.tarefas = [tarefa(801, [despacho(dia(10), [60])])];
  expect(porNumero(seguem(donas(db, decl), orca.tarefas))).toEqual({ 60: "horta" });
  anexa(historia(801, "EP-1"));
  expect(porNumero(seguem(donas(db, decl), orca.tarefas))).toEqual({ 60: "loja-aurora" });
});

test("GF-9 borda entrada: uma factory que não existe não tem tarefa nenhuma, e a leitura não quebra", async () => {
  const { tarefasDaFactory } = await import("../../src/server/recorte");
  run(70, "horta-app");
  orca.tarefas = [tarefa(901, [despacho(dia(10), [70])])];
  expect(tarefasDaFactory(db, orca.tarefas, "fantasma")).toEqual([]);
});
