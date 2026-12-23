// F26 caminho-dados: o recorte (run, tarefa ou factory) que as listas usam, e o caminho de um alvo até a factory.
// Só lê o banco e o factories.yaml. Os passos e as abas saem das mesmas regras das listas: o `n` de cada aba é o `count` da lista.
import { formatDateTime } from "../lib/period";
import type { Db } from "./db";
import { factoryDasExecucoes, factoryDaTarefa, lerDeclaracao, SEM_FACTORY, SEM_NOME } from "./factories";
import { alcance, contaListas } from "./metrics";
import { execucoesDaTarefa, tarefasDoOrca, type Tarefa } from "./tarefas";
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

/** As sessões que o mapa de donas põe na factory, sem a linha sintética da Fábrica. */
function sessoesDaFactoria(db: Db, dona: Map<number, string>, id: string): Set<number> {
  const sinteticas = new Set((db.raw.prepare("SELECT id FROM run WHERE kind = 'fabrica_role'").all() as { id: number }[]).map((r) => r.id));
  return new Set([...dona].filter(([sessao, f]) => f === id && !sinteticas.has(sessao)).map(([sessao]) => sessao));
}

/** As sessões do recorte, cada uma uma vez: `run` e `trace` são a árvore (alcance); tarefa, as dos despachos; factory, as que caem nela. */
export function sessoesDe(db: Db, alvo: Alvo): Set<number> {
  if (alvo.tipo === "tarefa") return new Set(execucoesDaTarefa(db, alvo.numero));
  if (alvo.tipo === "factory") return sessoesDaFactoria(db, factoryDasExecucoes(db, lerDeclaracao().declaradas), alvo.id);
  return new Set(alcance(db, alvo.id));
}

/** As tarefas que a factory mostra: as cuja factory (a do último supervisor) é esta. */
const daFactoria = <T extends Tarefa>(tarefas: T[], dona: Map<number, string>, id: string): T[] => tarefas.filter((t) => factoryDaTarefa(t, dona) === id);

/** As tarefas de uma factory, dentre `tarefas`. */
export function tarefasDaFactory<T extends Tarefa>(db: Db, tarefas: T[], factory: string): T[] {
  return daFactoria(tarefas, factoryDasExecucoes(db, lerDeclaracao().declaradas), factory);
}

/** Tarefa de cada supervisor despachado: a do despacho mais novo que o chamou (`execucoes[0]` é o supervisor). */
function tarefaDoSupervisor(tarefas: Tarefa[]): Map<number, Tarefa> {
  const achada = new Map<number, { tarefa: Tarefa; inicio: number }>();
  for (const t of tarefas)
    for (const d of t.despachos) {
      const supervisor = d.execucoes[0];
      if (supervisor === undefined) continue;
      const inicio = d.inicio === null ? NaN : Date.parse(d.inicio);
      const atual = achada.get(supervisor);
      if (!atual || (!Number.isNaN(inicio) && (Number.isNaN(atual.inicio) || inicio > atual.inicio))) achada.set(supervisor, { tarefa: t, inicio });
    }
  return new Map([...achada].map(([supervisor, v]): [number, Tarefa] => [supervisor, v.tarefa]));
}

/** Quem chamou cada sessão (spawn ou participated), na ordem da tabela: uma leitura da tabela de arestas. */
function quemChamou(db: Db): Map<number, number[]> {
  const mapa = new Map<number, number[]>();
  for (const e of db.raw.prepare("SELECT from_id, to_id FROM edge WHERE kind IN ('participated', 'spawn') AND from_id != to_id ORDER BY rowid").all() as { from_id: number; to_id: number }[]) {
    const lista = mapa.get(e.to_id);
    if (lista) lista.push(e.from_id);
    else mapa.set(e.to_id, [e.from_id]);
  }
  return mapa;
}

/**
 * Execução de uma sessão: o supervisor despachado mais próximo, subindo por quem a chamou (em largura). Sem nenhum,
 * a sessão do topo da cadeia, a 1ª que ninguém chamou.
 */
function execucaoDe(id: number, chamadores: Map<number, number[]>, supervisores: Set<number>): number {
  const vistos = new Set<number>([id]);
  const fila: number[] = [id];
  for (const atual of fila) {
    if (supervisores.has(atual)) return atual;
    for (const quem of chamadores.get(atual) ?? [])
      if (!vistos.has(quem)) {
        vistos.add(quem);
        fila.push(quem);
      }
  }
  let topo = id;
  const subiu = new Set<number>([id]);
  for (let quem = chamadores.get(topo)?.[0]; quem !== undefined && !subiu.has(quem); quem = chamadores.get(topo)?.[0]) {
    subiu.add(quem);
    topo = quem;
  }
  return topo;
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
 * A tarefa de uma execução é a do despacho mais novo do supervisor; sem supervisor, "Sem tarefa registrada".
 */
export function caminho(db: Db, alvo: Alvo, agora: Date): Caminho | undefined {
  const declaradas = lerDeclaracao().declaradas;
  const nomes = new Map<string, string>([[SEM_FACTORY, SEM_NOME], ...declaradas.map((d): [string, string] => [d.id, d.nome])]);
  const nomeDe = (f: string): string => nomes.get(f) ?? f;
  const dona = factoryDasExecucoes(db, declaradas);
  const tarefas = tarefasDoOrca(db);
  const supervisores = tarefaDoSupervisor(tarefas);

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
    factory = factoryDaTarefa(tarefa, dona);
  } else {
    const existe = db.raw.prepare("SELECT 1 FROM run WHERE id = ? AND kind != 'fabrica_role'").get(alvo.id) !== undefined;
    if (!existe) return undefined;
    sessao = alvo.id;
    execucao = execucaoDe(alvo.id, quemChamou(db), new Set(supervisores.keys()));
    tarefa = supervisores.get(execucao);
    factory = tarefa ? factoryDaTarefa(tarefa, dona) : (dona.get(execucao) ?? SEM_FACTORY);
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
  const abaTarefas: Aba = { href: `/tarefas?factory=${factory}`, n: daFactoria(tarefas, dona, factory).length, por: porFactory };
  // execuções: as da tarefa; sem tarefa, as da factory
  const abaExecucoes: Aba =
    tarefa !== undefined
      ? { href: `/execucoes?tarefa=${tarefa.numero}`, n: contaListas(db, new Set(tarefa.execucoes)).execucoes, por: `Tarefa ${tarefa.titulo}` }
      : { href: `/execucoes?factory=${factory}`, n: contaListas(db, sessoesDaFactoria(db, dona, factory)).execucoes, por: porFactory };
  // traces: os da execução; sem execução, os da tarefa ou os da factory
  const abaTraces: Aba =
    execucao !== undefined
      ? { href: `/traces?run=${execucao}`, n: contaListas(db, new Set(alcance(db, execucao))).traces, por: `Execução ${rotulo}` }
      : tarefa !== undefined
        ? { href: `/traces?tarefa=${tarefa.numero}`, n: contaListas(db, new Set(tarefa.execucoes)).traces, por: `Tarefa ${tarefa.titulo}` }
        : { href: `/traces?factory=${factory}`, n: contaListas(db, sessoesDaFactoria(db, dona, factory)).traces, por: porFactory };

  return { passos, abas: { tarefas: abaTarefas, execucoes: abaExecucoes, traces: abaTraces } };
}
