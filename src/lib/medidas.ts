// T-20261222-centavo-chegada: a medida de uma lista de valores em segundos (mediana, p90, p99 e maior). Pura: serve na tela e no servidor.

/** Quantil com interpolação linear (posição `(n-1) x p`) de uma lista não vazia em ordem crescente. É o único lugar da conta. */
export function quantil(ordenados: number[], p: number): number {
  const posicao = (ordenados.length - 1) * p;
  const abaixo = Math.floor(posicao);
  const a = ordenados[abaixo]!;
  return a + (posicao - abaixo) * ((ordenados[abaixo + 1] ?? a) - a);
}

/** `casos` valores; `p90` e `p99` são `null` com menos de dez casos (a mediana e o maior continuam). */
export interface Medida {
  casos: number;
  mediana: number;
  p90: number | null;
  p99: number | null;
  maior: number;
}

const MINIMO_PARA_P90 = 10;

/** Sem valor, `null`: nunca zero. Interpolação de `quantil`, a mesma das outras contas. */
export function medidas(valores: number[]): Medida | null {
  const n = valores.length;
  if (n === 0) return null;
  const v = [...valores].sort((a, b) => a - b);
  const comCauda = n >= MINIMO_PARA_P90;
  return {
    casos: n,
    mediana: quantil(v, 0.5),
    p90: comCauda ? quantil(v, 0.9) : null,
    p99: comCauda ? quantil(v, 0.99) : null,
    maior: v[n - 1]!,
  };
}
