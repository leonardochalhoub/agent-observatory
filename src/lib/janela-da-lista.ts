/**
 * Índice da primeira linha desenhada numa lista longa; as `tamanho` seguintes vêm com ela.
 * A janela só anda quando o `alvo` fica fora dela, e então o põe no meio; nunca sai da lista.
 */
export function janelaDaLista({ total, inicio, alvo, tamanho }: { total: number; inicio: number; alvo: number | null; tamanho: number }): number {
  if (total <= tamanho) return 0;
  /** Limita o índice de início ao intervalo de 0 a `total - tamanho`. */
  const prende = (n: number) => Math.max(0, Math.min(n, total - tamanho));
  const atual = prende(inicio);
  return alvo === null || (alvo >= atual && alvo < atual + tamanho) ? atual : prende(alvo - Math.floor(tamanho / 2));
}
