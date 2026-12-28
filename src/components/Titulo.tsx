"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { PALAVRA, useCaminho } from "./Caminho";
import { useIdioma } from "./Idioma";
import { abaDe } from "./ThemeButton";
import { canonico } from "@/lib/endereco";
import { t } from "@/lib/idioma";

/** O nome na aba do navegador: primeiro o que a página é, por último o nome do painel. O React leva o `<title>` para o `<head>`, também no HTML do servidor. */
export function Titulo() {
  useIdioma();
  const aba = abaDe(canonico(usePathname()), useSearchParams().has("run"));
  const { caminho, lista } = useCaminho();
  const ultimo = caminho?.passos.at(-1);
  const pedacos: string[] = [];
  if (aba !== null) {
    if (ultimo === undefined) pedacos.push(t(aba));
    else if (lista !== null) pedacos.push(t(aba), ultimo.nome);
    else {
      const palavra = PALAVRA[ultimo.tipo];
      pedacos.push(palavra === null ? ultimo.nome : `${t(palavra)}: ${ultimo.nome}`);
    }
  }
  return <title>{[...pedacos, "Agent Observatory"].join(" · ")}</title>;
}
