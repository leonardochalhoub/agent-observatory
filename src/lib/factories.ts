// F17 aba-factories: o que a tela diz sobre a resposta de /api/factories. Funções puras, sem imports.

export type TarefaDaFactory = { numero: number; titulo: string; estado: string | null; atualizadaEm: string | null; execucoes: number; agora: boolean };
export type ParteDaFactory = { nome: string; execucoes: number; nanoUsd: number | null; semPreco: number; tokens: number | null };
export type Factory = {
  id: string;
  nome: string;
  resumo: string;
  repos: string[];
  estado: string;
  agentesAgora: number;
  ultimaAtividade: string | null;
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
  if (min < 1) return "há pouco";
  if (min < 60) return `há ${Math.floor(min)} min`;
  if (min < 48 * 60) return `há ${Math.floor(min / 60)} h`;
  return `há ${Math.floor(min / (24 * 60))} dias`;
}

/** Selo da factory: o estado em palavras. Parada diz há quanto tempo a última atividade. */
export function seloDaFactory(f: { estado: string; ultimaAtividade: string | null }, agora: number): Selo {
  switch (f.estado) {
    case "trabalhando":
      return { simbolo: "●", texto: "Trabalhando agora", cor: "andamento" };
    case "esperando-voce":
      return { simbolo: "◐", texto: "Esperando você", cor: "esperando" };
    case "parada":
      return { simbolo: "○", texto: f.ultimaAtividade ? `Parada ${haQuanto(f.ultimaAtividade, agora)}` : "Parada", cor: "ocioso" };
    case "sem-registro":
      return { simbolo: "–", texto: "Ainda sem registro", cor: "sem-resultado" };
    default:
      return { simbolo: "–", texto: "Estado desconhecido", cor: "sem-resultado" };
  }
}

/** Selo da tarefa: os mesmos da aba Tarefas. Agora (agentes trabalhando nela) tem o selo próprio. */
export function seloDaTarefa(estado: string | null, agora = false): Selo {
  if (agora) return { simbolo: "●", texto: "Trabalhando agora", cor: "andamento" };
  switch (estado) {
    case "planned":
      return { simbolo: "◌", texto: "Planejada", cor: "criado" };
    case "in_progress":
      return { simbolo: "●", texto: "Em andamento", cor: "andamento" };
    case "needs_you":
      return { simbolo: "◐", texto: "Esperando você", cor: "esperando" };
    case "waiting":
      return { simbolo: "◐", texto: "Esperando", cor: "esperando" };
    case "done":
      return { simbolo: "✓", texto: "Concluída", cor: "concluido" };
    case "canceled":
      return { simbolo: "–", texto: "Cancelada", cor: "sem-resultado" };
    default:
      return { simbolo: "–", texto: "Estado desconhecido", cor: "sem-resultado" };
  }
}

/** Contagem por situação: em andamento, esperando você (o dono) e concluídas. */
export function contagem(tarefas: { estado: string | null }[]): { andamento: number; esperando: number; concluidas: number } {
  const conta = (estado: string) => tarefas.filter((t) => t.estado === estado).length;
  return { andamento: conta("in_progress"), esperando: conta("needs_you"), concluidas: conta("done") };
}

/** Ordem da lista: alguém trabalhando primeiro, depois a que espera o dono, depois as demais pela mexida mais recente (sem data, por último). Não muda a lista recebida. */
export function emOrdem<T extends TarefaDaFactory>(tarefas: T[]): T[] {
  const grupo = (t: T) => (t.agora ? 0 : t.estado === "needs_you" ? 1 : 2);
  const instante = (t: T) => (t.atualizadaEm ? Date.parse(t.atualizadaEm) : -Infinity);
  return [...tarefas].sort((a, b) => {
    if (grupo(a) !== grupo(b)) return grupo(a) - grupo(b);
    if (instante(a) !== instante(b)) return instante(a) > instante(b) ? -1 : 1;
    return b.numero - a.numero;
  });
}

/** "1 tarefa", "2 tarefas", "1.188 execuções": o número em pt-BR e a palavra no singular só para 1. */
export function plural(n: number, um: string, varios: string): string {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
}
