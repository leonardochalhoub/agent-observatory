// r1-fluxo: a forma da resposta de `GET /api/factories/fluxo`. Puro: serve no cliente e no servidor.
import type { Periodo } from "./period";

export const ETAPAS = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release", "retorno", "supervisor"] as const;
export type IdEtapa = (typeof ETAPAS)[number];

export interface ItemDoFluxo {
  texto: string;
  /** a página da tarefa; `null` quando a tarefa do fato não está no Orca */
  href: string | null;
  worker: string | null;
  especialista: string | null;
  desde: string | null;
}

export interface Etapa {
  /** `null` = sem dado; 0 só quando a fonte respondeu vazio */
  n: number | null;
  /** a fonte tem registro ilegível: pode faltar item */
  parcial: boolean;
  itens: ItemDoFluxo[];
}

export interface RespostaFluxo {
  periodo: { chave: Periodo | "intervalo"; rotulo: string };
  /** a pasta dos passos */
  registro: "lido" | "ausente" | "parcial";
  etapas: Record<IdEtapa, Etapa>;
}
