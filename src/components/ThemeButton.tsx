"use client";
import { usePathname, useSearchParams } from "next/navigation";

const ABAS = [["Dashboard", "/"], ["Factories", "/factories"], ["Tarefas", "/tarefas"], ["Execuções", "/execucoes"], ["Traces", "/traces"], ["FinOps", "/finops"], ["Ingestão", "/ingestao"]] as const;

/** Abas da casca: cada uma cobre a própria rota e as filhas (`/traces/<id>`). Dashboard é só a raiz sem `?run=`; a raiz com `?run=…` é a execução, que marca Execuções. A da rota atual leva aria-current="page". */
export function Abas() {
  const atual = usePathname();
  const comRun = useSearchParams().has("run");
  const ativa = (href: string) =>
    href === "/" ? atual === "/" && !comRun : href === "/execucoes" ? atual === "/execucoes" || (atual === "/" && comRun) : atual === href || atual.startsWith(`${href}/`);
  return (
    <nav aria-label="Principal">
      {ABAS.map(([nome, href]) => (
        <a key={href} href={href} aria-current={ativa(href) ? "page" : undefined}>
          {nome}
        </a>
      ))}
    </nav>
  );
}

export function ThemeButton() {
  return (
    <button
      data-testid="tema"
      onClick={() => {
        const root = document.documentElement;
        const dark = root.dataset.theme ? root.dataset.theme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
        root.dataset.theme = dark ? "light" : "dark";
      }}
    >
      Tema
    </button>
  );
}
