// T-20261222-tipos-tela: ordem e busca da tela Tipos de Tarefas. Puras: a lista que chega nunca muda; quem usa o resultado é a tela.
import type { Linha } from "../server/tipos";

export type Ordem = "tabela" | "tempo" | "custo" | "casos";
export type Lingua = "pt" | "es" | "en";

/** "tempo" e "custo" põem a maior mediana primeiro; sem medida, o tipo vai para o fim, na ordem da tabela. "casos" põe mais casos primeiro (empate: ordem da tabela). */
export function ordenaTipos(linhas: Linha[], ordem: Ordem): Linha[] {
  if (ordem === "tabela") return [...linhas];
  if (ordem === "casos") return [...linhas].sort((a, b) => b.casos - a.casos);
  /** Mediana de tempo ou de custo do tipo, conforme a ordem pedida; `null` sem medida. */
  const mediana = (l: Linha): number | null => (ordem === "tempo" ? l.tempo : l.custo)?.mediana ?? null;
  return [...linhas].sort((a, b) => {
    const x = mediana(a);
    const y = mediana(b);
    if (x === null || y === null) return x === null && y === null ? 0 : x === null ? 1 : -1;
    return y - x;
  });
}

/** Sem caixa e sem acento. Um termo só com espaços vale como vazio: devolve tudo. */
const semAcento = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Procura em id, nome, descrição e "como reconhecer", na língua escolhida. Sem achado, lista vazia. */
export function buscaTipos(linhas: Linha[], termo: string, lingua: Lingua): Linha[] {
  const busca = semAcento(termo.trim());
  if (busca === "") return [...linhas];
  return linhas.filter(({ tipo }) => [tipo.id, tipo.nome[lingua], tipo.descricao[lingua], tipo.reconhecer.texto[lingua]].some((campo) => semAcento(campo).includes(busca)));
}
