// F61 cartao-arrasta: contas puras do arrasto e dos botões de posição. Sem DOM.

export const ARRASTE_MINIMO = 5;
export type Acao = "topo" | "subir" | "descer";
interface Ponto {
  x: number;
  y: number;
}

// o ponteiro tem coordenadas quebradas: a folga evita que 5 px virem 4,99999
/** Diz se o ponteiro andou o bastante para ser arrasto, e não clique. */
export const arrastou = (inicio: Ponto, atual: Ponto): boolean => Math.hypot(atual.x - inicio.x, atual.y - inicio.y) >= ARRASTE_MINIMO - 0.01;

/** Do topo até `movido`, já no lugar novo (antes de `abaixoDe`, ou no fim); `null` se a ordem não mudou. */
export function trechoDoArraste(coluna: number[], movido: number, abaixoDe: number | null): number[] | null {
  const nova = coluna.filter((n) => n !== movido);
  nova.splice(abaixoDe === null ? nova.length : nova.indexOf(abaixoDe), 0, movido);
  if (nova.every((n, i) => n === coluna[i])) return null;
  return nova.slice(0, nova.indexOf(movido) + 1);
}

/** `topo` sempre manda o cartão; `subir` e `descer` passam pelo vizinho à vista. */
export function trechoDoBotao(coluna: number[], avista: number[], movido: number, acao: Acao): number[] | null {
  if (acao === "topo") return [movido];
  const i = avista.indexOf(movido);
  const vizinho = avista[acao === "subir" ? i - 1 : i + 1];
  if (i < 0 || vizinho === undefined) return null;
  if (acao === "subir") return trechoDoArraste(coluna, movido, vizinho);
  const resto = coluna.filter((n) => n !== movido);
  return trechoDoArraste(coluna, movido, resto[resto.indexOf(vizinho) + 1] ?? null);
}
