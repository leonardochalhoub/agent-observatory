// Aba de épicos, folha agile-registro-arvore: as contas da resposta (C.5 a C.8), sobre entradas inventadas (função pura, sem banco).
// Tarefas "Cartão 101…", épicos EP-n, factories "Loja Aurora" (loja-aurora), "Horta" (horta) e "Factory Vazia" (vazia).
import { expect, test } from "vitest";
import { type Agile, type EntradaAgile, montaArvore } from "../../src/server/agile/arvore";
import type { EpicoEscrito, HistoriaEscrita, PontosEscritos, RegistroLido } from "../../src/server/agile/registro";
import type { Etapa } from "../../src/server/etapas";
import type { Fato } from "../../src/server/desempenho";
import type { Tarefa } from "../../src/server/tarefas";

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
  expect(r.factories.find((f) => f.id === "sem-factory")?.sigla).toBe("AVU");
  expect(r.factories.some((f) => f.id === "vazia"), "factory sem história não aparece").toBe(false);
  // chave: sigla da factory da história + número; sem-factory é AVU; sem sigla no registro, três letras (horta: HOR)
  expect(achada(r, 501).chave).toBe("LAU-501");
  expect(achada(r, 504).chave).toBe("HOR-504");
  expect(achada(r, 506).chave).toBe("AVU-506");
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
