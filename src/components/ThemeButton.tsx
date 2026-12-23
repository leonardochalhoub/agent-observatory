"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useCaminho } from "./Caminho";
import { int } from "./format";

const ABAS = [["Dashboard", "/"], ["Factories", "/factories"], ["Tarefas", "/tarefas"], ["Execuções", "/execucoes"], ["Traces", "/traces"], ["FinOps", "/finops"], ["Ingestão", "/ingestao"]] as const;
/** As três abas que o caminho recorta: o número e o "só de" vêm da resposta de `/api/caminho`. */
const RECORTADAS: Record<string, "tarefas" | "execucoes" | "traces"> = { "/tarefas": "tarefas", "/execucoes": "execucoes", "/traces": "traces" };

/** Abas da casca: cada uma cobre a própria rota e as filhas (`/traces/<id>`). Dashboard é só a raiz sem `?run=`; a raiz com `?run=…` é a execução, que marca Execuções. A da rota atual leva aria-current="page". Com caminho, as três recortadas mostram o número e levam ao recorte; a que não é a atual ganha um ponto. */
export function Abas() {
  const atual = usePathname();
  const comRun = useSearchParams().has("run");
  const { caminho } = useCaminho();
  const ativa = (href: string) =>
    href === "/" ? atual === "/" && !comRun : href === "/execucoes" ? atual === "/execucoes" || (atual === "/" && comRun) : atual === href || atual.startsWith(`${href}/`);
  return (
    <nav aria-label="Principal">
      {ABAS.map(([nome, href]) => {
        const chave = RECORTADAS[href];
        const aba = chave !== undefined && caminho?.abas ? caminho.abas[chave] : undefined;
        const agora = ativa(href);
        if (aba === undefined)
          return (
            <a key={href} href={href} aria-current={agora ? "page" : undefined}>
              {nome}
            </a>
          );
        return (
          <a key={href} href={aba.href} aria-current={agora ? "page" : undefined} aria-label={`${nome} ${int(aba.n)}, só de ${aba.por}`} className={agora ? undefined : "aba-recortada"}>
            {nome} <span className="aba-n">{int(aba.n)}</span>
          </a>
        );
      })}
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
