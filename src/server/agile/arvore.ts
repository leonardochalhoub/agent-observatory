// Aba de épicos: a árvore que `GET /api/agile` entrega (factory, épico e história). `montaArvore` é pura; `arvore(db)` só lê e a chama.
// Situação vem do quadro (`colunaDe`); a factory da tarefa vem de `factoryDaTarefa`; pontos seguem C.3 a C.5.
import type { Db } from "../db";
import { lerFatos, type Fato } from "../desempenho";
import { etapasPorTarefa, type Etapa } from "../etapas";
import { donasDe, factoryDaTarefa, SEM_FACTORY, SEM_NOME } from "../factories";
import { colunaDe, emAndamentoDe, entradaDe, ESTADO, ordenaColunas, type Contas, type Entrada, type Estado, type IdColuna } from "../quadro";
import { lePainel, type Painel } from "../painel-arquivo";
import { now } from "../runtime";
import { tarefasDoOrca, type Tarefa } from "../tarefas";
import { comparar, type Comparacao, type Escala, type Faixas } from "../../lib/escala-pontos";
import { medidas } from "../../lib/medidas";
import { medida } from "./pontos";
import { CORES, ESCALA, lerRegistro, objeto, siglaPadrao, type PontosEscritos, type RegistroLido } from "./registro";

export interface Pontos {
  valor: number;
  origem: "medido" | "estimado";
  porque: string | null;
  etapas: { xs: number; s: number; minutos: number } | null;
  /** só quando o valor é o do dono: quando mudou e o que a Factory diria */
  mudado?: { em: string; factory: number | null };
  /** só com o valor do dono: a escala em que ele foi dado */
  escala?: Escala;
  /** só com o valor do dono: o primeiro que ele deu (não some quando muda) */
  primeiro?: { valor: number; escala: Escala } | null;
}
export interface Historia {
  numero: number;
  chave: string;
  titulo: string;
  epico: string | null;
  /** só quando vale o épico do dono: quando mudou e o épico da Factory */
  epicoMudado?: { em: string; factory: string | null };
  factory: string;
  /** null: cancelada */
  coluna: IdColuna | null;
  esperaVoce: boolean;
  bot: string;
  pontos: Pontos | null;
  comentarios: number;
  comecouEm: string | null;
  mexidaEm: string | null;
  terminadaEm: string | null;
  /** 1 = a primeira da coluna na ordem do Dashboard (a coluna inteira); `null` se cancelada ou em Revisão (B-2) */
  lugar: number | null;
  /** tem a tag Revisão: conta na árvore, fora do quadro e do backlog (B-3) */
  revisao: boolean;
  /** o mesmo estado do cartão do Dashboard; `null` se cancelada, que não tem cartão (B-4) */
  estado: Estado | null;
  /** a mesma hora que o cartão do Dashboard mostra; `null` sem cartão (B-5) */
  desde: string | null;
  /** a hora do pedido: a criação da tarefa, `null` sem ela (B-6) */
  pedidaEm: string | null;
  /** tempo medido da história pronta, em minutos: do primeiro "em andamento" até ficar pronta, com a espera junto; `null` sem começo (D5) */
  medidoMin: number | null;
  /** só com o valor do dono e o tempo medido: a faixa de cada lado e como o tempo caiu nelas */
  comparacao: Comparacao | null;
}
export interface Agile {
  factories: { id: string; nome: string; sigla: string }[];
  epicos: { chave: string; factory: string; nome: string; objetivo: string; cor: (typeof CORES)[number] }[];
  historias: Historia[];
  avisos: { tipo: "sem-registro" | "linha-ilegivel"; n?: number }[];
  /** a ordem guardada pelo dono, igual à de `/api/quadro`; sem arquivo, versão 0 e lista vazia (B-7) */
  ordem: { versao: number; lista: number[] };
  /** a medida das concluídas com tempo medido, por tamanho (o nosso valor); tamanho sem nenhuma não tem chave (D7) */
  faixas: Faixas;
}
export interface EventoDaTarefa {
  numero: number;
  tipo: string;
  em: string;
  dados: Record<string, unknown>;
}
export interface EntradaAgile {
  tarefas: Tarefa[];
  etapas: Map<number, Etapa[]>;
  fatos: Fato[];
  eventos: EventoDaTarefa[];
  registro: RegistroLido;
  declaradas: { id: string; nome: string }[];
  factoryDe: (t: Tarefa) => string;
  agora: Date;
  painel: Agile["ordem"];
  /** o que o dono escolheu no painel; sem ele, vale só o registro */
  escolhas?: Painel;
  /** quem trabalha em cada tarefa da coluna Em andamento (`emAndamentoDe`) */
  emAndamento: Contas;
}

/** O que a conta de pontos sabe de um valor: quanto e de onde vem (o porquê). */
interface Par {
  valor: number;
  porque: string | null;
}

/** Estimativa que vale: a última `estimativa` ou `revisao` da tarefa com pontos na escala (C.3). `razao` na estimativa, `motivo` na revisão. */
function estimativaDeFatos(fatos: Fato[], numero: number): Par | null {
  let melhor: { hora: number; par: Par } | null = null;
  for (const f of fatos) {
    if (f.tarefa !== numero || (f.fato !== "estimativa" && f.fato !== "revisao")) continue;
    const valor = f.pontos;
    if (typeof valor !== "number" || !ESCALA.includes(valor)) continue;
    const hora = Date.parse(f.hora);
    if (melhor !== null && !(hora >= melhor.hora)) continue;
    const porque = f.fato === "estimativa" ? f.razao : f.motivo;
    melhor = { hora, par: { valor, porque: typeof porque === "string" ? porque : null } };
  }
  return melhor?.par ?? null;
}

/**
 * Os pontos da tarefa (C.5). Concluída ou cancelada: o medido do registro, senão o medido das etapas, senão o estimado.
 * Aberta: o maior entre estimado e medido; no empate, o estimado. Sem nada, `null`: nunca zero.
 */
function pontosDaFactory(t: Tarefa, fechada: boolean, e: EntradaAgile, doRegistro: PontosEscritos | null): Pontos | null {
  const m = medida(e.etapas.get(t.numero) ?? []);
  const etapas = m === null ? null : { xs: m.xs, s: m.s, minutos: m.minutos };
  const medidoReg: Par | null = doRegistro?.origem === "medido" ? { valor: doRegistro.valor, porque: doRegistro.porque } : null;
  const medidoEtapas: Par | null = m === null ? null : { valor: m.valor, porque: null };
  const medido = medidoReg ?? medidoEtapas;
  const estimado: Par | null = estimativaDeFatos(e.fatos, t.numero) ?? (doRegistro?.origem === "estimado" ? { valor: doRegistro.valor, porque: doRegistro.porque } : null);
  let escolhido: Par | null;
  if (fechada) escolhido = medido ?? estimado;
  else if (medido !== null && estimado !== null) escolhido = estimado.valor >= medido.valor ? estimado : medido;
  else escolhido = medido ?? estimado;
  if (escolhido === null) return null;
  return { valor: escolhido.valor, origem: escolhido === medido ? "medido" : "estimado", porque: escolhido.porque, etapas };
}

/** O valor do dono vence o da Factory, com ou sem valor dela; o dela fica em `mudado.factory`. Com o do dono, leva a escala e o primeiro valor. */
function pontosDe(t: Tarefa, fechada: boolean, e: EntradaAgile, doRegistro: PontosEscritos | null): Pontos | null {
  const daFactory = pontosDaFactory(t, fechada, e, doRegistro);
  const dono = e.escolhas?.pontos.get(t.numero);
  if (dono === undefined) return daFactory;
  return {
    valor: dono.valor,
    origem: "estimado",
    porque: null,
    etapas: daFactory?.etapas ?? null,
    mudado: { em: dono.em, factory: daFactory?.valor ?? null },
    escala: dono.escala,
    primeiro: e.escolhas?.primeiros.get(t.numero) ?? null,
  };
}

/** O tempo medido de uma história pronta (D5, D6): do primeiro "em andamento" até a hora em que ficou pronta, com a espera junto. Sem começo, `null`. */
function medidoDe(t: Tarefa, pronta: boolean, comecos: Map<number, string>): number | null {
  const inicio = comecos.get(t.numero);
  if (!pronta || inicio === undefined || t.terminadaEm === null) return null;
  return (Date.parse(t.terminadaEm) - Date.parse(inicio)) / 60_000;
}

/** A faixa de cada tamanho: as prontas com tempo medido, agrupadas pelo nosso valor (C.5). Tamanho sem nenhuma não tem chave. */
function faixasDe(e: EntradaAgile, medidoPor: Map<number, number | null>): Faixas {
  const porTamanho = new Map<number, number[]>();
  for (const t of e.tarefas) {
    const medido = medidoPor.get(t.numero) ?? null;
    const nosso = pontosDaFactory(t, true, e, e.registro.historias.get(t.numero)?.pontos ?? null)?.valor;
    if (medido === null || nosso === undefined) continue;
    porTamanho.set(nosso, [...(porTamanho.get(nosso) ?? []), medido]);
  }
  const faixas: Faixas = {};
  for (const [tamanho, minutos] of porTamanho) {
    const m = medidas(minutos);
    if (m !== null) faixas[String(tamanho)] = m;
  }
  return faixas;
}

/** Quando a tarefa começou a andar: a primeira vez em `in_progress`, por `status` ou por `made` (C.6). */
const iniciou = (ev: EventoDaTarefa): boolean => (ev.tipo === "status" && ev.dados.to === "in_progress") || (ev.tipo === "made" && ev.dados.status === "in_progress");

/** Sigla de uma factory: a do registro; sem ela, `sem-factory` é AVU e as outras, as três primeiras letras. */
function siglaDe(id: string, e: EntradaAgile): string {
  return e.registro.factories.get(id)?.sigla ?? (id === SEM_FACTORY ? "AVU" : siglaPadrao(id));
}

/** Estado e hora do cartão do Dashboard (B-4, B-5), com a mesma regra de `quadro()`: sem-sinal vence a espera do GitHub, e a espera manda a hora. */
function cartaoDe(en: Entrada, conta: { semNinguem: boolean; github: number | null } | undefined): { estado: Estado; desde: string | null } {
  const andamento = en.pos.coluna === "andamento";
  const github = andamento ? (conta?.github ?? null) : null;
  const sozinha = andamento && conta?.semNinguem === true;
  return {
    estado: sozinha ? { ...ESTADO.semNinguem } : github !== null ? { ...ESTADO.github } : { ...en.pos.estado },
    desde: github !== null ? new Date(github).toISOString() : en.desde,
  };
}

/** O lugar de cada tarefa na ordem do Dashboard (B-2): por coluna, com a coluna inteira; sem período nem filtro. Cancelada e Revisão ficam fora. */
function lugaresDe(entradas: Entrada[], painel: Agile["ordem"]): Map<number, number> {
  const porColuna = new Map<IdColuna, Entrada[]>();
  for (const en of entradas) {
    const grupo = porColuna.get(en.pos.coluna) ?? [];
    grupo.push(en);
    porColuna.set(en.pos.coluna, grupo);
  }
  const lugares = new Map<number, number>();
  for (const grupo of porColuna.values()) ordenaColunas(grupo, painel.lista).forEach((en, i) => lugares.set(en.tarefa.numero, i + 1));
  return lugares;
}

function historiaDe(
  t: Tarefa,
  e: EntradaAgile,
  epicos: RegistroLido["epicos"],
  comentarios: Map<number, number>,
  comecos: Map<number, string>,
  en: Entrada | null,
  lugar: number | null,
  medidoMin: number | null,
  faixas: Faixas,
): Historia {
  const pos = en?.pos ?? null;
  const cartao = en === null ? null : cartaoDe(en, e.emAndamento.get(t.numero));
  const escrita = e.registro.historias.get(t.numero);
  const chave = escrita?.epico ?? null;
  // épico que não existe no registro não conta (a história pode ter sido lida de um registro que mudou)
  const doRegistro = chave !== null && e.registro.epicos.has(chave) ? chave : null;
  const factory = e.factoryDe(t);
  // o do dono só vale se existe e é da factory que a história tem hoje
  const escolha = e.escolhas?.epicoDaTarefa.get(t.numero);
  const dono = escolha !== undefined && epicos.get(escolha.valor)?.factory === factory ? escolha : null;
  const pontos = pontosDe(t, pos === null || pos.coluna === "concluida", e, escrita?.pontos ?? null);
  const doDono = e.escolhas?.pontos.get(t.numero);
  return {
    numero: t.numero,
    // a chave é a sigla da factory da história + "-" + número da tarefa (ex.: LAU-202)
    chave: `${siglaDe(factory, e)}-${t.numero}`,
    titulo: t.titulo,
    epico: dono?.valor ?? doRegistro,
    ...(dono === null ? {} : { epicoMudado: { em: dono.em, factory: doRegistro } }),
    factory,
    coluna: pos?.coluna ?? null,
    esperaVoce: pos?.esperaVoce ?? false,
    bot: t.bot,
    pontos,
    comentarios: comentarios.get(t.numero) ?? 0,
    comecouEm: comecos.get(t.numero) ?? null,
    mexidaEm: t.atualizadaEm,
    terminadaEm: t.terminadaEm,
    lugar,
    revisao: t.revisao !== null,
    estado: cartao?.estado ?? null,
    desde: cartao?.desde ?? null,
    pedidaEm: t.criadaEm,
    medidoMin,
    comparacao: doDono === undefined ? null : comparar(medidoMin, doDono, pontos?.mudado?.factory ?? null, faixas),
  };
}

/** Grupos da lista de histórias (C.7): andamento, esperando você, esperando, com erro, planejada, concluída; canceladas por último. */
function grupoDaHistoria(h: Historia): number {
  switch (h.coluna) {
    case "andamento":
      return 0;
    case "esperando":
      return h.esperaVoce ? 1 : 2;
    case "erro":
      return 3;
    case "planejada":
      return 4;
    case "concluida":
      return 5;
    default:
      return 6;
  }
}

/** Mais recente primeiro; sem data, por último. */
function maisRecente(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return Date.parse(b) - Date.parse(a) || 0;
}

const ordemHistorias = (a: Historia, b: Historia): number => grupoDaHistoria(a) - grupoDaHistoria(b) || maisRecente(a.mexidaEm, b.mexidaEm) || b.numero - a.numero;

/** Grupo de um épico (C.7): com andamento (ou erro), esperando, por fazer, prontos; sem nenhuma história viva, por último. */
function grupoDoEpico(hs: Historia[]): number {
  const colunas = new Set(hs.map((h) => h.coluna));
  if (colunas.has("andamento") || colunas.has("erro")) return 0;
  if (colunas.has("esperando")) return 1;
  if (colunas.has("planejada")) return 2;
  if (colunas.has("concluida")) return 3;
  return 4;
}

/** Factories com história (canceladas contam), a de mais histórias primeiro; `sem-factory` no fim (C.7, C.8). */
function factoriasDe(historias: Historia[], e: EntradaAgile): Agile["factories"] {
  const contagem = new Map<string, number>();
  for (const h of historias) contagem.set(h.factory, (contagem.get(h.factory) ?? 0) + 1);
  const nomes = new Map(e.declaradas.map((d): [string, string] => [d.id, d.nome]));
  const nomeDe = (id: string): string => (id === SEM_FACTORY ? SEM_NOME : (nomes.get(id) ?? id));
  return [...contagem]
    .sort(([a, na], [b, nb]) => Number(a === SEM_FACTORY) - Number(b === SEM_FACTORY) || nb - na || nomeDe(a).localeCompare(nomeDe(b)))
    .map(([id]) => ({ id, nome: nomeDe(id), sigla: siglaDe(id, e) }));
}

/** Épicos do registro e do painel, pelo grupo (C.7) e depois pela chave numérica. Canceladas contam para aparecer (C.8). */
function epicosDe(historias: Historia[], epicos: RegistroLido["epicos"]): Agile["epicos"] {
  const porEpico = new Map<string, Historia[]>();
  for (const h of historias) {
    if (h.epico === null) continue;
    porEpico.set(h.epico, [...(porEpico.get(h.epico) ?? []), h]);
  }
  const numeroDa = (chave: string): number => Number(chave.slice(3));
  return [...epicos.values()]
    .map((e) => ({ e, grupo: grupoDoEpico(porEpico.get(e.chave) ?? []) }))
    .sort((a, b) => a.grupo - b.grupo || numeroDa(a.e.chave) - numeroDa(b.e.chave))
    .map(({ e }) => ({ chave: e.chave, factory: e.factory, nome: e.nome, objetivo: e.objetivo, cor: CORES.find((c) => c === e.cor) ?? "ocre" }));
}

/** A árvore da aba, pura: as entradas vêm de fora (banco, arquivos, relógio). Canceladas ficam na lista com `coluna: null`. */
export function montaArvore(e: EntradaAgile): Agile {
  const comentarios = new Map<number, number>();
  const comecos = new Map<number, string>();
  for (const ev of e.eventos) {
    if (ev.tipo === "commented") comentarios.set(ev.numero, (comentarios.get(ev.numero) ?? 0) + 1);
    if (!iniciou(ev)) continue;
    const antes = comecos.get(ev.numero);
    if (antes === undefined || Date.parse(ev.em) < Date.parse(antes)) comecos.set(ev.numero, ev.em);
  }
  const entradas = e.tarefas.flatMap((t) => {
    const pos = colunaDe(t);
    return pos === null ? [] : [entradaDe(t, pos)];
  });
  const lugares = lugaresDe(entradas, e.painel);
  const porNumero = new Map(entradas.map((en) => [en.tarefa.numero, en]));
  // na mesma chave, vale o épico do dono
  const epicos = new Map([...e.registro.epicos, ...(e.escolhas?.epicos ?? [])]);
  // o tempo medido só existe nas prontas; as faixas saem dele antes das histórias
  const medidoPor = new Map(e.tarefas.map((t): [number, number | null] => [t.numero, medidoDe(t, colunaDe(t)?.coluna === "concluida", comecos)]));
  const faixas = faixasDe(e, medidoPor);
  const historias = e.tarefas
    .map((t) => historiaDe(t, e, epicos, comentarios, comecos, porNumero.get(t.numero) ?? null, lugares.get(t.numero) ?? null, medidoPor.get(t.numero) ?? null, faixas))
    .sort(ordemHistorias);
  return { factories: factoriasDe(historias, e), epicos: epicosDe(historias, epicos), historias, avisos: e.registro.avisos, ordem: e.painel, faixas };
}

/**
 * A árvore que a página de uma tarefa recebe (D8): sem o valor do dono, a história não leva o nosso (`pontos: null`).
 * Faixas, épicos e fábricas seguem como estão. Quem chama a árvore inteira (quadro, aba, totais) não passa por aqui.
 */
export function paraPaginaDaTarefa(agile: Agile): Agile {
  return { ...agile, historias: agile.historias.map((h) => (h.pontos?.mudado === undefined ? { ...h, pontos: null } : h)) };
}

/** Os eventos que a aba usa, numa leitura só. Texto de comentário não entra: só o tipo, o número, o instante e os dados de situação. */
function eventosDo(db: Db): EventoDaTarefa[] {
  const linhas = db.raw.prepare("SELECT numero, tipo, em, dados FROM item_evento WHERE tipo IN ('status', 'made', 'commented')").all() as unknown as {
    numero: number;
    tipo: string;
    em: string;
    dados: string;
  }[];
  return linhas.map((l) => ({ numero: l.numero, tipo: l.tipo, em: l.em, dados: dadosDe(l.dados) }));
}

/** Os dados de um evento. Linha com JSON que não lê não some: fica sem dados (conta como comentário ou como evento sem situação). */
function dadosDe(texto: string): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(texto);
    return objeto(v) ? v : {};
  } catch {
    return {};
  }
}

/** A árvore de hoje, do banco (só leitura). A pasta do registro e a declaração vêm do ambiente, como nas outras abas. */
export function arvore(db: Db): Agile {
  const agora = now();
  const { peloProjeto: dona, declaradas } = donasDe(db);
  const tarefas = tarefasDoOrca(db, agora.getTime());
  const painel = lePainel();
  // só as da coluna Em andamento pagam a leitura de quem trabalha (B-8)
  const andamento = tarefas.filter((t) => colunaDe(t)?.coluna === "andamento");
  return montaArvore({
    tarefas,
    etapas: etapasPorTarefa(db),
    fatos: lerFatos().fatos,
    eventos: eventosDo(db),
    registro: lerRegistro(),
    declaradas: declaradas.map((d) => ({ id: d.id, nome: d.nome })),
    factoryDe: (t) => factoryDaTarefa(t, dona),
    agora,
    painel: { versao: painel.versao, lista: painel.lista },
    escolhas: painel,
    emAndamento: emAndamentoDe(db, andamento, agora),
  });
}
