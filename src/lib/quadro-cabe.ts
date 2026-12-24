// F63 quadro-cabe: quantos cartões cabem na coluna fechada. Contas puras, sem DOM.

/** Vão entre cartões, e folga entre a coluna e o rodapé. */
export const ESPACO = 8;

/** Altura livre para a lista: `topo` é onde ela começa na página; 11 px são o respiro e a borda de baixo da coluna; `pe` é a linha do pé (24 px mais o vão). */
export function livreDaColuna({ janela, rodape, topo, pe }: { janela: number; rodape: number; topo: number; pe: boolean }): number {
  return janela - rodape - ESPACO - topo - 11 - (pe ? 24 + ESPACO : 0);
}

/** Quantos cartões inteiros cabem, em ordem: nunca menos de um quando há cartão. */
export function quantosCabem(livre: number, alturas: number[]): number {
  let soma = -ESPACO;
  let k = 0;
  for (const altura of alturas) {
    soma += altura + ESPACO;
    if (soma > livre) break;
    k++;
  }
  return Math.max(k, Math.min(1, alturas.length));
}
