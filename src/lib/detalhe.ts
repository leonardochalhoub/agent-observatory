// Painel detail (folha detalhe-b): funções puras, sem DOM nem banco. Servidor e tela usam as mesmas regras.

const LIMITE_CONTEXTO = 200_000;

/** Contexto acima de 200 mil: o cartão e a aba Contexto marcam igual. Nulo não é acima. */
export const acimaDe200k = (maximo: number | null): boolean => maximo !== null && maximo > LIMITE_CONTEXTO;

export const marcaContexto = (maximo: number | null): string | null => (acimaDe200k(maximo) ? "acima de 200k" : null);

/** Parte de contexto: o prompt de sistema tem dois nomes (Claude e Codex); o resto são skills e arquivos carregados. */
export const rotuloParte = (nome: string | null): string => (nome === "system" || nome === "base_instructions" ? "Prompt de sistema" : "Skills e arquivos carregados");

/** O que dizer onde falta dado: o agente ainda roda, ou a fonte não registrou. */
export const semParte = (emAndamento: boolean): string => (emAndamento ? "em andamento" : "não registrada");
