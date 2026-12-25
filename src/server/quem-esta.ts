// F-quem agora-sempre-fala: sem passo gravado, quem está com a tarefa e desde quando, pela mesma conta do quadro.
// `escolhe` é pura (a ordem do quadro); as horas saem do banco (`run`) e dos despachos do Orca. Só lê.
import type { Db } from "./db";
import { clock } from "./metrics";
import { quemEstaDe, vivo, type Quem } from "./quadro";
import { tarefaArquitetura, type Arquitetura, type Tarefa } from "./tarefas";

export type SituacaoQuem = "trabalhando" | "sozinho" | "github" | "entre-etapas" | "ninguem";

/** Quem está com a tarefa, desde quando (ISO) e quantos WORKERs trabalham. */
export interface QuemEsta {
  situacao: SituacaoQuem;
  desde: string;
  workers: number;
}

/** A conta do quadro, sem as horas. */
export interface Conta {
  /** despachos abertos */
  abertos: number;
  /** WORKERs que trabalham agora */
  workers: number;
  /** começo da espera do GitHub em ms; `null` sem espera */
  github: number | null;
  /** o SUPERVISOR de um despacho aberto ainda dá sinal */
  supervisorVivo: boolean;
  /** a falha deixou a tarefa sozinha */
  semNinguem: boolean;
}

/** A hora (ISO) de cada situação; `null` quando não se sabe. */
export interface Horas {
  /** o início do WORKER mais antigo que conta */
  trabalham: string | null;
  /** o fim do último WORKER que terminou */
  dosWorkers: string | null;
  /** o início do despacho aberto mais antigo */
  inicioAbertos: string | null;
  /** o fim do último despacho */
  fimDespachos: string | null;
  /** o fim da última execução dos despachos abertos */
  fimAbertos: string | null;
}

/**
 * Quem está com a tarefa, na ordem do quadro: trabalho, GitHub, SUPERVISOR sozinho, ninguém, entre etapas.
 * Sem hora para a situação escolhida, `null`: nunca um nome nem a hora de outra coisa (B-6).
 */
export function escolhe(conta: Conta, horas: Horas): QuemEsta | null {
  if (conta.workers > 0) return horas.trabalham === null ? null : { situacao: "trabalhando", desde: horas.trabalham, workers: conta.workers };
  if (conta.github !== null) return { situacao: "github", desde: new Date(conta.github).toISOString(), workers: 0 };
  if (conta.supervisorVivo) {
    // sem WORKER que tenha terminado, o SUPERVISOR está sozinho desde o início do despacho aberto (B-2)
    const desde = horas.dosWorkers ?? horas.inicioAbertos;
    return desde === null ? null : { situacao: "sozinho", desde, workers: 0 };
  }
  if (conta.semNinguem) return horas.fimAbertos === null ? null : { situacao: "ninguem", desde: horas.fimAbertos, workers: 0 };
  if (conta.abertos === 0) return horas.fimDespachos === null ? null : { situacao: "entre-etapas", desde: horas.fimDespachos, workers: 0 };
  return null;
}

/** O instante mais antigo (ou mais novo) entre os ISO dados, em ISO; os nulos e os que não são data não contam. */
function instante(instantes: (string | null | undefined)[], antigo: boolean): string | null {
  const ms = instantes.flatMap((i) => (i ? [Date.parse(i)] : [])).filter((n) => !Number.isNaN(n));
  if (ms.length === 0) return null;
  return new Date(antigo ? Math.min(...ms) : Math.max(...ms)).toISOString();
}

/** Início ou fim (`coluna`) das execuções dadas, da tabela `run`; sem id, `[]`. */
function horasDasExecucoes(db: Db, ids: number[], coluna: "started_at" | "ended_at"): (string | null)[] {
  if (ids.length === 0) return [];
  const marcas = ids.map(() => "?").join(",");
  return (db.raw.prepare(`SELECT ${coluna} AS hora FROM run WHERE id IN (${marcas})`).all(...ids) as unknown as { hora: string | null }[]).map((l) => l.hora);
}

/** Quem está com esta tarefa, com as horas do banco e dos despachos; `null` quando a conta não tem hora. */
export function quemEstaDaTarefa(db: Db, t: Tarefa, q: Quem): QuemEsta | null {
  const conta: Conta = { abertos: q.abertos, workers: q.trabalham.length, github: q.github, supervisorVivo: q.supervisorVivo, semNinguem: q.semNinguem };
  const horas: Horas = {
    trabalham: instante(horasDasExecucoes(db, q.trabalham, "started_at"), true),
    dosWorkers: instante(horasDasExecucoes(db, q.dosWorkers, "ended_at"), false),
    inicioAbertos: instante(t.despachos.filter(vivo).map((d) => d.inicio), true),
    fimDespachos: instante(t.despachos.map((d) => d.fim), false),
    fimAbertos: instante(horasDasExecucoes(db, q.todas, "ended_at"), false),
  };
  return escolhe(conta, horas);
}

/** A página da tarefa: a arquitetura, com `quem` quando não há passo gravado (`agora` vazio); com passo, `quem` fica `null`. */
export function paginaDaTarefa(db: Db, numero: number): Arquitetura | null {
  const arq = tarefaArquitetura(db, numero);
  if (arq === null) return null;
  if (arq.agora !== null && arq.agora.length > 0) return arq;
  const quem = quemEstaDe(db, [arq.tarefa], new Date(clock())).get(numero);
  return { ...arq, quem: quem === undefined ? null : quemEstaDaTarefa(db, arq.tarefa, quem) };
}
