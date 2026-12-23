// F11: tarefas = itens do Orca. Cada despacho liga às execuções pelo `--dispatch-id` do preâmbulo do supervisor.
import type { EstadoAgente } from "../lib/estado";
import { papelDaPosicao, type Papel } from "../lib/papel";
import type { OrcaItem, OrcaState } from "./adapters/orca";
import type { Db } from "./db";
import { descendentesPorSpawn, estadosDe } from "./estados";
import { alcance, clock, idDoDespacho, metricOfRuns, primeiroPedido, tituloDoDespacho, type Metric } from "./metrics";

export interface Despacho {
  ref: string;
  latest: string | null;
  titulo: string;
  estado: string | null;
  inicio: string | null;
  fim: string | null;
  /** o `reason` do Orca: por que o despacho falhou ou parou; sem ele, `null` */
  motivo: string | null;
  /** o supervisor despachado e o que ele alcança pelas arestas; sem sessão, vazio */
  execucoes: number[];
  semSessao: boolean;
}
export interface Tarefa {
  numero: number;
  titulo: string;
  resumo: string | null;
  estado: string | null;
  bot: string;
  criadaEm: string | null;
  atualizadaEm: string | null;
  /** quando o Orca fechou a tarefa; `null` sem a hora (ainda aberta ou estado gravado antes) */
  terminadaEm: string | null;
  /** a pergunta ao dono, já redigida na ingestão; `null` quando não há */
  pergunta: { text: string | null; gist: string | null } | null;
  /** o que a tarefa espera; `null` quando não há */
  espera: { text: string | null; instante: string | null } | null;
  despachos: Despacho[];
  /** união das execuções dos despachos, cada uma uma vez */
  execucoes: number[];
}

/** Itens do Orca lidos de `meta.orca`; sem Orca, sem estado ou sem itens, nada. */
function itensDoOrca(db: Db): OrcaItem[] {
  const estado = (db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value?: string } | undefined)?.value;
  return estado ? ((JSON.parse(estado) as OrcaState).items ?? []) : [];
}

/** Tarefas do Orca, da mais nova para a mais antiga; despachos em ordem de início. Sem Orca ou sem itens, `[]`. */
export function tarefasDoOrca(db: Db): Tarefa[] {
  const itens = itensDoOrca(db);
  if (!itens.length) return [];
  // supervisor de cada `--dispatch-id`: a primeira execução (menor id) que o traz no preâmbulo
  const supervisorDe = new Map<string, number>();
  for (const [runId, pedido] of primeiroPedido(db)) {
    const id = idDoDespacho(pedido);
    if (id !== undefined && !supervisorDe.has(id)) supervisorDe.set(id, runId);
  }
  return itens
    .map((item) => {
      const despachos = item.dispatches.map((d): Despacho => {
        const supervisor = supervisorDe.get(d.ref) ?? (d.latest === null ? undefined : supervisorDe.get(d.latest));
        return {
          ref: d.ref,
          latest: d.latest,
          titulo: tituloDoDespacho(item, d),
          estado: d.state,
          inicio: d.startedAt,
          fim: d.settledAt,
          motivo: d.motivo ?? null,
          execucoes: supervisor === undefined ? [] : alcance(db, supervisor),
          semSessao: supervisor === undefined,
        };
      });
      despachos.sort((a, b) => ordem(a.inicio, b.inicio));
      return {
        numero: item.number,
        titulo: item.title,
        resumo: item.description,
        estado: item.status,
        bot: item.bot,
        criadaEm: item.createdAt,
        atualizadaEm: item.updatedAt,
        terminadaEm: item.closedAt ?? null,
        pergunta: item.pergunta ?? null,
        espera: item.espera ?? null,
        despachos,
        execucoes: [...new Set(despachos.flatMap((d) => d.execucoes))],
      };
    })
    .sort((a, b) => b.numero - a.numero);
}

export type TarefaComTotais = Tarefa & { total: Metric };

/** Cada tarefa com o total das suas execuções (`metricOfRuns`: cada execução uma vez); sem execução, `calls: 0`. */
export function tarefasComTotais(db: Db): TarefaComTotais[] {
  return tarefasDoOrca(db).map((t) => ({ ...t, total: metricOfRuns(db, t.execucoes) }));
}

// metrics.ts importa esta função e este módulo importa metrics.ts: ciclo só de funções, sem uso na carga.
/** Execuções de uma tarefa, cada uma uma vez; tarefa desconhecida ou sem execução, `[]`. */
export function execucoesDaTarefa(db: Db, numero: number): number[] {
  return tarefasDoOrca(db).find((t) => t.numero === numero)?.execucoes ?? [];
}

export type DespachoArquitetura = Despacho & {
  supervisor: number | null;
  parado: boolean;
  total: Metric;
  ultimoEvento: string | null;
  /** o mesmo estado da caixa do supervisor (`runTree`); sem sessão, `null` */
  estadoAgente: EstadoAgente | null;
};
export interface Arquitetura {
  tarefa: TarefaComTotais;
  despachos: DespachoArquitetura[];
}

/** Um bloco por despacho (ordem de início) e o total da tarefa; número desconhecido, `null`. */
export function tarefaArquitetura(db: Db, numero: number): Arquitetura | null {
  const base = tarefasDoOrca(db).find((t) => t.numero === numero);
  if (!base) return null;
  // a 1ª execução do alcance é o próprio supervisor; sem sessão o alcance é vazio e não há supervisor
  const supervisores = [...new Set(base.despachos.flatMap((d) => d.execucoes.slice(0, 1)))];
  // o contexto que `runTree` daria a cada supervisor como raiz: papel pela posição e descendentes por spawn
  const descendentes = descendentesPorSpawn(db, supervisores);
  const papel = new Map(supervisores.map((s): [number, Papel] => [s, papelDaPosicao({ juiz: false, executor: false, raiz: true, comFilhos: (descendentes.get(s) ?? []).length > 1, pai: null })]));
  const estados = estadosDe(db, supervisores, { agora: clock(), papel, descendentes });
  const despachos = base.despachos.map((d): DespachoArquitetura => {
    const total = metricOfRuns(db, d.execucoes);
    const supervisor = d.execucoes[0] ?? null;
    return {
      ...d,
      supervisor,
      parado: d.estado === "stopped",
      total,
      ultimoEvento: total.endedAt,
      estadoAgente: supervisor === null ? null : (estados.get(supervisor) ?? null),
    };
  });
  // a mesma soma de `tarefasComTotais`: cada sessão uma vez, mesmo que dois despachos a alcancem
  return { tarefa: { ...base, total: metricOfRuns(db, base.execucoes) }, despachos };
}

/** Instantes ISO em ordem crescente; sem instante vai para o fim. */
function ordem(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : 1;
}
