// F17 aba-factories: o que a tela diz sobre a resposta de /api/factories. Funções puras; os textos saem da tabela de idioma.
import { localAtual, t, type Chave } from "./idioma";
import type { PeriodoDeCalendario } from "./anterior";
import type { Marcos } from "@/server/tarefas";

export type TarefaDaFactory = { numero: number; titulo: string; estado: string | null; atualizadaEm: string | null; execucoes: number; agora: boolean; marcos: Marcos };
export type ParteDaFactory = { nome: string; execucoes: number; nanoUsd: number | null; semPreco: number; tokens: number | null };
export type Factory = {
  id: string;
  nome: string;
  resumo: string;
  repos: string[];
  estado: string;
  agentesAgora: number;
  ultimaAtividade: string | null;
  /** tarefas concluídas no período (o número do cartão; a lista de tarefas é a do período) */
  concluidas: number;
  execucoes: number;
  nanoUsd: number | null;
  semPreco: number;
  tokens: number | null;
  tarefas: TarefaDaFactory[];
  partes: ParteDaFactory[];
  /** quantas linhas as listas da factory mostram (de sempre, não do período): as mesmas contagens que `contaListas` dá */
  listas: { execucoes: number; traces: number };
};
export type RespostaFactories = { periodo: { chave: string; rotulo: string }; avisos: string[]; factories: Factory[]; sem: Factory };
/** Selo: `simbolo` é decorativo; `texto` e `cor` dizem o estado sem depender só da cor. */
export type Selo = { simbolo: string; texto: string; cor: string };

const MINUTO_MS = 60_000;

/** Quanto tempo faz, em palavras: minutos até 1 h, horas até 48 h, depois dias. */
export function haQuanto(iso: string, agora: number): string {
  const min = (agora - Date.parse(iso)) / MINUTO_MS;
  if (min < 1) return t("há pouco");
  if (min < 60) return t("há {n} min", { n: Math.floor(min) });
  if (min < 48 * 60) return t("há {n} h", { n: Math.floor(min / 60) });
  return t("há {n} dias", { n: Math.floor(min / (24 * 60)) });
}

/** Selo da factory: o estado em palavras. Parada diz há quanto tempo a última atividade. */
export function seloDaFactory(f: { estado: string; ultimaAtividade: string | null }, agora: number): Selo {
  switch (f.estado) {
    case "trabalhando":
      return { simbolo: "●", texto: t("Trabalhando agora"), cor: "andamento" };
    case "esperando-voce":
      return { simbolo: "◐", texto: t("Esperando você"), cor: "esperando" };
    case "parada":
      return { simbolo: "○", texto: f.ultimaAtividade ? t("Parada {tempo}", { tempo: haQuanto(f.ultimaAtividade, agora) }) : t("Parada"), cor: "ocioso" };
    case "sem-registro":
      return { simbolo: "–", texto: t("Ainda sem registro"), cor: "sem-resultado" };
    default:
      return { simbolo: "–", texto: t("Estado desconhecido"), cor: "sem-resultado" };
  }
}

/** Selo da tarefa: os mesmos da aba Tarefas. Agora (agentes trabalhando nela) tem o selo próprio. */
export function seloDaTarefa(estado: string | null, agora = false): Selo {
  if (agora) return { simbolo: "●", texto: t("Trabalhando agora"), cor: "andamento" };
  switch (estado) {
    case "planned":
      return { simbolo: "◌", texto: t("Planejada"), cor: "criado" };
    case "in_progress":
      return { simbolo: "●", texto: t("Em andamento"), cor: "andamento" };
    case "needs_you":
      return { simbolo: "◐", texto: t("Esperando você"), cor: "esperando" };
    case "waiting":
      return { simbolo: "◐", texto: t("Esperando"), cor: "esperando" };
    case "done":
      return { simbolo: "✓", texto: t("Concluída"), cor: "concluido" };
    case "canceled":
      return { simbolo: "–", texto: t("Cancelada"), cor: "sem-resultado" };
    default:
      return { simbolo: "–", texto: t("Estado desconhecido"), cor: "sem-resultado" };
  }
}

/** Contagem do que é de agora: em andamento e esperando você (o dono). As concluídas são do período, não daqui. */
export function contagem(tarefas: { estado: string | null }[]): { andamento: number; esperando: number } {
  /** Quantas tarefas têm o estado dado. */
  const conta = (estado: string) => tarefas.filter((x) => x.estado === estado).length;
  return { andamento: conta("in_progress"), esperando: conta("needs_you") };
}

/** O que vem depois do número de um período (neste mês, nesta semana...). Da tabela de idioma. */
export function noPeriodo(periodo: PeriodoDeCalendario): string {
  switch (periodo) {
    case "24h":
      return t("nas últimas 24 horas");
    case "dia":
      return t("hoje");
    case "ontem":
      return t("ontem");
    case "12meses":
      return t("em 12 meses");
    case "geral":
      return t("desde o começo");
    case "semana":
      return t("nesta semana");
    case "mes":
      return t("neste mês");
    case "6meses":
      return t("em 6 meses");
  }
}

/** Ordem da lista: alguém trabalhando primeiro, depois a que espera o dono, depois as demais pela mexida mais recente (sem data, por último). Não muda a lista recebida. */
export function emOrdem<T extends TarefaDaFactory>(tarefas: T[]): T[] {
  /** Posição na lista: 0 trabalhando agora, 1 esperando a pessoa, 2 as demais. */
  const grupo = (t: T) => (t.agora ? 0 : t.estado === "needs_you" ? 1 : 2);
  /** Última mexida em ms desde a época; sem data, `-Infinity`. */
  const instante = (t: T) => (t.atualizadaEm ? Date.parse(t.atualizadaEm) : -Infinity);
  return [...tarefas].sort((a, b) => {
    if (grupo(a) !== grupo(b)) return grupo(a) - grupo(b);
    if (instante(a) !== instante(b)) return instante(a) > instante(b) ? -1 : 1;
    return b.numero - a.numero;
  });
}

// 5,0 a 9,0 s de 0,1 em 0,1: 41 tempos; com mais de 41 factories eles se repetem
const PASSOS = 41;

/** A duração do brilho de cada factory, em segundos: sai do id, não se repete e não depende da ordem recebida. */
export function temposDoBrilho(ids: string[]): Record<string, number> {
  const usados = new Set<number>();
  const tempos: Record<string, number> = {};
  for (const id of [...ids].sort()) {
    let passo = [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % PASSOS;
    while (usados.has(passo) && usados.size < PASSOS) passo = (passo + 1) % PASSOS;
    usados.add(passo);
    tempos[id] = (50 + passo) / 10;
  }
  return tempos;
}

/** "1 tarefa", "2 tarefas", "1.188 execuções": o número e a palavra no idioma escolhido, a palavra no singular só para 1. As palavras são chaves da tabela. */
export function plural(n: number, um: Chave, varios: Chave): string {
  return `${n.toLocaleString(localAtual())} ${t(n === 1 ? um : varios)}`;
}
