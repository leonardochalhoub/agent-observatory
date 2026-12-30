// F26 caminho-dados: o recorte (run, tarefa ou factory) que as listas usam, e o caminho de um alvo até a factory.
// Só lê o banco e o factories.yaml. Os passos e as abas saem das mesmas regras das listas: o `n` de cada aba é o `count` da lista.
import { formatDateTime, lePeriodo, periodRange } from "../lib/period";
import type { Db } from "./db";
import { donasDe, factoryDaTarefa, intervaloDoPedido, SEM_FACTORY, SEM_NOME } from "./factories";
import { alcance, contaListas } from "./metrics";
import { donoDasSessoes, execucoesDaTarefa, type Tarefa } from "./tarefas";
import { nomeDoTrace } from "./traces";

/** O alvo de um recorte ou do caminho. `trace` só vale no caminho; `run` e `trace` são a mesma árvore de sessões. */
export type Alvo = { tipo: "factory"; id: string } | { tipo: "tarefa"; numero: number } | { tipo: "run"; id: number } | { tipo: "trace"; id: number };

/** Parâmetros da URL: ausente é `undefined` ou `null`. */
export interface Partes {
  trace?: string | null;
  run?: string | null;
  tarefa?: string | null;
  factory?: string | null;
}

const DIGITOS = /^\d{1,15}$/;
const ID_DE_FACTORY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Diz se o valor não é `undefined` nem `null`. */
const presente = (v: string | null | undefined): v is string => v !== undefined && v !== null;

/**
 * O recorte da URL. Cada parâmetro presente é validado; vale o mais específico (trace, run, tarefa, factory).
 * Sem nenhum, `undefined`; algum malformado, `null` (a rota responde 400).
 */
export function lerRecorte(p: Partes): Alvo | undefined | null {
  const malformado = [p.trace, p.run, p.tarefa].some((v) => presente(v) && !DIGITOS.test(v)) || (presente(p.factory) && (p.factory.length > 64 || !ID_DE_FACTORY.test(p.factory)));
  if (malformado) return null;
  if (presente(p.trace)) return { tipo: "trace", id: Number(p.trace) };
  if (presente(p.run)) return { tipo: "run", id: Number(p.run) };
  if (presente(p.tarefa)) return { tipo: "tarefa", numero: Number(p.tarefa) };
  if (presente(p.factory)) return { tipo: "factory", id: p.factory };
  return undefined;
}

/**
 * O período do pedido, lido como `/api/runs` lê (`periodo=` ou `periodo=intervalo` com `from` e `to`). Sem `periodo`, `undefined`: a conta
 * é a histórica. Malformado, `null` (a rota responde 400).
 */
export function lerTrecho(params: URLSearchParams, agora: Date): { from: Date; to: Date } | undefined | null {
  const pedido = params.get("periodo");
  if (pedido === null) return undefined;
  if (pedido === "intervalo") {
    const dias = intervaloDoPedido(params);
    return dias === null ? null : periodRange("intervalo", agora, dias);
  }
  const periodo = lePeriodo(pedido);
  return periodo === null ? null : periodRange(periodo, agora);
}

/** As sessões que o mapa de donas põe na factory, sem a linha sintética da Fábrica. */
function sessoesDaFactoria(db: Db, dona: Map<number, string>, id: string): Set<number> {
  const sinteticas = new Set((db.raw.prepare("SELECT id FROM run WHERE kind = 'fabrica_role'").all() as { id: number }[]).map((r) => r.id));
  return new Set([...dona].filter(([sessao, f]) => f === id && !sinteticas.has(sessao)).map(([sessao]) => sessao));
}

/** As sessões do recorte, cada uma uma vez: `run` e `trace` são a árvore (alcance); tarefa, as dos despachos; factory, as que caem nela. */
export function sessoesDe(db: Db, alvo: Alvo): Set<number> {
  if (alvo.tipo === "tarefa") return new Set(execucoesDaTarefa(db, alvo.numero));
  if (alvo.tipo === "factory") return sessoesDaFactoria(db, donasDe(db).dona, alvo.id);
  return new Set(alcance(db, alvo.id));
}

/** As tarefas que a factory mostra: as cuja factory (a do épico, do último supervisor ou da spec) é esta. */
const daFactoria = <T extends Tarefa>(tarefas: T[], dona: Map<number, string>, id: string): T[] => tarefas.filter((t) => factoryDaTarefa(t, dona) === id);

/** As tarefas de uma factory, dentre `tarefas`. */
export function tarefasDaFactory<T extends Tarefa>(db: Db, tarefas: T[], factory: string): T[] {
  return daFactoria(tarefas, donasDe(db).peloProjeto, factory);
}

/** Cada tarefa com a factory dela (`factoryDaTarefa`, a mesma regra do filtro `?factory=`). */
export function tarefasComFactory<T extends Tarefa>(db: Db, tarefas: T[]): (T & { factory: string })[] {
  const base = donasDe(db).peloProjeto;
  return tarefas.map((t) => ({ ...t, factory: factoryDaTarefa(t, base) }));
}

/** Início de uma execução na hora de São Paulo: "das 11:05" no dia de hoje, "de 21/12 às 21:10" em outro; sem início, "sem horário registrado". */
function rotuloDaExecucao(db: Db, id: number, agora: Date): string {
  const linha = db.raw.prepare("SELECT started_at FROM run WHERE id = ?").get(id) as { started_at: string | null } | undefined;
  const inicio = linha?.started_at ? new Date(linha.started_at) : undefined;
  if (inicio === undefined || Number.isNaN(inicio.getTime())) return "sem horário registrado";
  const [dia = "", hora = ""] = formatDateTime(inicio).split(" ");
  const [hoje = ""] = formatDateTime(agora).split(" ");
  return dia === hoje ? `das ${hora.slice(0, 5)}` : `de ${dia.slice(0, 5)} às ${hora.slice(0, 5)}`;
}

export interface Passo {
  tipo: "factory" | "tarefa" | "execucao" | "trace";
  nome: string;
  href: string | null;
}
/** Uma aba: aonde a lista leva, quantas linhas ela mostra e quem a recorta. */
export interface Aba {
  href: string;
  n: number;
  por: string;
}
export interface Caminho {
  passos: Passo[];
  abas: { tarefas: Aba; execucoes: Aba; traces: Aba };
}

/**
 * Caminho de um alvo até a factory, com as três abas. Alvo que o banco não conhece: `undefined`.
 * A tarefa de uma execução é a do dono (`donoDasSessoes`, a mesma da lista e da página); sem supervisor, "Sem tarefa registrada".
 * `trecho`: o período da lista; só a conta da aba Execuções o usa (a de Traces e Tarefas segue histórica).
 */
export function caminho(db: Db, alvo: Alvo, agora: Date, trecho?: { from: Date; to: Date }): Caminho | undefined {
  const { peloProjeto: base, dona, declaradas, tarefas } = donasDe(db);
  const nomes = new Map<string, string>([[SEM_FACTORY, SEM_NOME], ...declaradas.map((d): [string, string] => [d.id, d.nome])]);
  /** Nome da factory, ou o próprio id se não houver nome. */
  const nomeDe = (f: string): string => nomes.get(f) ?? f;

  let factory: string;
  let tarefa: Tarefa | undefined;
  let sessao: number | undefined;
  let execucao: number | undefined;
  if (alvo.tipo === "factory") {
    if (!nomes.has(alvo.id)) return undefined;
    factory = alvo.id;
  } else if (alvo.tipo === "tarefa") {
    tarefa = tarefas.find((t) => t.numero === alvo.numero);
    if (tarefa === undefined) return undefined;
    factory = factoryDaTarefa(tarefa, base);
  } else {
    const existe = db.raw.prepare("SELECT 1 FROM run WHERE id = ? AND kind != 'fabrica_role'").get(alvo.id) !== undefined;
    if (!existe) return undefined;
    sessao = alvo.id;
    const dono = donoDasSessoes(db)(alvo.id);
    const doDono = dono.tarefa;
    execucao = dono.execucao;
    tarefa = doDono === null ? undefined : tarefas.find((t) => t.numero === doDono.numero);
    factory = tarefa ? factoryDaTarefa(tarefa, base) : (dona.get(execucao) ?? SEM_FACTORY);
  }

  const passos: Passo[] = [{ tipo: "factory", nome: nomeDe(factory), href: `/factories/${factory}` }];
  if (tarefa !== undefined) passos.push({ tipo: "tarefa", nome: tarefa.titulo, href: `/tarefas/${tarefa.numero}` });
  else if (execucao !== undefined) passos.push({ tipo: "tarefa", nome: "Sem tarefa registrada", href: null });
  const rotulo = execucao === undefined ? "" : rotuloDaExecucao(db, execucao, agora);
  if (execucao !== undefined) {
    passos.push({ tipo: "execucao", nome: rotulo, href: `/?run=${execucao}` });
    // o trace entra quando o alvo é um trace, ou quando o alvo é uma sessão que não é a execução dela
    if (sessao !== undefined && (alvo.tipo === "trace" || sessao !== execucao)) passos.push({ tipo: "trace", nome: nomeDoTrace(db, sessao), href: `/traces/${sessao}` });
  }

  const porFactory = nomeDe(factory);
  const abaTarefas: Aba = { href: `/tarefas?factory=${factory}`, n: daFactoria(tarefas, base, factory).length, por: porFactory };
  // execuções: as da tarefa; sem tarefa, as da factory; o período (se pedido) é o da lista
  const abaExecucoes: Aba =
    tarefa !== undefined
      ? { href: `/execucoes?tarefa=${tarefa.numero}`, n: contaListas(db, new Set(tarefa.execucoes), trecho).execucoes, por: `Tarefa ${tarefa.titulo}` }
      : { href: `/execucoes?factory=${factory}`, n: contaListas(db, sessoesDaFactoria(db, dona, factory), trecho).execucoes, por: porFactory };
  // traces: os da execução; sem execução, os da tarefa ou os da factory
  const abaTraces: Aba =
    execucao !== undefined
      ? { href: `/traces?run=${execucao}`, n: contaListas(db, new Set(alcance(db, execucao))).traces, por: `Execução ${rotulo}` }
      : tarefa !== undefined
        ? { href: `/traces?tarefa=${tarefa.numero}`, n: contaListas(db, new Set(tarefa.execucoes)).traces, por: `Tarefa ${tarefa.titulo}` }
        : { href: `/traces?factory=${factory}`, n: contaListas(db, sessoesDaFactoria(db, dona, factory)).traces, por: porFactory };

  return { passos, abas: { tarefas: abaTarefas, execucoes: abaExecucoes, traces: abaTraces } };
}
