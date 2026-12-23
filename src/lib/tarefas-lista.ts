// F26 tarefas-lista: ordem da lista de tarefas, o que dizer de quem ainda não rodou e quantas mostrar. Funções puras.

export type Ordem = "situacao" | "recentes";

/** Cartões à vista ao abrir a aba e depois de mudar um filtro. */
export const PAGINA = 10;
const TAMANHOS = [10, 25, 50];

type Campos = { numero: number; estado: string | null; atualizadaEm: string | null; criadaEm: string | null };

// quem espera você vem primeiro; estado desconhecido (fora da lista) vai por último
const SITUACAO = ["needs_you", "in_progress", "waiting", "planned", "done", "canceled"];

const quando = (t: Campos) => {
  const ms = Date.parse(t.atualizadaEm ?? t.criadaEm ?? "");
  return Number.isNaN(ms) ? Number.NEGATIVE_INFINITY : ms;
};

/** Cópia da lista na ordem pedida; a lista recebida fica como veio. Empate: o número maior primeiro. */
export function ordena<T extends Campos>(tarefas: readonly T[], ordem: Ordem): T[] {
  const posicao = (t: T) => {
    if (ordem !== "situacao") return 0;
    const i = SITUACAO.indexOf(t.estado ?? "");
    return i < 0 ? SITUACAO.length : i;
  };
  return [...tarefas].sort((a, b) => {
    const pa = posicao(a);
    const pb = posicao(b);
    if (pa !== pb) return pa - pb;
    const ta = quando(a);
    const tb = quando(b);
    if (ta !== tb) return ta < tb ? 1 : -1;
    return b.numero - a.numero;
  });
}

/** O que dizer no lugar do tempo quando a tarefa ainda não tem execução; null quando não há o que dizer. */
export function semExecucao(estado: string | null): string | null {
  if (estado === "planned") return "Na fila";
  if (estado === "in_progress") return "Esperando a primeira execução";
  return null;
}

/** Quantas mostrar: 10, 25, 50 e o total, só as que mudam alguma coisa. O total vem por último. */
export function opcoes(total: number): number[] {
  if (total <= PAGINA) return [];
  return [...TAMANHOS.filter((n) => n < total), total];
}
