// T308 agentes-rankings: a conta dos três rankings (papéis, supervisores e workers por especialidade). Pura: não toca no DOM. Usa as mesmas linhas da lista e tokensTotal de agentes.ts.
import type { LinhaDoAgente } from "../server/agentes";
import { tokensTotal } from "./agentes";

export type Grupo = "papel" | "supervisor" | "worker";

/** Uma linha de ranking. `chave` é o papel ou a especialidade; `null` só na linha sem especialidade (sem posição). */
export type Item = {
  chave: string | null;
  chamadas: number;
  tokens: number | null;
  nanoUsd: number | null;
  semPreco: number;
  posicao: number | null;
  linhas: LinhaDoAgente[];
};

export type Ranking = { itens: Item[]; naoChamados: number; semEspecialidade: number };

/** Entra no grupo: papéis, todas as linhas; supervisores, só os com especialidade; workers, o papel worker (com ou sem especialidade). */
function entra(l: LinhaDoAgente, grupo: Grupo): boolean {
  if (grupo === "papel") return true;
  if (grupo === "supervisor") return l.papel === "supervisor" && !l.semEspecialidade;
  return l.papel === "worker";
}

/** Chave do ranking: o papel no grupo `papel`; nos outros, a especialidade, ou `null` sem ela. */
function chaveDe(l: LinhaDoAgente, grupo: Grupo): string | null {
  if (grupo === "papel") return l.papel;
  return l.semEspecialidade ? null : l.especialidade;
}

/**
 * Ranking de um grupo. Só entra quem tem chamada (nunca chamado fica fora e conta à parte). Ordem: chamadas, maior primeiro;
 * empate segue a ordem do servidor (sort é estável). A chave `null` vai ao fim, sem posição.
 */
export function ranking(linhas: LinhaDoAgente[], grupo: Grupo): Ranking {
  const porChave = new Map<string | null, LinhaDoAgente[]>();
  for (const l of linhas) {
    if (l.chamadas === 0 || !entra(l, grupo)) continue;
    const chave = chaveDe(l, grupo);
    porChave.set(chave, [...(porChave.get(chave) ?? []), l]);
  }

  const itens = [...porChave].map(([chave, ls]): Item => {
    const tokens = ls.map((l) => tokensTotal(l.tokens));
    const comPreco = ls.filter((l) => l.nanoUsd !== null);
    return {
      chave,
      chamadas: ls.reduce((soma, l) => soma + l.chamadas, 0),
      tokens: tokens.some((x) => x === null) ? null : tokens.reduce<number>((soma, x) => soma + (x ?? 0), 0),
      nanoUsd: comPreco.length === 0 ? null : comPreco.reduce((soma, l) => soma + (l.nanoUsd ?? 0), 0),
      semPreco: ls.reduce((soma, l) => soma + l.semPreco, 0),
      posicao: null,
      linhas: ls,
    };
  });

  const comChave = itens.filter((i) => i.chave !== null).sort((a, b) => b.chamadas - a.chamadas);
  const semChave = itens.filter((i) => i.chave === null);
  return {
    itens: [...comChave.map((i, n) => ({ ...i, posicao: n + 1 })), ...semChave],
    naoChamados: linhas.filter((l) => l.chamadas === 0).length,
    semEspecialidade: linhas.filter((l) => l.semEspecialidade && entra(l, grupo)).reduce((soma, l) => soma + l.chamadas, 0),
  };
}
