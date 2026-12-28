// F19 finops-barras: funções puras das barras por modelo e por projeto (ordem por custo, 5 maiores e "Outros", largura).
import type { Metric } from "@/server/metrics";

/** Uma linha de custo: o que as três funções leem. */
type Linha = { key: string; metric: Pick<Metric, "nanoUsd" | "missing"> };
/** O resto que não cabe nas barras: quantas linhas, a soma dos custos conhecidos (`null` se nenhum é) e a soma dos parciais. */
export type Outros = { n: number; nanoUsd: number | null; missing: number };

/** Cópia do maior custo para o menor; sem custo no fim; empate pela chave. Não muda a lista recebida. */
export function porCusto<T extends Linha>(linhas: T[]): T[] {
  return [...linhas].sort((a, b) => (b.metric.nanoUsd ?? -1) - (a.metric.nanoUsd ?? -1) || a.key.localeCompare(b.key));
}

/** Até `n + 1` linhas, todas e sem "Outros" (uma linha de "Outros (1)" não diz nada). Acima, as `n` maiores e a soma do resto. */
export function maiores<T extends Linha>(linhas: T[], n = 5): { itens: T[]; outros: Outros | null } {
  const ordem = porCusto(linhas);
  if (ordem.length <= n + 1) return { itens: ordem, outros: null };
  const resto = ordem.slice(n);
  const conhecidos = resto.flatMap((l) => (l.metric.nanoUsd === null ? [] : [l.metric.nanoUsd]));
  return {
    itens: ordem.slice(0, n),
    outros: {
      n: resto.length,
      nanoUsd: conhecidos.length ? conhecidos.reduce((s, v) => s + v, 0) : null,
      missing: resto.reduce((s, l) => s + l.metric.missing, 0),
    },
  };
}

/** Largura da barra, de 0 a 100, proporcional a `maior` e a partir de 0. Nulo, zero ou `maior` 0 dá 0; quem tem custo tem pelo menos 1 (3 px ou mais na trilha), para não sumir. */
export function largura(valor: number | null, maior: number): number {
  if (valor === null || valor <= 0 || maior <= 0) return 0;
  return Math.min(100, Math.max(1, (valor / maior) * 100));
}
