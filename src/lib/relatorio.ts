// FinOps em PDF (tarefa 346): o que entra no papel. Um bloco que ignora o filtro escolhido sai.
export type BlocosDoRelatorio = { porFactory: boolean; tempo: "com-lista" | "sem-lista" | "fora"; semFiltro: boolean };

/** Vazio = não escolhido. */
export function blocosDoRelatorio({ factory, projeto, factoryDoCartao }: { factory: string; projeto: string; factoryDoCartao: string }): BlocosDoRelatorio {
  const semFiltro = !factory && !projeto;
  // o bloco de tempo ignora o projeto, e a factory do cartão mudaria só ele, sob um cabeçalho "Todas"
  const tempo = projeto || (!factory && factoryDoCartao) ? "fora" : factory ? "sem-lista" : "com-lista";
  return { porFactory: semFiltro, tempo, semFiltro };
}
