import { t } from "./idioma";

/**
 * Texto do effort para as telas: o valor da fonte, ou "não registrado". Nunca presume um padrão.
 * Único lugar com essa frase; cartão, Tabela e detalhe usam esta função.
 */
export function esforcoTexto(e: string | null | undefined): string {
  return e ? e : t("não registrado");
}
