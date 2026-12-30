// Faixa: as listas de cada factory (tarefas, execuções e traces) e quem trabalha agora, numa resposta só. Só lê o banco.
import type { Db } from "./db";
import { comDonasFixas, donasDe, factoryDaTarefa, factories, SEM_FACTORY } from "./factories";
import { contaListas } from "./metrics";
import { sessoesDe } from "./recorte";

/** Números de uma lista: as tarefas da factory (de sempre), as execuções e os traces dela. */
export interface ContasDaLista {
  tarefas: number;
  execucoes: number;
  traces: number;
}
export interface Faixa {
  /** ids de factory (declarada ou `sem-factory`) com agente trabalhando agora */
  trabalhando: string[];
  /** uma lista por factory declarada e por `sem-factory`, mesmo zeradas */
  listas: Record<string, ContasDaLista>;
}

/** A faixa do painel: as contas de cada lista saem de uma conta de donas só; quem trabalha vem do período `dia` (sem período, o estado é o de agora). */
export function faixa(db: Db, agora: Date): Faixa {
  // a conta de donas fica fixa até o fim: sem isto, a que leva mais de 10 s seria refeita a cada factory
  return comDonasFixas(db, () => contaDaFaixa(db, agora));
}

/** As contas da faixa, com a conta de donas já fixa. */
function contaDaFaixa(db: Db, agora: Date): Faixa {
  const donas = donasDe(db);
  const { peloProjeto, declaradas, tarefas } = donas;
  const ids = [...declaradas.map((d) => d.id), SEM_FACTORY];
  const listas: Record<string, ContasDaLista> = {};
  for (const id of ids) {
    const sessoes = sessoesDe(db, { tipo: "factory", id });
    const contas = contaListas(db, sessoes);
    listas[id] = {
      tarefas: tarefas.filter((t) => factoryDaTarefa(t, peloProjeto) === id).length,
      execucoes: contas.execucoes,
      traces: contas.traces,
    };
  }
  const periodo = factories(db, "dia", agora, undefined, undefined, donas);
  const trabalhando = [...periodo.factories, periodo.sem].filter((f) => f.agentesAgora > 0).map((f) => f.id);
  return { trabalhando, listas };
}
