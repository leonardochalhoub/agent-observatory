import { datas } from "./idioma";

/** O nome da execução na tela: o número (do `run` do href) antes do nome e, em português, a hora como "16h42". Sem número, o texto como veio. */
export function nomeDaExecucao(nomeNaTela: string, href: string | null, idioma: "pt" | "es" | "en"): string {
  const numero = /[?&]run=(\d+)(?:&|$)/.exec(href ?? "")?.[1];
  if (numero === undefined) return nomeNaTela;
  return `${numero} ${idioma === "pt" ? nomeNaTela.replace(/(\d{1,2}):(\d{2})/g, "$1h$2") : nomeNaTela}`;
}

/** O nome com o fim " · dd/mm/aaaa hh:mm:ss" (execução sem título) na ordem e no relógio do idioma; o resto do nome fica como veio. */
export const rotuloNaTela = (nome: string): string => nome.replace(/(?<= · )\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}$/, datas);
