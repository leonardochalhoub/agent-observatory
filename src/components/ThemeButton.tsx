"use client";
import { usePathname } from "next/navigation";

const ABAS = [["Tarefas", "/tarefas"], ["Execuções", "/"], ["FinOps", "/finops"], ["Ingestão", "/ingestao"]] as const;

/** Abas da casca: `/` cobre também `/?run=…`; a da rota atual leva aria-current="page". */
export function Abas() {
  const atual = usePathname();
  return (
    <nav aria-label="Principal">
      {ABAS.map(([nome, href]) => (
        <a key={href} href={href} aria-current={atual === href ? "page" : undefined}>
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
