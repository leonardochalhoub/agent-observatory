// F63 aviso-no-canto: chaves dos avisos, os fechados e o lugar do cartão. Funções puras, sem JSX (como giro.ts).

/** O que a resposta da página principal diz sobre leitura (`arquivos` falta na resposta antiga). */
export type Leitura = { orcaForaDesde: string | null; arquivosComErro: number; arquivos?: string[] };

// uma chave por aviso: trocar um arquivo ou um modelo muda a chave e o problema volta como novo
/** Chave do aviso de Orca fora do ar; muda quando muda o instante da queda. */
export const chaveOrca = (desde: string) => `orca:${desde}`;

/** Chave do aviso de arquivos com erro, formada pelas marcas dos arquivos; sem erro, devolve null. */
export function chaveArquivos(leitura: Leitura): string | null {
  const marcas = leitura.arquivos?.length ? [...leitura.arquivos].sort().join(",") : leitura.arquivosComErro > 0 ? "sem-marca" : "";
  return marcas ? `arquivo:${marcas}` : null;
}

/** Chave do aviso de chamadas sem preço, formada pelos modelos; sem chamada sem preço, devolve null. */
export function chavePreco(modelos: string[], semPreco: number): string | null {
  if (semPreco <= 0) return null;
  return `preco:${modelos.length ? [...modelos].sort().join(",") : "sem-modelo"}`;
}

/** As chaves na ordem Orca, arquivos e preço. */
export function chavesDosAvisos(leitura: Leitura, modelos: string[], semPreco: number): string[] {
  const chaves = [leitura.orcaForaDesde ? chaveOrca(leitura.orcaForaDesde) : null, chaveArquivos(leitura), chavePreco(modelos, semPreco)];
  return chaves.filter((c): c is string => c !== null);
}

/** Os avisos que ainda não foram fechados. */
export const visiveis = (chaves: string[], fechadas: string[]) => chaves.filter((c) => !fechadas.includes(c));

/** Fechado cujo problema saiu da resposta sai do conjunto: se voltar, conta como novo. */
export const podaFechadas = (fechadas: string[], chaves: string[]) => fechadas.filter((c) => chaves.includes(c));

/** Medidas da página, em pixels da janela: a barra do topo, a linha do título e os botões de período. */
export type Medidas = { largura: number; barra: number; cabBase: number; botoesEsq: number; botoesDir: number; fimDoTexto: number };
export type Lugar = { top: number; left: number; width: number; compacto: boolean };

/**
 * Onde o cartão fica. De 1100 px para cima, e de 901 a 1099 se houver 330 px livres entre o fim do texto do título e os botões:
 * 12 px à esquerda dos botões, 360 de largura. Senão, 8 px abaixo da linha do título, à direita, com 320.
 * Até 900 px, 8 px abaixo da barra do topo, com a largura da tela menos 16 e um x de 44 px.
 */
export function lugarDoAviso(m: Medidas): Lugar {
  if (m.largura <= 900) return { top: m.barra + 8, left: 8, width: m.largura - 16, compacto: true };
  if (m.largura >= 1100 || m.botoesEsq - m.fimDoTexto >= 330) return { top: 56, left: m.botoesEsq - 12 - 360, width: 360, compacto: false };
  return { top: m.cabBase + 8, left: m.botoesDir - 320, width: 320, compacto: false };
}
