// Factory nas listas (folha factory-nas-listas): a factory de cada tarefa, a conta guardada, o recorte do /api/tarefas,
// o caminho e a faixa. Registro, specs, declaração, tarefas do Orca e execuções inventados ("Loja Aurora", "Factory Horta",
// "Factory Padaria"). Nenhum arquivo real é lido: as pastas de registro, de specs e de desempenho apontam para pastas temporárias.
import { appendFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { contaListas } from "../../src/server/metrics";
import { tmp } from "./helpers";
import { gravaSpec, specTexto } from "./spec-fixture";

// as tarefas do Orca vêm desta lista: a leitura do Orca não entra no teste (quem a cobre é tarefas-do-orca.spec.ts)
const orca = vi.hoisted(() => ({ tarefas: [] as any[] }));
vi.mock("../../src/server/tarefas", async (importOriginal) => ({ ...(await importOriginal<any>()), tarefasDoOrca: () => orca.tarefas }));

const AGORA = new Date("2026-12-22T22:00:00.000Z"); // terça-feira, 19h em São Paulo; a semana é a de 21/12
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

// módulos carregados sob demanda: um símbolo que falta é um vermelho com o nome dele, e o arquivo inteiro segue
const MODULOS = {
  factories: () => import("../../src/server/factories"),
  recorte: () => import("../../src/server/recorte"),
  quadro: () => import("../../src/server/quadro"),
  faixa: () => import("../../src/server/faixa"),
} as const;
async function nova(modulo: keyof typeof MODULOS, nome: string): Promise<any> {
  let mod: any;
  try {
    mod = await MODULOS[modulo]();
  } catch (erro) {
    throw new Error(`src/server/${modulo}.ts não carrega: ${(erro as Error).message.split("\n")[0]}`);
  }
  expect(typeof mod[nome], `src/server/${modulo}.ts exporta ${nome}`).toBe("function");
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
  vi.stubEnv("FACTORY_SPECS_DIR", join(tmp(), "specs")); // sem specs reais: só as que o teste grava
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", tmp());
  orca.tarefas = [];
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

/** Registro inventado: as linhas são gravadas de uma vez. */
const registro = (...linhas: string[]) => writeFileSync(join(process.env.OBS_AGILE!, "factory.jsonl"), linhas.map((l) => l + "\n").join(""));
const epico = (chave: string, factory: string) => JSON.stringify({ tipo: "epico", chave, factory, nome: `Épico ${chave}`, objetivo: "o", pronto_quando: "p", cor: "ocre" });
const historia = (numero: number, epicoChave: string | null) => JSON.stringify({ tipo: "historia", numero, epico: epicoChave });
/** Spec registrada inventada: a ficha diz a factory (o nome, como na spec real). */
const spec = (numero: number, factory: string) => gravaSpec(process.env.FACTORY_SPECS_DIR!, numero, 1, specTexto({ tarefa: numero, factory }));

/** Uma execução com uma chamada de 1 hora no repositório `repo` (pasta inventada). */
function run(id: number, repo: string, ini = dia(18), tokens = 1000 * id): void {
  const fim = new Date(Date.parse(ini) + 3_600_000).toISOString();
  db.raw
    .prepare("INSERT INTO run (id, external_id, source, kind, role, project, cwd, started_at, ended_at, outcome, mtime) VALUES (?, ?, 'claude-code', 'main', NULL, '', ?, ?, ?, 'done', ?)")
    .run(id, `r${id}`, `/home/fake/${repo}`, ini, fim, Date.parse(fim));
  db.raw
    .prepare(`INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins)
    VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-sonnet-5-5', ?, 10, 0, 0, 0, 'fake.jsonl', 1, ?, '{}')`)
    .run(`m${id}`, id, ini, tokens, ini);
}

/** Despacho do Orca: o SUPERVISOR é a 1ª execução. */
const despacho = (inicio: string | null, execucoes: number[], fim: string | null = inicio) => ({ ref: `ctx-${execucoes[0]}`, latest: null, titulo: "Despacho", estado: "done", inicio, fim, motivo: null, execucoes });
/** Tarefa do Orca inventada; `over` troca os campos (estado, datas). */
const tarefa = (numero: number, despachos: any[], over: Record<string, unknown> = {}): any => ({
  numero, titulo: `Cartão ${numero}`, estado: "done", bot: "bot-a", criadaEm: despachos[0]?.inicio ?? null, atualizadaEm: despachos.at(-1)?.fim ?? null, terminadaEm: despachos.at(-1)?.fim ?? null,
  pergunta: null, espera: null, despachos, execucoes: [...new Set(despachos.flatMap((d) => d.execucoes))], ...over,
});
const porNumero = (m: Map<number, string>) => Object.fromEntries([...m].sort(([a], [b]) => a - b));

test("FL-1 donasDe: a base pelo projeto, a factory de cada execução (a mesma de factoryDasExecucoes) e as tarefas, numa conta só", async () => {
  const donasDe = await nova("factories", "donasDe");
  const factoryDasExecucoes = await nova("factories", "factoryDasExecucoes");
  registro(epico("EP-1", "loja-aurora"), historia(801, "EP-1"));
  run(1, "horta-app");
  run(2, "padaria-site");
  orca.tarefas = [tarefa(801, [despacho(dia(10), [1])])];
  const contas = donasDe(db);
  // a execução 1 é do repositório da Factory Horta, mas a tarefa 801 tem épico da Loja Aurora: vale a tarefa; a 2 segue o próprio repositório
  expect(porNumero(contas.peloProjeto)).toEqual({ 1: "horta", 2: "padaria" });
  expect(porNumero(contas.dona)).toEqual({ 1: "loja-aurora", 2: "padaria" });
  expect(porNumero(factoryDasExecucoes(db, contas.declaradas))).toEqual(porNumero(contas.dona));
  expect(contas.tarefas.map((t: any) => t.numero)).toEqual([801]); // 1 tarefa lida
});

test("FL-2 donasDe guarda a conta: sem mudança, a mesma; com uma execução nova, refaz", async () => {
  const donasDe = await nova("factories", "donasDe");
  run(1, "horta-app");
  const primeira = donasDe(db);
  expect(donasDe(db), "nada mudou: a mesma conta, sem refazer").toBe(primeira);
  run(2, "padaria-site"); // a maior id de run muda de 1 para 2: a chave muda
  const depois = donasDe(db);
  expect(depois).not.toBe(primeira);
  expect(porNumero(depois.peloProjeto)).toEqual({ 1: "horta", 2: "padaria" }); // 1 de horta-app, 2 de padaria-site
});

test("FL-3 a conta vale 10 s do relógio real, mesmo com OBS_NOW fixo; a troca de épico aparece aos 10 s", async () => {
  const donasDe = await nova("factories", "donasDe");
  vi.stubEnv("OBS_NOW", "2026-12-22T22:00:00.000Z");
  vi.useFakeTimers({ toFake: ["Date"] });
  const t0 = Date.parse("2026-12-24T10:00:00.000Z");
  vi.setSystemTime(t0);
  run(1, "horta-app");
  registro(epico("EP-1", "loja-aurora"), historia(802, "EP-1"));
  const primeira = donasDe(db);
  expect(porNumero(primeira.dona)).toEqual({ 1: "horta" }); // a tarefa 802 ainda não existe no Orca
  orca.tarefas = [tarefa(802, [despacho(dia(10), [1])])];
  vi.setSystemTime(t0 + 9_999); // 9,999 s: ainda vale a conta de antes
  expect(donasDe(db)).toBe(primeira);
  vi.setSystemTime(t0 + 10_000); // 10 s: refaz, e a execução 1 passa à Loja Aurora pela tarefa 802
  const depois = donasDe(db);
  expect(depois).not.toBe(primeira);
  expect(porNumero(depois.dona)).toEqual({ 1: "loja-aurora" });
});

test("FL-4 tarefa sem épico: a planejada com spec vale a factory da spec; quando alguém começa, vale a de quem trabalhou", async () => {
  const factoryDaTarefa = await nova("factories", "factoryDaTarefa");
  const base = new Map<number, string>([[11, "horta"]]);
  spec(701, "Loja Aurora");
  spec(702, "Loja Aurora");
  // 701 sem execução: a spec diz Loja Aurora, e a Loja Aurora é a declarada com esse nome
  expect(factoryDaTarefa(tarefa(701, []), base)).toBe("loja-aurora");
  // 702 tem a mesma spec, mas a execução 11 (de horta) já trabalhou nela: vale quem trabalhou
  expect(factoryDaTarefa(tarefa(702, [despacho(dia(12), [11])]), base)).toBe("horta");
});

test("FL-5 épico sem-factory fica em sem-factory, a spec não passa por cima; spec de factory não declarada e tarefa sem nada dão sem-factory", async () => {
  const factoryDaTarefa = await nova("factories", "factoryDaTarefa");
  registro(epico("EP-3", "sem-factory"), historia(703, "EP-3"));
  spec(703, "Loja Aurora");
  spec(704, "Agenda Sol"); // "Agenda Sol" não está no factories.yaml
  expect(factoryDaTarefa(tarefa(703, []), new Map()), "épico sem-factory vence a spec").toBe("sem-factory");
  expect(factoryDaTarefa(tarefa(704, []), new Map()), "spec de factory não declarada").toBe("sem-factory");
  expect(factoryDaTarefa(tarefa(705, []), new Map()), "sem spec, sem épico, sem execução").toBe("sem-factory");
});

test("FL-6 /api/tarefas leva a factory de cada linha, e a soma das linhas é o total da lista", async () => {
  const tarefasComFactory = await nova("recorte", "tarefasComFactory");
  spec(706, "Loja Aurora");
  run(12, "horta-app");
  const lista = [tarefa(706, []), tarefa(707, [despacho(dia(10), [12])]), tarefa(708, [])];
  // 706: spec Loja Aurora; 707: supervisor 12 é de horta-app; 708: sem spec, sem épico, sem execução
  expect(tarefasComFactory(db, lista).map((t: any) => [t.numero, t.factory])).toEqual([
    [706, "loja-aurora"],
    [707, "horta"],
    [708, "sem-factory"],
  ]); // 1 + 1 + 1 = 3 tarefas, uma factory cada
});

test("FL-7 /api/caminho de uma tarefa planejada com spec: o passo da factory é o da spec, e a aba de tarefas conta a tarefa dela", async () => {
  const caminho = await nova("recorte", "caminho");
  spec(709, "Loja Aurora");
  orca.tarefas = [tarefa(709, [])];
  const r = caminho(db, { tipo: "tarefa", numero: 709 }, AGORA);
  expect(r.passos[0]).toEqual({ tipo: "factory", nome: "Loja Aurora", href: "/factories/loja-aurora" });
  expect(r.abas.tarefas).toMatchObject({ href: "/tarefas?factory=loja-aurora", n: 1 }); // a 709 é a única tarefa da Loja Aurora
});

test("FL-8 quadro.porFactory: cada factory com total, canceladas, concluidasFora e concluidasAntes; a soma fecha nos totais do quadro", async () => {
  const quadro = await nova("quadro", "quadro");
  registro(epico("EP-1", "loja-aurora"), historia(601, "EP-1"));
  run(21, "horta-app");
  run(22, "padaria-site");
  run(23, "horta-app");
  run(24, "horta-app");
  orca.tarefas = [
    tarefa(601, [despacho(dia(20), [21], dia(22))], { estado: "done" }), // épico da Loja Aurora, mesmo com a execução do repositório da Horta; concluída dia 22
    tarefa(602, [despacho(dia(20), [22])], { estado: "canceled" }), // Padaria, cancelada
    tarefa(603, [], { estado: "planned" }), // sem épico, sem execução, sem spec: sem factory
    tarefa(604, [despacho(dia(1), [23], dia(1))], { estado: "done" }), // Horta, concluída dia 1: fora da semana
    tarefa(605, [despacho(dia(21), [24], dia(22, 11))], { estado: "done" }), // Horta, concluída dia 22
  ];
  const q = quadro(db, "semana", AGORA);
  expect(q.porFactory).toEqual({
    horta: { total: 2, canceladas: 0, concluidasFora: 1, concluidasAntes: 0 }, // 604 e 605
    "loja-aurora": { total: 1, canceladas: 0, concluidasFora: 0, concluidasAntes: 0 }, // 601
    padaria: { total: 1, canceladas: 1, concluidasFora: 0, concluidasAntes: 0 }, // 602
    "sem-factory": { total: 1, canceladas: 0, concluidasFora: 0, concluidasAntes: 0 }, // 603
  });
  // somas: total 2 + 1 + 1 + 1 = 5; canceladas 1; concluidasFora 1; concluidasAntes 0 (a 604 é de 1º de dezembro, antes do trecho anterior)
  expect(q.total).toBe(5);
  expect(q.canceladas).toBe(1);
  expect(q.concluidasFora).toBe(1);
});

test("FL-9 faixa: cada factory declarada e sem-factory têm lista, mesmo vazias; as tarefas somam o total; sem agente, ninguém trabalha", async () => {
  const faixa = await nova("faixa", "faixa");
  spec(710, "Loja Aurora");
  run(31, "horta-app");
  orca.tarefas = [tarefa(710, []), tarefa(711, [despacho(dia(10), [31])])];
  const r = faixa(db, AGORA);
  expect(Object.keys(r.listas).sort()).toEqual(["horta", "loja-aurora", "padaria", "sem-factory"]);
  expect(r.listas["loja-aurora"]).toEqual({ tarefas: 1, execucoes: 0, traces: 0 }); // 710: só a spec
  expect(r.listas.horta).toEqual({ tarefas: 1, execucoes: 1, traces: contaListas(db, new Set([31])).traces }); // 711 com a execução 31
  expect(r.listas.padaria).toEqual({ tarefas: 0, execucoes: 0, traces: 0 });
  expect(r.listas["sem-factory"]).toEqual({ tarefas: 0, execucoes: 0, traces: 0 });
  // 1 + 1 = 2 tarefas, o total da lista do Orca
  expect(Object.values(r.listas).reduce((s: number, l: any) => s + l.tarefas, 0)).toBe(orca.tarefas.length);
  expect(r.trabalhando).toEqual([]); // a execução 31 terminou ('done'): ninguém trabalha agora
});
