// Aba de épicos, folha agile-registro-arvore: as contas da resposta (C.5 a C.8), sobre entradas inventadas (função pura, sem banco).
// Tarefas "Cartão 101…", épicos EP-n, factories "Loja Aurora" (loja-aurora), "Horta" (horta) e "Factory Vazia" (vazia).
import { appendFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { type Agile, arvore, type EntradaAgile, type EventoDaTarefa, montaArvore, paraPaginaDaTarefa } from "../../src/server/agile/arvore";
import { openDb, type Db } from "../../src/server/db";
import type { EpicoEscrito, HistoriaEscrita, PontosEscritos, RegistroLido } from "../../src/server/agile/registro";
import type { Painel } from "../../src/server/painel-arquivo";
import type { Etapa } from "../../src/server/etapas";
import type { Fato } from "../../src/server/desempenho";
import type { Tarefa } from "../../src/server/tarefas";
import { tmp } from "./helpers";

const AGORA = new Date("2026-12-24T12:00:00Z");
const DECL = [{ id: "loja-aurora", nome: "Loja Aurora" }, { id: "horta", nome: "Horta" }, { id: "vazia", nome: "Factory Vazia" }];
const TRABALHANDO = [{ estado: "working", execucoes: [] }];
const FALHOU = [{ estado: "failed", execucoes: [] }];

const tarefa = (numero: number, over: Record<string, unknown> = {}): Tarefa =>
  ({ numero, titulo: `Cartão ${numero}`, estado: "planned", bot: "bot-a", criadaEm: "2026-12-01T10:00:00Z", atualizadaEm: "2026-12-20T10:00:00Z", terminadaEm: null, pergunta: null, espera: null, despachos: [], execucoes: [], ...over }) as unknown as Tarefa;
const etapa = (tamanho: "XS" | "S", aceita = true): Etapa =>
  ({ folha: "folha-inventada", titulo: "Etapa", tamanho, minutos: 20, aceita, inicio: "", fim: "", ciclo: 1, recusa: aceita ? null : "codigo" }) as unknown as Etapa;
const fato = (tarefaNumero: number, tipo: string, hora: string, campos: Record<string, unknown>): Fato => ({ fato: tipo, projeto: "projeto-inventado", tarefa: tarefaNumero, hora, ...campos });
const reg = (over: Partial<RegistroLido> = {}): RegistroLido => ({ epicos: new Map(), historias: new Map(), factories: new Map(), avisos: [], ...over });
const epico = (chave: string, factory = "loja-aurora"): EpicoEscrito => ({ chave, factory, nome: `Épico ${chave}`, objetivo: "Objetivo inventado", prontoQuando: "Pronto inventado", cor: "ocre" });
const historia = (numero: number, epicoChave: string | null, pontos: PontosEscritos | null = null): HistoriaEscrita => ({ numero, epico: epicoChave, pontos });
const medido = (valor: number, porque: string | null = null): PontosEscritos => ({ valor, origem: "medido", porque });
const estimado = (valor: number, porque: string | null = null): PontosEscritos => ({ valor, origem: "estimado", porque });
// D8: a árvore do Agile traz o nosso com ou sem o do dono; só a resposta da página da tarefa o esconde (`paraPaginaDaTarefa`, AR-24).
const EM_DONO = "2026-12-24T17:30:00.000Z";
const donos = (...linhas: [number, number, "fib" | "cinco" | "fib5"][]): Painel =>
  ({ versao: linhas.length, lista: [], revisao: new Map(), pontos: new Map(linhas.map(([n, valor, escala]) => [n, { valor, escala, em: EM_DONO }])), primeiros: new Map(), epicoDaTarefa: new Map(), epicos: new Map(), mudancas: [] }) as Painel;

function entrada(over: Partial<EntradaAgile> = {}): EntradaAgile {
  return { tarefas: [], etapas: new Map(), fatos: [], eventos: [], registro: reg(), declaradas: DECL, factoryDe: () => "loja-aurora", agora: AGORA, painel: { versao: 0, lista: [] }, emAndamento: new Map(), ...over };
}
const achada = (r: Agile, numero: number) => r.historias.find((h) => h.numero === numero)!;

test("AR-1 A-5: cada situação sai com a palavra da coluna do quadro; esperando você é só o needs_you", () => {
  const r = montaArvore(entrada({ registro: reg({ factories: new Map([["loja-aurora", { id: "loja-aurora", sigla: "LAU" }]]) }), tarefas: [
    tarefa(201), // planejada
    tarefa(202, { estado: "in_progress", despachos: TRABALHANDO }), // andamento
    tarefa(203, { estado: "waiting", espera: { text: "Aguarda o dono", instante: null } }), // esperando
    tarefa(204, { estado: "needs_you" }), // esperando você
    tarefa(205, { estado: "in_progress", despachos: FALHOU }), // com erro
    tarefa(206, { estado: "done", terminadaEm: "2026-12-22T10:00:00Z" }), // concluída
  ] }));
  const cols = [201, 202, 203, 204, 205, 206].map((n) => [achada(r, n).coluna, achada(r, n).esperaVoce]);
  expect(cols).toEqual([["planejada", false], ["andamento", false], ["esperando", false], ["esperando", true], ["erro", false], ["concluida", false]]);
  // a chave é a sigla da factory da história + número: loja-aurora tem sigla LAU no registro (LAU-202)
  expect(achada(r, 202)).toMatchObject({ chave: "LAU-202", bot: "bot-a", comentarios: 0 });
});

test("AR-2 C.5 concluída: o medido do registro vale antes das etapas; sem ele, as etapas; sem as duas, o estimado", () => {
  const r = montaArvore(entrada({
    tarefas: [tarefa(301, { estado: "done" }), tarefa(302, { estado: "done" }), tarefa(303, { estado: "done" }), tarefa(304, { estado: "done" })],
    etapas: new Map([[302, [etapa("S")]]]), // 1 S aceita = 2 unidades = degrau 2
    fatos: [fato(303, "estimativa", "2026-12-10T10:00:00Z", { pontos: 8, razao: "parecida com a 301", previsto_min: 60 })],
    registro: reg({ historias: new Map([[301, historia(301, null, medido(5, "pelo registro"))], [302, historia(302, null, estimado(8, "x"))]]) }),
  }));
  // 301: o registro medido (5), etapas nenhuma. 302: medido das etapas (2) vence o estimado do registro (8).
  expect(achada(r, 301).pontos).toEqual({ valor: 5, origem: "medido", porque: "pelo registro", etapas: null });
  expect(achada(r, 302).pontos).toEqual({ valor: 2, origem: "medido", porque: null, etapas: { xs: 0, s: 1, minutos: 20 } });
  expect(achada(r, 303).pontos).toEqual({ valor: 8, origem: "estimado", porque: "parecida com a 301", etapas: null });
  expect(achada(r, 304).pontos, "sem nada: sem pontos, nunca zero").toBeNull();
});

test("AR-20 (D8) sem o valor do dono, a árvore do Agile mantém o nosso: aberta, concluída e cancelada (quadro, aba e totais não mudam)", () => {
  const r = montaArvore(entrada({
    tarefas: [tarefa(351, { estado: "done" }), tarefa(352, { estado: "in_progress", despachos: TRABALHANDO }), tarefa(353, { estado: "canceled" })],
    etapas: new Map([[352, [etapa("S")]]]),
    fatos: [fato(352, "estimativa", "2026-12-10T10:00:00Z", { pontos: 8, razao: "parecida", previsto_min: 60 })],
    registro: reg({ historias: new Map([[351, historia(351, null, medido(5))], [353, historia(353, null, medido(2))]]) }),
  }));
  // 351: o medido do registro (5). 352: aberta, o estimado (8) vence a etapa S (2 unidades). 353: cancelada, o medido do registro (2). Nada de 'mudado' sem o dono.
  expect([351, 352, 353].map((n) => achada(r, n).pontos?.valor)).toEqual([5, 8, 2]);
  expect(achada(r, 351).pontos?.mudado).toBeUndefined();
});

test("AR-3 A-8 aberta: o maior entre estimado e medido; no empate, estimado", () => {
  const r = montaArvore(entrada({
    tarefas: [tarefa(311, { estado: "in_progress", despachos: TRABALHANDO }), tarefa(312, { estado: "in_progress", despachos: TRABALHANDO }), tarefa(313, { estado: "in_progress", despachos: TRABALHANDO })],
    etapas: new Map([
      [311, [etapa("S"), etapa("S"), etapa("S"), etapa("S")]], // 4 S = 8 unidades = 8 medidos
      [312, [etapa("S"), etapa("XS")]], // 3 unidades = 3 medidos
      [313, [etapa("S"), etapa("XS")]], // 3 medidos, empate com a estimativa de 3
    ]),
    fatos: [
      fato(311, "estimativa", "2026-12-10T10:00:00Z", { pontos: 5, razao: "a", previsto_min: 60 }),
      fato(312, "estimativa", "2026-12-10T10:00:00Z", { pontos: 8, razao: "b", previsto_min: 60 }),
      fato(313, "estimativa", "2026-12-10T10:00:00Z", { pontos: 3, razao: "c", previsto_min: 60 }),
    ],
  }));
  // 311: 8 medidos > 5 estimados ("medido até agora"). 312: 8 estimados > 3 medidos ("estimado"). 313: 3 = 3, estimado.
  expect(achada(r, 311).pontos).toMatchObject({ valor: 8, origem: "medido" });
  expect(achada(r, 312).pontos).toMatchObject({ valor: 8, origem: "estimado", porque: "b" });
  expect(achada(r, 313).pontos).toMatchObject({ valor: 3, origem: "estimado" });
});

test("AR-4 R-13 o estimado vem da última estimativa ou revisão com pontos na escala; sem ela, o do registro", () => {
  const r = montaArvore(entrada({
    tarefas: [tarefa(321), tarefa(322)],
    fatos: [
      fato(321, "estimativa", "2026-12-20T10:00:00Z", { pontos: 3, razao: "a", previsto_min: 60 }),
      fato(321, "revisao", "2026-12-21T10:00:00Z", { pontos: 13, motivo: "b", previsto_min: 240 }),
      fato(321, "revisao", "2026-12-22T10:00:00Z", { pontos: 4, motivo: "c", previsto_min: 240 }), // 4 não está na escala: não vale
      fato(322, "estimativa", "2026-12-20T10:00:00Z", { pontos: 8, razao: "d", previsto_min: 60 }),
    ],
    registro: reg({ historias: new Map([[321, historia(321, null, estimado(1, "antigo"))], [322, historia(322, null, estimado(5, "pelo registro"))]]) }),
  }));
  expect(achada(r, 321).pontos).toMatchObject({ valor: 13, origem: "estimado", porque: "b" });
  expect(achada(r, 322).pontos, "a estimativa do arquivo de fatos vale antes do registro").toMatchObject({ valor: 8, porque: "d" });
  const so = montaArvore(entrada({ tarefas: [tarefa(323)], registro: reg({ historias: new Map([[323, historia(323, null, estimado(5, "pelo registro"))]]) }) }));
  expect(achada(so, 323).pontos).toMatchObject({ valor: 5, origem: "estimado", porque: "pelo registro" });
});

test("AR-5 R-11 cancelada: sem coluna e sem esperaVoce, fica na lista; o medido do registro conta", () => {
  const r = montaArvore(entrada({
    tarefas: [tarefa(341, { estado: "canceled" })],
    registro: reg({ historias: new Map([[341, historia(341, "EP-1", medido(2))]]), epicos: new Map([["EP-1", epico("EP-1")]]) }),
  }));
  expect(achada(r, 341)).toMatchObject({ coluna: null, esperaVoce: false, epico: "EP-1", pontos: { valor: 2, origem: "medido" } });
});

test("AR-6 C.6 começo: a primeira vez em andamento (status ou made); fim e movimento vêm da tarefa", () => {
  const r = montaArvore(entrada({
    tarefas: [
      tarefa(351, { estado: "in_progress", despachos: TRABALHANDO, atualizadaEm: "2026-12-23T10:00:00Z", terminadaEm: null }),
      tarefa(352, { estado: "planned" }),
      tarefa(353, { estado: "in_progress", despachos: TRABALHANDO }),
    ],
    eventos: [
      { numero: 351, tipo: "status", em: "2026-12-22T14:00:00Z", dados: { to: "in_progress" } },
      { numero: 351, tipo: "made", em: "2026-12-21T09:00:00Z", dados: { status: "in_progress" } }, // a primeira (em São Paulo: 06:00 de 21/12)
      { numero: 352, tipo: "status", em: "2026-12-21T09:00:00Z", dados: { to: "done" } }, // não é começo
      { numero: 353, tipo: "status", em: "2026-12-23T08:00:00Z", dados: { to: "in_progress" } },
    ],
  }));
  expect(achada(r, 351)).toMatchObject({ comecouEm: "2026-12-21T09:00:00Z", mexidaEm: "2026-12-23T10:00:00Z", terminadaEm: null });
  expect(achada(r, 352).comecouEm).toBeNull();
  expect(achada(r, 353).comecouEm).toBe("2026-12-23T08:00:00Z");
});

test("AR-7 comentários: a quantidade de eventos commented de cada tarefa; o texto não vem", () => {
  const r = montaArvore(entrada({
    tarefas: [tarefa(361), tarefa(362), tarefa(363)],
    eventos: [
      { numero: 361, tipo: "commented", em: "2026-12-21T09:00:00Z", dados: { text: "texto que não sai" } },
      { numero: 361, tipo: "commented", em: "2026-12-21T10:00:00Z", dados: { text: "outro" } },
      { numero: 361, tipo: "commented", em: "2026-12-21T11:00:00Z", dados: { text: "mais um" } },
      { numero: 362, tipo: "commented", em: "2026-12-21T09:00:00Z", dados: {} },
      { numero: 362, tipo: "status", em: "2026-12-21T09:30:00Z", dados: { to: "done" } }, // não é comentário
    ],
  }));
  expect(achada(r, 361).comentarios).toBe(3);
  expect(achada(r, 362).comentarios).toBe(1);
  expect(achada(r, 363).comentarios).toBe(0);
  expect(JSON.stringify(r)).not.toContain("texto que não sai");
});

test("AR-8 C.7 histórias: andamento, esperando você, esperando, com erro, planejada, concluída; canceladas por último; mais recente primeiro dentro do grupo", () => {
  const r = montaArvore(entrada({ tarefas: [
    tarefa(401, { estado: "planned", atualizadaEm: "2026-12-20T10:00:00Z" }),
    tarefa(402, { estado: "done", atualizadaEm: "2026-12-21T10:00:00Z", terminadaEm: "2026-12-21T10:00:00Z" }),
    tarefa(403, { estado: "in_progress", despachos: TRABALHANDO, atualizadaEm: "2026-12-22T10:00:00Z" }),
    tarefa(404, { estado: "in_progress", despachos: TRABALHANDO, atualizadaEm: "2026-12-23T10:00:00Z" }),
    tarefa(405, { estado: "needs_you" }),
    tarefa(406, { estado: "waiting", espera: { text: "x", instante: null } }),
    tarefa(407, { estado: "in_progress", despachos: FALHOU }),
    tarefa(408, { estado: "canceled" }),
  ] }));
  expect(r.historias.map((h) => h.numero)).toEqual([404, 403, 405, 406, 407, 401, 402, 408]);
});

test("AR-9 C.7 e C.8 factories: mais histórias primeiro, Sem factory no fim, sem história não aparece; sigla do registro ou das 3 primeiras letras", () => {
  const dono: Record<number, string> = { 501: "loja-aurora", 502: "loja-aurora", 503: "loja-aurora", 504: "horta", 505: "horta", 506: "sem-factory", 507: "sem-factory", 508: "sem-factory", 509: "sem-factory" };
  const r = montaArvore(entrada({
    tarefas: Object.keys(dono).map((n) => tarefa(Number(n))),
    factoryDe: (t) => dono[t.numero]!,
    registro: reg({ factories: new Map([["loja-aurora", { id: "loja-aurora", sigla: "LAU" }]]) }),
  }));
  expect(r.factories.map((f) => f.id)).toEqual(["loja-aurora", "horta", "sem-factory"]);
  expect(r.factories.find((f) => f.id === "loja-aurora")).toEqual({ id: "loja-aurora", nome: "Loja Aurora", sigla: "LAU" });
  expect(r.factories.find((f) => f.id === "horta")?.sigla, "sem sigla no registro: três primeiras letras").toBe("HOR");
  expect(r.factories.find((f) => f.id === "sem-factory")?.sigla, "sem factory: sem sigla").toBe("");
  expect(r.factories.some((f) => f.id === "vazia"), "factory sem história não aparece").toBe(false);
  // chave: sigla da factory da história + número; sem factory, só o número; sem sigla no registro, três letras (horta: HOR)
  expect(achada(r, 501).chave).toBe("LAU-501");
  expect(achada(r, 504).chave).toBe("HOR-504");
  expect(achada(r, 506).chave).toBe("506");
});

test("AR-10 C.7 épicos: com andamento, esperando, por fazer e prontos; dentro do grupo, pela chave", () => {
  const r = montaArvore(entrada({
    tarefas: [
      tarefa(601, { estado: "planned" }), // EP-1: por fazer
      tarefa(602, { estado: "planned" }), // EP-6: por fazer
      tarefa(603, { estado: "done" }), // EP-3: pronto
      tarefa(604, { estado: "in_progress", despachos: TRABALHANDO }), // EP-2: andamento
      tarefa(605, { estado: "needs_you" }), // EP-5: esperando
    ],
    registro: reg({
      epicos: new Map(["EP-1", "EP-2", "EP-3", "EP-5", "EP-6"].map((c): [string, EpicoEscrito] => [c, epico(c)])),
      historias: new Map([[601, historia(601, "EP-1")], [602, historia(602, "EP-6")], [603, historia(603, "EP-3")], [604, historia(604, "EP-2")], [605, historia(605, "EP-5")]]),
    }),
  }));
  expect(r.epicos.map((e) => e.chave)).toEqual(["EP-2", "EP-5", "EP-1", "EP-6", "EP-3"]);
});

test("AR-11 C.8 épico só com canceladas aparece; tarefa sem épico fica sem épico e conta na factory", () => {
  const r = montaArvore(entrada({
    tarefas: [tarefa(701, { estado: "canceled" }), tarefa(702)],
    registro: reg({ epicos: new Map([["EP-7", epico("EP-7")]]), historias: new Map([[701, historia(701, "EP-7")]]) }),
  }));
  expect(r.epicos.map((e) => e.chave)).toEqual(["EP-7"]);
  expect(achada(r, 702)).toMatchObject({ epico: null, factory: "loja-aurora" });
});

test("AR-12 falha: épico que não existe vira sem épico; avisos do registro passam; sem registro, todas sem épico", () => {
  const r = montaArvore(entrada({
    tarefas: [tarefa(801)],
    registro: reg({ historias: new Map([[801, historia(801, "EP-9")]]), avisos: [{ tipo: "linha-ilegivel", n: 2 }] }),
  }));
  expect(achada(r, 801).epico).toBeNull();
  expect(r.avisos).toEqual([{ tipo: "linha-ilegivel", n: 2 }]);
  const sem = montaArvore(entrada({ tarefas: [tarefa(802)], registro: reg({ avisos: [{ tipo: "sem-registro" }] }) }));
  expect(sem.avisos).toEqual([{ tipo: "sem-registro" }]);
  expect(sem.epicos).toEqual([]);
  expect(achada(sem, 802).epico).toBeNull();
});

// ---- Item D (folha agile-muda-servidor): o valor do dono junto com o da Factory, lidos por `arvore(db)` com o painel de OBS_AGILE.
// Tarefas do Orca inventadas (mock de tarefasDoOrca); banco novo a cada teste; a Factory mede só pelo registro escrito aqui.
// EM = 14:30 de São Paulo (UTC-3) = 17:30Z do dia 24/12/2026.
const orca = vi.hoisted(() => ({ tarefas: [] as any[] }));
vi.mock("../../src/server/tarefas", async (importOriginal) => ({ ...(await importOriginal<any>()), tarefasDoOrca: () => orca.tarefas }));

const EM = "2026-12-24T17:30:00.000Z";
const YAML_D = "- id: loja-aurora\n  nome: Loja Aurora\n  resumo: As vitrines.\n  repos:\n    - loja-aurora-site\n- id: horta\n  nome: Factory Horta\n  resumo: A horta.\n  repos:\n    - horta-app\n";
let db: Db;
let dir = "";

beforeEach(() => {
  dir = tmp();
  db = openDb(join(dir, "obs.db"));
  writeFileSync(join(dir, "factories.yaml"), YAML_D);
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  vi.stubEnv("OBS_AGILE", dir);
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", dir);
  vi.stubEnv("OBS_NOW", "2026-12-24T15:00:00.000Z");
  orca.tarefas = [];
});
afterEach(() => vi.unstubAllEnvs());

/** Registro da Factory (`factory.jsonl`): a factory Loja Aurora (sigla LAU), o épico EP-7 e as linhas que vierem. */
const registro = (...linhas: string[]) => writeFileSync(join(dir, "factory.jsonl"), [JSON.stringify({ tipo: "factory", id: "loja-aurora", sigla: "LAU" }), JSON.stringify({ tipo: "epico", chave: "EP-7", factory: "loja-aurora", nome: "Aurora", objetivo: "Vitrines", pronto_quando: "No ar", cor: "terracota" }), ...linhas].map((l) => l + "\n").join(""));
/** Uma linha de história do registro: a tarefa fica no épico EP-7 (factory Loja Aurora). */
const historiaReg = (numero: number, pontos?: object) => JSON.stringify({ tipo: "historia", numero, epico: "EP-7", ...(pontos ?? {}) });
/** Acrescenta uma linha ao fim do registro, como a Factory faz depois. */
const anexaReg = (linha: string) => appendFileSync(join(dir, "factory.jsonl"), linha + "\n");
/** Linha do painel (`painel.jsonl`), com o cabeçalho de todo tipo. */
let seqD = 0;
const painel = (o: object, em = EM) => appendFileSync(join(dir, "painel.jsonl"), JSON.stringify({ v: 1, id: `00000000-0000-4000-8000-${String(++seqD).padStart(12, "0")}`, em, quem: "dono", ...o }) + "\n");
/** Tarefa do Orca inventada, planejada, sem despacho: a factory vem do épico EP-7 no registro. */
const tarefaD = (numero: number): any => ({ numero, titulo: `Cartão ${numero}`, estado: "planned", bot: "bot-a", criadaEm: "2026-12-20T10:00:00Z", atualizadaEm: "2026-12-20T10:00:00Z", terminadaEm: null, pergunta: null, espera: null, revisao: null, despachos: [], execucoes: [] });
const naArvore = (numero: number) => arvore(db).historias.find((h) => h.numero === numero)!;

test("AR-13 (D) valor do dono vence o da Factory: pontos com origem estimado, sem etapas e com 'mudado' (hora e valor da Factory)", () => {
  registro(historiaReg(601, { pontos: 3, origem: "estimado", porque: "parecida com a 599" }));
  orca.tarefas = [tarefaD(601)];
  painel({ tipo: "pontos", tarefa: 601, valor: 5, antes: 3, depois: 5 });
  // a Factory diz 3 (estimado); o dono disse 5: a tela mostra 5, e 3 fica em "Voltar ao da Factory"
  expect(naArvore(601).pontos).toEqual({ valor: 5, escala: "fib", origem: "estimado", porque: null, etapas: null, mudado: { em: EM, factory: 3 }, primeiro: { valor: 5, escala: "fib" } });
});

test("AR-14 (D) sem valor da Factory: o do dono vale mesmo assim, e 'mudado.factory' é null", () => {
  registro(historiaReg(602));
  orca.tarefas = [tarefaD(602)];
  painel({ tipo: "pontos", tarefa: 602, valor: 8, antes: null, depois: 8 });
  expect(naArvore(602).pontos).toEqual({ valor: 8, escala: "fib", origem: "estimado", porque: null, etapas: null, mudado: { em: EM, factory: null }, primeiro: { valor: 8, escala: "fib" } });
});

test("AR-15 (D) a Factory medir depois não muda o que a tela diz: o valor é o do dono, e 'mudado.factory' passa a ser o valor novo da Factory", () => {
  registro(historiaReg(601, { pontos: 3, origem: "estimado", porque: "parecida com a 599" }));
  orca.tarefas = [tarefaD(601)];
  painel({ tipo: "pontos", tarefa: 601, valor: 5, antes: 3, depois: 5 });
  // depois da mudança, a Factory mede 8: a última linha do registro é a medida (8), e o dono continua em 5
  anexaReg(JSON.stringify({ tipo: "historia", numero: 601, epico: "EP-7", pontos: 8, origem: "medido", porque: null }));
  expect(naArvore(601).pontos).toMatchObject({ valor: 5, mudado: { factory: 8 } });
});

test("AR-16 (D) valor nulo volta ao da Factory: os pontos são os dela, e a tarefa não tem 'mudado'", () => {
  registro(historiaReg(601, { pontos: 3, origem: "estimado", porque: "parecida com a 599" }));
  orca.tarefas = [tarefaD(601)];
  painel({ tipo: "pontos", tarefa: 601, valor: 5, antes: 3, depois: 5 });
  expect(naArvore(601).pontos?.mudado, "antes do voltar, a frase 'mudado por você' está").toEqual({ em: EM, factory: 3 });
  painel({ tipo: "pontos", tarefa: 601, valor: null, antes: 5, depois: 3 }, "2026-12-24T18:05:00.000Z"); // 15:05 de São Paulo
  expect(naArvore(601).pontos).toEqual({ valor: 3, origem: "estimado", porque: "parecida com a 599", etapas: null });
  expect(naArvore(601).pontos?.mudado).toBeUndefined();
});

test("AR-17 (D) épico do dono vale quando é da mesma factory da história: a história aponta para o novo, e 'epicoMudado' guarda a hora e o épico da Factory", () => {
  registro(historiaReg(601));
  orca.tarefas = [tarefaD(601)];
  painel({ tipo: "epico", chave: "EP-40", factory: "loja-aurora", nome: "Boreal pronto", objetivo: "", cor: "ardosia" });
  painel({ tipo: "epico-da-tarefa", tarefa: 601, valor: "EP-40", antes: "EP-7", depois: "EP-40" });
  // EP-40 é de Loja Aurora, a mesma factory da tarefa 601 (pelo EP-7 do registro)
  expect(naArvore(601)).toMatchObject({ epico: "EP-40", factory: "loja-aurora", epicoMudado: { em: EM, factory: "EP-7" } });
});

test("AR-18 (D) épico do dono de outra factory é ignorado: a história fica no épico do registro, sem 'epicoMudado'", () => {
  registro(historiaReg(601), historiaReg(602));
  orca.tarefas = [tarefaD(601), tarefaD(602)];
  painel({ tipo: "epico", chave: "EP-41", factory: "horta", nome: "Horta pronta", objetivo: "", cor: "oliva" });
  painel({ tipo: "epico", chave: "EP-40", factory: "loja-aurora", nome: "Boreal pronto", objetivo: "", cor: "ardosia" });
  painel({ tipo: "epico-da-tarefa", tarefa: 601, valor: "EP-41", antes: "EP-7", depois: "EP-41" });
  painel({ tipo: "epico-da-tarefa", tarefa: 602, valor: "EP-40", antes: "EP-7", depois: "EP-40" });
  // controle: o EP-40 da própria Loja Aurora vale na 602, então o teste só passa quando o do dono vale onde deve
  expect(naArvore(602).epico, "a 602 (mesma factory) recebe o do dono").toBe("EP-40");
  // EP-41 é da Horta; a tarefa 601 é da Loja Aurora: o do dono não vale
  expect(naArvore(601).epico).toBe("EP-7");
  expect(naArvore(601).epicoMudado).toBeUndefined();
});

test("AR-19 (D) épico criado no painel e sem história entra na lista da factory, depois dos que têm história", () => {
  registro(historiaReg(601));
  orca.tarefas = [tarefaD(601)];
  painel({ tipo: "epico", chave: "EP-40", factory: "loja-aurora", nome: "Boreal pronto", objetivo: "", cor: "ardosia" });
  // EP-7 tem a tarefa 601 planejada (grupo 2); EP-40 não tem história (grupo 4): o EP-40 vai para o fim
  const r = arvore(db);
  expect(r.epicos.map((e) => e.chave)).toEqual(["EP-7", "EP-40"]);
  expect(r.epicos.find((e) => e.chave === "EP-40")).toMatchObject({ factory: "loja-aurora", nome: "Boreal pronto", cor: "ardosia" });
});

// ---- Item E (escala-do-dono): o tempo medido, as faixas da escala atual e a comparação (R-5, A-5). Contas em minutos, de 08:00Z ou 10:00Z.
/** Começo de uma tarefa: o evento `status` para in_progress, como o Orca grava. */
const comeca = (n: number, em: string): EventoDaTarefa => ({ numero: n, tipo: "status", em, dados: { to: "in_progress" } });
/** Concluídas de tamanho 3 (nosso valor do registro medido 3): 08:00Z a 16:00Z = 480 min; a 18:00Z = 600; a 00:00Z do dia 23 = 960. */
const tresConcluidas = () => ({
  tarefas: [
    tarefa(361, { estado: "done", terminadaEm: "2026-12-22T16:00:00Z" }),
    tarefa(362, { estado: "done", terminadaEm: "2026-12-22T18:00:00Z" }),
    tarefa(363, { estado: "done", terminadaEm: "2026-12-23T00:00:00Z" }),
  ],
  eventos: [comeca(361, "2026-12-22T08:00:00Z"), comeca(362, "2026-12-22T08:00:00Z"), comeca(363, "2026-12-22T08:00:00Z")],
  registro: reg({ historias: new Map([[361, historia(361, null, medido(3))], [362, historia(362, null, medido(3))], [363, historia(363, null, medido(3))]]) }),
});

test("AR-21 (E, D5) tempo medido da concluída: do primeiro 'em andamento' até a hora em que ficou pronta, com a espera junto; sem começo, sem medido", () => {
  const ref = "ctx-ar21-351";
  const base = entrada({
    tarefas: [tarefa(351, { estado: "done", terminadaEm: "2026-12-22T12:30:00Z", despachos: [{ ref }] }), tarefa(352, { estado: "done", terminadaEm: "2026-12-22T12:30:00Z" })],
    // 351 começa às 10:00Z, para em espera às 11:00Z (continua contando) e fica pronta às 12:30Z: 10:00 a 12:30 = 150 min
    eventos: [comeca(351, "2026-12-22T10:00:00Z"), { numero: 351, tipo: "status", em: "2026-12-22T11:00:00Z", dados: { to: "waiting" } }, { numero: 351, tipo: "linked", em: "2026-12-22T10:01:00Z", dados: { links: [`dispatch:${ref}`] } }],
  });
  const comprovada = { ...base, contaExecucoes: new Map([[351, [{ runId: "ar21-run", despacho: ref, inicio: Date.parse("2026-12-22T10:00:00Z"), fim: Date.parse("2026-12-22T12:30:00Z"), custoUsd: null }]]]) } as EntradaAgile & { contaExecucoes: Map<number, { runId: string; despacho: string; inicio: number; fim: number; custoUsd: null }[]> };
  const r = montaArvore(comprovada);
  expect(achada(r, 351).medidoMin).toBe(150);
  expect(achada(r, 352).medidoMin, "sem começo não há medido: null, nunca zero").toBeNull();
});

test("AR-22 (E, D7) faixas da escala atual: por tamanho do nosso valor, com mediana, p90, p99, maior e n das concluídas daquele tamanho", () => {
  const r = montaArvore(entrada(tresConcluidas()));
  // 3 casos (480, 600, 960): mediana 600, maior 960, sem p90 (menos de 10 casos). Tamanho 8 sem concluída: sem faixa.
  expect(r.faixas["3"]).toMatchObject({ casos: 3, mediana: 600, maior: 960, p90: null, p99: null });
  expect(r.faixas["8"]).toBeUndefined();
});

test("AR-23 (E, A-5, R-5) comparação com o dono: seu 1 de 1 a 5 e nosso 3, com 90 min medidos: você acima (subestimou), nós abaixo (superestimamos)", () => {
  const ref = "ctx-ar23-371";
  // as três de tamanho 3 (AR-22) mais uma de 90 min (10:00Z a 11:30Z), nosso 3: 4 casos (90, 480, 600, 960), mediana 540, maior 960
  const base = tresConcluidas();
  const escolhaAntesDoFecho = donos([371, 1, "cinco"]);
  escolhaAntesDoFecho.pontos.set(371, { valor: 1, escala: "cinco", em: "2026-12-22T11:29:00Z" });
  const baseEntrada = entrada({
    tarefas: [...base.tarefas, tarefa(371, { estado: "done", terminadaEm: "2026-12-22T11:30:00Z", despachos: [{ ref }] })],
    eventos: [...base.eventos, comeca(371, "2026-12-22T10:00:00Z"), { numero: 371, tipo: "linked", em: "2026-12-22T10:01:00Z", dados: { links: [`dispatch:${ref}`] } }],
    registro: reg({ historias: new Map([...base.registro.historias, [371, historia(371, null, medido(3))]]) }),
    escolhas: escolhaAntesDoFecho,
  });
  const comprovada = { ...baseEntrada, contaExecucoes: new Map([[371, [{ runId: "ar23-run", despacho: ref, inicio: Date.parse("2026-12-22T10:00:00Z"), fim: Date.parse("2026-12-22T11:30:00Z"), custoUsd: null }]]]) } as EntradaAgile & { contaExecucoes: Map<number, { runId: string; despacho: string; inicio: number; fim: number; custoUsd: null }[]> };
  const r = montaArvore(comprovada);
  expect(achada(r, 371)).toMatchObject({ medidoMin: 90, pontos: { valor: 1, escala: "cinco", mudado: { factory: 3 } } });
  expect(achada(r, 371).comparacao).toEqual({ voce: "acima", nos: "abaixo", faixaVoce: { desde: 0, ate: 30 }, faixaNos: { desde: 540, ate: 960 } });
  expect(r.faixas["3"], "a faixa do 3 leva a de 90 min também").toMatchObject({ casos: 4, mediana: 540, maior: 960 });
  // sem o dono, não há comparação, e a das outras sai null (R-4)
  expect(achada(r, 361).comparacao).toBeNull();
});

test("AR-24 (D8, R-4) a resposta da página da tarefa não traz o nosso de história sem o valor do dono; com o do dono, traz o que a tela mostra", () => {
  const r = montaArvore(entrada({
    tarefas: [tarefa(381, { estado: "done" }), tarefa(382, { estado: "done" })],
    registro: reg({ historias: new Map([[381, historia(381, null, medido(5))], [382, historia(382, null, medido(3))]]) }),
    escolhas: donos([382, 1, "cinco"]),
  }));
  const pagina = paraPaginaDaTarefa(r);
  // 381: sem o dono, pontos null e nada do nosso no JSON (nem o 5, nem 'mudado'). 382: o do dono (1, de 1 a 5) e o nosso como 'mudado.factory' (3), que a tela mostra depois que a pessoa deu o dela.
  expect(achada(pagina, 381).pontos).toBeNull();
  expect(JSON.stringify(achada(pagina, 381)), "o JSON da história da página não tem o nosso").not.toMatch(/"valor":5|"mudado"/);
  expect(achada(pagina, 382).pontos).toMatchObject({ valor: 1, escala: "cinco", mudado: { factory: 3 } });
  // a árvore de quem chama (quadro, aba, totais, fechamento) fica como estava: 5 continua na 381, e as faixas não mudam
  expect(achada(r, 381).pontos?.valor).toBe(5);
  expect(pagina.faixas).toEqual(r.faixas);
});
