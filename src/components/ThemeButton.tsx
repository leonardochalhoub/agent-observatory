"use client";
import { usePathname } from "next/navigation";

const ABAS = [["Factories", "/factories"], ["Tarefas", "/tarefas"], ["Execuções", "/"], ["Traces", "/traces"], ["FinOps", "/finops"], ["Ingestão", "/ingestao"]] as const;

/** Abas da casca: `/` cobre também `/?run=…` (só a exata); as outras cobrem a própria rota e as filhas (`/traces/<id>`); a da rota atual leva aria-current="page". */
export function Abas() {
  const atual = usePathname();
  const ativa = (href: string) => atual === href || (href !== "/" && atual.startsWith(`${href}/`));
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
