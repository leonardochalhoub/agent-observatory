// r1-fluxo: a forma da resposta de `GET /api/factories/fluxo`. Puro: serve no cliente e no servidor.
import type { Periodo } from "./period";

export const ETAPAS = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release", "retorno"] as const;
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

// R-22, R-23: o cartão de uma tarefa viva. Tipos e montagem pura; o que falta sai com motivo, nunca zero nem palpite.

/** O motivo de uma falta: os dois textos já estão na tabela de interface (`traduz`). */
export type MotivoDeFalta = "sem dado" | "custo não calculado";

/** Uma medida: com dado, `motivo` é `null`; sem dado, `valor` é `null` e o `motivo` diz por quê. */
export type Medida<T> = { valor: T; motivo: null } | { valor: null; motivo: MotivoDeFalta };

/** O PR do cartão: o número e o endereço (`null` quando o Orca não traz um http ou https). */
export interface PrDoCartao {
  numero: number;
  url: string | null;
}

/** O que o servidor leva para o cartão (ele traduz o quadro para esta forma). `null` = sem dado. */
export interface EntradaDoCartao {
  /** o número da tarefa no Orca; só inteiro positivo monta cartão */
  numero: number;
  sigla: string;
  titulo: string;
  /** o lugar como o cartão mostra: uma etapa ou uma seta entre duas. Texto, não união: o formato da seta ainda não está fixado no servidor; quando estiver, tipar como união */
  lugar: string;
  /** a hora em que a tarefa entrou nesse lugar, em ISO */
  desde: string | null;
  supervisor: string | null;
  workers: { nome: string; especialidade: string | null; modelo: string | null }[];
  /** custo em nano dólar (US$ 1 = 1e9), inteiro */
  nanoUsd: number | null;
  /** tempo de trabalho em milissegundos */
  durationMs: number | null;
  /** o PR que o Orca liga à tarefa (o mais recente); ausente ou nulo = sem PR */
  pr?: PrDoCartao | null;
}

/** O cartão para a tela. `desde` é texto puro: `null` = sem dado. */
export interface CartaoDaTarefa {
  numero: number;
  sigla: string;
  titulo: string;
  lugar: string;
  desde: string | null;
  supervisor: Medida<string>;
  workers: { nome: string; especialidade: Medida<string>; modelo: Medida<string> }[];
  /** custo em nano dólar; falta quando o preço não está na tabela */
  custo: Medida<number>;
  /** tempo em milissegundos */
  tempo: Medida<number>;
  /** o PR da tarefa; `null` = sem PR. Opcional: quem não o traz (fixture antiga) continua tipando */
  pr?: PrDoCartao | null;
  /** `pr` é a URL do PR; `null` sem PR ou sem endereço http ou https */
  links: { tarefa: string; spec: string; pr: string | null };
}

/** Medida com valor, sem motivo de falta. */
const comDado = <T>(valor: T): Medida<T> => ({ valor, motivo: null });
/** Medida com valor `null` e o motivo da falta ("sem dado" se não for dito). */
const semDado = (motivo: MotivoDeFalta = "sem dado"): Medida<never> => ({ valor: null, motivo });
/** Texto vazio também é falta: não há o que mostrar. */
const textoOuFalta = (valor: string | null): Medida<string> => (valor === null || valor.trim() === "" ? semDado() : comDado(valor));

/** Monta o cartão de uma tarefa viva. Sem número inteiro positivo, não há cartão (`null`). */
export function montaCartao(entrada: EntradaDoCartao): CartaoDaTarefa | null {
  const { numero, nanoUsd, durationMs } = entrada;
  if (!Number.isInteger(numero) || numero <= 0) return null;
  const pagina = `/tarefas/${numero}`;
  return {
    numero,
    sigla: entrada.sigla,
    titulo: entrada.titulo,
    lugar: entrada.lugar,
    desde: entrada.desde !== null && !Number.isNaN(Date.parse(entrada.desde)) ? entrada.desde : null,
    supervisor: textoOuFalta(entrada.supervisor),
    workers: entrada.workers.map((w) => ({ nome: w.nome, especialidade: textoOuFalta(w.especialidade), modelo: textoOuFalta(w.modelo) })),
    custo: nanoUsd !== null && Number.isSafeInteger(nanoUsd) && nanoUsd >= 0 ? comDado(nanoUsd) : semDado("custo não calculado"),
    tempo: durationMs !== null && Number.isFinite(durationMs) && durationMs >= 0 ? comDado(durationMs) : semDado(),
    pr: entrada.pr ?? null,
    links: { tarefa: pagina, spec: `${pagina}?aba=spec`, pr: entrada.pr?.url ?? null },
  };
}
