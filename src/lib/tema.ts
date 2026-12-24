/** Nome do cookie da escolha de tema. O prefixo existe porque os cookies de localhost valem para todas as portas e outros sites usam `tema`. */
export const COOKIE_TEMA = "obs-tema";
/** Nome do cookie do logo aceso: existe enquanto ele está aceso (`Marca`). */
export const COOKIE_LOGO = "obs-logo";

export type Tema = "light" | "dark";

/** Lê a escolha guardada. Qualquer outro valor conta como "não escolheu": a página segue o sistema. */
export function lerTema(valor: string | undefined): Tema | undefined {
  return valor === "light" || valor === "dark" ? valor : undefined;
}
