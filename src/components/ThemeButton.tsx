"use client";
import { usePathname } from "next/navigation";

const ABAS = [["Factories", "/factories"], ["Tarefas", "/tarefas"], ["Execuções", "/execucoes"], ["Traces", "/traces"], ["FinOps", "/finops"], ["Ingestão", "/ingestao"]] as const;

/** Abas da casca: cada uma cobre a própria rota e as filhas (`/traces/<id>`); Execuções cobre também a raiz `/` (com ou sem `?run=…`), que ainda mostra a lista; a da rota atual leva aria-current="page". */
export function Abas() {
  const atual = usePathname();
  const ativa = (href: string) => atual === href || (href === "/execucoes" && atual === "/") || atual.startsWith(`${href}/`);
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
