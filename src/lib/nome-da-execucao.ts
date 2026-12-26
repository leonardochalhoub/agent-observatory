/** O nome da execução na tela: o número (do `run` do href) antes do nome e, em português, a hora como "16h42". Sem número, o texto como veio. */
export function nomeDaExecucao(nomeNaTela: string, href: string | null, idioma: "pt" | "es" | "en"): string {
  const numero = /[?&]run=(\d+)(?:&|$)/.exec(href ?? "")?.[1];
  if (numero === undefined) return nomeNaTela;
  return `${numero} ${idioma === "pt" ? nomeNaTela.replace(/(\d{1,2}):(\d{2})/g, "$1h$2") : nomeNaTela}`;
}
