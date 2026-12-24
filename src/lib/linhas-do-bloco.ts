/** Quantas linhas inteiras cada um dos dois blocos do painel mostra: o que um não usa, o outro ganha; nunca menos de 6 no total. */
export function linhasDoBloco({ alturaArea, alturaFixa, alturaLinha, precisaA, precisaB }: { alturaArea: number; alturaFixa: number; alturaLinha: number; precisaA: number; precisaB: number }): { a: number; b: number } {
  const cabem = Math.max(6, 2 + Math.floor((alturaArea - alturaFixa) / alturaLinha));
  return {
    a: Math.min(Math.max(Math.ceil(cabem / 2), cabem - precisaB), precisaA),
    b: Math.min(Math.max(Math.floor(cabem / 2), cabem - precisaA), precisaB),
  };
}
