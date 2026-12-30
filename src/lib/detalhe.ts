// Painel detail (folha detalhe-b): funções puras, sem DOM nem banco. Servidor e tela usam as mesmas regras.
// Os textos do site saem daqui em português (a chave da tabela); quem desenha chama `t`.
import type { Chave } from "./idioma";

const LIMITE_CONTEXTO = 200_000;

/** Um passo do histórico do agente: entrada (o que chegou), saída (o que devolveu) ou pensamento. */
export interface Passo {
  papel: "entrada" | "saida" | "pensamento";
  /** nome da ferramenta, só na chamada de ferramenta */
  nome: string | null;
  texto: string | null;
  cortada: boolean;
  /** só pensamento: tokens de raciocínio da mesma chamada; null = a fonte não registrou */
  tokens?: number | null;
  /** só pensamento: bloco protegido pelo provedor (redacted_thinking), sem texto por natureza */
  protegido?: boolean;
}

/** Parte de contexto: o nome já é o rótulo da tela. */
export interface ParteDeContexto {
  nome: string;
  texto: string;
  cortada: boolean;
}

/** Contexto acima de 200 mil: o cartão e a aba Contexto marcam igual. Nulo não é acima. */
export const acimaDe200k = (maximo: number | null): boolean => maximo !== null && maximo > LIMITE_CONTEXTO;

/** Rótulo "acima de 200k" para o máximo de contexto em tokens; `null` se não passa ou falta o dado. */
export const marcaContexto = (maximo: number | null): Chave | null => (acimaDe200k(maximo) ? "acima de 200k" : null);

/** Parte de contexto: o prompt de sistema tem dois nomes (Claude e Codex); o resto são skills e arquivos carregados. */
export const rotuloParte = (nome: string | null): Chave =>(nome === "system" || nome === "base_instructions" ? "Prompt de sistema" : "Skills e arquivos carregados");

/** O que dizer onde falta dado: o agente ainda roda, ou a fonte não registrou. */
export const semParte = (emAndamento: boolean): Chave =>(emAndamento ? "em andamento" : "não registrada");

/**
 * Texto de um passo. Pensamento sem texto: o provedor omitiu (corpo vazio) ou protegeu (redacted_thinking).
 * Corpo nulo (nada gravado) segue dizendo "Não registrado pela fonte"; o adapter nunca grava nulo para pensamento.
 */
export const textoDoPasso = (passo: Passo): string => {
  if (passo.texto) return passo.texto;
  if (passo.papel !== "pensamento" || passo.texto === null) return "Não registrado pela fonte";
  return passo.protegido ? "pensamento · protegido pelo provedor" : "pensamento · texto omitido pelo provedor";
};

/** Rodapé do histórico: sem saída e com o agente ainda rodando, "em andamento"; senão, nada. */
export const rodape = (passos: Passo[], emAndamento: boolean): Chave | null =>
  emAndamento && !passos.some((p) => p.papel === "saida") ? "em andamento" : null;
