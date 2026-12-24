// F63 quadro-cabe: quantos cartões cabem na coluna fechada. Contas puras, sem DOM.

/** Vão entre cartões. */
const VAO = 6;
/** Folga entre a coluna e o rodapé, e o vão antes da linha do pé. */
const FOLGA = 8;

/** Altura livre para a lista: `topo` é onde ela começa na página; 9 px são o respiro e a borda de baixo da coluna; `pe` é a linha do pé (24 px mais o vão). */
export function livreDaColuna({ janela, rodape, topo, pe }: { janela: number; rodape: number; topo: number; pe: boolean }): number {
  return janela - rodape - FOLGA - topo - 9 - (pe ? 24 + FOLGA : 0);
}

/** Quantos cartões inteiros cabem, em ordem: nunca menos de um quando há cartão. */
export function quantosCabem(livre: number, alturas: number[]): number {
  let soma = -VAO;
  let k = 0;
  for (const altura of alturas) {
    soma += altura + VAO;
    if (soma > livre) break;
    k++;
  }
  return Math.max(k, Math.min(1, alturas.length));
}
