// Aba Agile, o trabalho de cada épico: as passagens de situação de cada história, o custo e os agentes de cada épico. `montaTrabalho` é pura; `trabalho(db)` só lê e a chama.
import type { Db } from "../db";
import { temposPorTarefa, type TempoDaTarefa } from "../desempenho";
import { callsByRun } from "../metrics";
import { now } from "../runtime";
import { tarefasDoOrca } from "../tarefas";
import { arvore, type EventoDaTarefa } from "./arvore";
import { lerRegistro, objeto } from "./registro";

/** Situação de uma passagem (B-1). Chave de dado, não de tela. */
export type EstadoDaPassagem = "planejada" | "andamento" | "esperando" | "concluida" | "cancelada";
/** [início, fim, situação], em milissegundos; `fim` é `null` só na passagem aberta (B-5). */
export type Passagem = [number, number | null, EstadoDaPassagem];
export interface EpicoDoTrabalho {
  /** soma dos preços das chamadas com preço; `null` quando nenhuma tem preço (nunca zero) */
  nanoUsd: number | null;
  /** chamadas sem preço que têm tokens: falta conta (B-8) */
  semPreco: number;
  /** execuções do épico com ao menos uma chamada (B-8) */
  agentes: number;
  prontoQuando: string;
}
export interface Trabalho {
  /** chave: o número da história, como texto */
  passagens: Record<string, Passagem[]>;
  /** chave: o número da história, como texto; só as que têm preço (B-9) */
  custos: Record<string, number>;
  /** chave: a chave do épico (EP-1) */
  epicos: Record<string, EpicoDoTrabalho>;
  /** histórias com preço que têm chamada sem preço com tokens: o custo delas é parcial */
  parciais: number[];
  /** chave: o número da história; minutos previsto e real da aba Desempenho */
  tempos: Record<string, TempoDaTarefa>;
}
export interface EntradaDoTrabalho {
  historias: { numero: number; epico: string | null }[];
  /** só eventos `status` e `made`, na ordem de `item` e `ordem` */
  eventos: EventoDaTarefa[];
  /** execuções de cada história, pelo número dela */
  execucoes: Map<number, number[]>;
  /** chamadas de cada execução, pelo id dela */
  chamadas: Map<number, { nanoUsd: number | null; noTokens: boolean }[]>;
  epicos: { chave: string; prontoQuando: string }[];
}

/** Palavra do Orca para situação (B-1). `waiting` e `needs_you` são a mesma espera. Outra palavra não entra. */
const SITUACAO = new Map<string, EstadoDaPassagem>([
  ["planned", "planejada"],
  ["in_progress", "andamento"],
  ["waiting", "esperando"],
  ["needs_you", "esperando"],
  ["done", "concluida"],
  ["canceled", "cancelada"],
]);

/** A situação que o evento grava: `status` pelo campo `to`, `made` pelo campo `status` (B-2). */
function situacaoDe(ev: EventoDaTarefa): EstadoDaPassagem | null {
  const palavra = ev.tipo === "status" ? ev.dados.to : ev.tipo === "made" ? ev.dados.status : undefined;
  return typeof palavra === "string" ? (SITUACAO.get(palavra) ?? null) : null;
}

/**
 * As passagens de uma história, na ordem dos eventos. Hora que volta vale a da anterior (B-3); situação igual à anterior não abre passagem (B-3);
 * duração zero sai (B-4). Cada passagem termina onde a próxima começa, então não há buraco (B-5).
 */
function passagensDe(eventos: EventoDaTarefa[]): Passagem[] {
  const lista: Passagem[] = [];
  let ultimo: number | null = null;
  for (const ev of eventos) {
    const estado = situacaoDe(ev);
    const em = Date.parse(ev.em);
    if (estado === null || Number.isNaN(em)) continue;
    const quando: number = ultimo === null ? em : Math.max(em, ultimo);
    ultimo = quando;
    const atual = lista.at(-1);
    if (atual !== undefined && atual[2] === estado) continue;
    if (atual !== undefined) atual[1] = quando;
    lista.push([quando, null, estado]);
  }
  return lista.filter(([ini, fim]) => fim !== ini);
}

/** Custo e agentes de um conjunto de execuções, cada uma uma vez (B-7, B-8). */
function contaDe(execucoes: Iterable<number>, chamadas: EntradaDoTrabalho["chamadas"]): Omit<EpicoDoTrabalho, "prontoQuando"> {
  let nanoUsd: number | null = null;
  let semPreco = 0;
  let agentes = 0;
  for (const id of execucoes) {
    const cs = chamadas.get(id) ?? [];
    if (cs.length > 0) agentes++;
    for (const c of cs) {
      if (c.nanoUsd !== null) nanoUsd = (nanoUsd ?? 0) + c.nanoUsd;
      else if (!c.noTokens) semPreco++;
    }
  }
  return { nanoUsd, semPreco, agentes };
}

/** A conta do trabalho, pura: as entradas vêm de fora (banco, arquivos). Sem entrada, sem passagem nem custo: nunca zero. */
export function montaTrabalho(entrada: EntradaDoTrabalho): Omit<Trabalho, "tempos"> {
  const historias = new Set(entrada.historias.map((h) => h.numero));
  const eventosPorHistoria = new Map<number, EventoDaTarefa[]>();
  for (const ev of entrada.eventos) {
    if (!historias.has(ev.numero)) continue;
    eventosPorHistoria.set(ev.numero, [...(eventosPorHistoria.get(ev.numero) ?? []), ev]);
  }
  const passagens: Trabalho["passagens"] = {};
  for (const [numero, eventos] of eventosPorHistoria) {
    const lista = passagensDe(eventos);
    if (lista.length > 0) passagens[String(numero)] = lista;
  }
  const custos: Trabalho["custos"] = {};
  const parciais: number[] = [];
  for (const h of entrada.historias) {
    const { nanoUsd, semPreco } = contaDe(entrada.execucoes.get(h.numero) ?? [], entrada.chamadas);
    if (nanoUsd === null) continue;
    custos[String(h.numero)] = nanoUsd;
    if (semPreco > 0) parciais.push(h.numero);
  }
  const epicos: Trabalho["epicos"] = {};
  for (const epico of entrada.epicos) {
    // execução de duas histórias do épico conta uma vez (B-7)
    const runs = new Set(entrada.historias.filter((h) => h.epico === epico.chave).flatMap((h) => entrada.execucoes.get(h.numero) ?? []));
    epicos[epico.chave] = { ...contaDe(runs, entrada.chamadas), prontoQuando: epico.prontoQuando };
  }
  return { passagens, custos, epicos, parciais };
}

/** Os eventos de situação, na ordem de `item` e `ordem` (B-2). Dado que não lê como objeto conta como sem situação. */
function eventosDo(db: Db): EventoDaTarefa[] {
  const linhas = db.raw.prepare("SELECT numero, tipo, em, dados FROM item_evento WHERE tipo IN ('status', 'made') ORDER BY item, ordem").all() as unknown as {
    numero: number;
    tipo: string;
    em: string;
    dados: string;
  }[];
  return linhas.map((l) => ({ numero: l.numero, tipo: l.tipo, em: l.em, dados: dadosDe(l.dados) }));
}

/** Objeto lido de um texto JSON; vazio se não for objeto ou não ler. */
function dadosDe(texto: string): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(texto);
    return objeto(v) ? v : {};
  } catch {
    return {};
  }
}

/** O trabalho de hoje, do banco (só leitura). Lê a árvore e as tarefas uma vez cada, e as chamadas numa consulta. */
export function trabalho(db: Db): Trabalho {
  const historias = arvore(db).historias.map((h) => ({ numero: h.numero, epico: h.epico }));
  const numeros = new Set(historias.map((h) => h.numero));
  const execucoes = new Map(
    tarefasDoOrca(db, now().getTime())
      .filter((t) => numeros.has(t.numero))
      .map((t): [number, number[]] => [t.numero, t.execucoes]),
  );
  const ids = [...new Set([...execucoes.values()].flat())];
  const tempos: Trabalho["tempos"] = {};
  for (const [numero, tempo] of temposPorTarefa(db, now().getTime())) if (numeros.has(numero)) tempos[String(numero)] = tempo;
  const conta = montaTrabalho({
    historias,
    eventos: eventosDo(db),
    execucoes,
    chamadas: callsByRun(db, ids),
    epicos: [...lerRegistro().epicos.values()].map((e) => ({ chave: e.chave, prontoQuando: e.prontoQuando })),
  });
  return { ...conta, tempos };
}
