// Painel detail (folha detalhe-b): funções puras, sem DOM nem banco. Servidor e tela usam as mesmas regras.

const LIMITE_CONTEXTO = 200_000;

/** Um passo do histórico do agente: entrada (o que chegou), saída (o que devolveu) ou pensamento. */
export interface Passo {
  papel: "entrada" | "saida" | "pensamento";
  /** nome da ferramenta, só na chamada de ferramenta */
  nome: string | null;
  texto: string | null;
  cortada: boolean;
}

/** Parte de contexto: o nome já é o rótulo da tela. */
export interface ParteDeContexto {
  nome: string;
  texto: string;
  cortada: boolean;
}

/** Contexto acima de 200 mil: o cartão e a aba Contexto marcam igual. Nulo não é acima. */
export const acimaDe200k = (maximo: number | null): boolean => maximo !== null && maximo > LIMITE_CONTEXTO;

export const marcaContexto = (maximo: number | null): string | null => (acimaDe200k(maximo) ? "acima de 200k" : null);

/** Parte de contexto: o prompt de sistema tem dois nomes (Claude e Codex); o resto são skills e arquivos carregados. */
export const rotuloParte = (nome: string | null): string => (nome === "system" || nome === "base_instructions" ? "Prompt de sistema" : "Skills e arquivos carregados");

/** O que dizer onde falta dado: o agente ainda roda, ou a fonte não registrou. */
export const semParte = (emAndamento: boolean): string => (emAndamento ? "em andamento" : "não registrada");

/** Texto de um passo; sem texto, a fonte não registrou (pensamento vazio, por exemplo). */
export const textoDoPasso = (passo: Passo): string => (passo.texto ? passo.texto : "Não registrado pela fonte");

/** Rodapé do histórico: sem saída e com o agente ainda rodando, "em andamento"; senão, nada. */
export const rodape = (passos: Passo[], emAndamento: boolean): string | null =>
  emAndamento && !passos.some((p) => p.papel === "saida") ? "em andamento" : null;
