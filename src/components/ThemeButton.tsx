"use client";
import { useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useCaminho } from "./Caminho";
import { useIdioma } from "./Idioma";
import { BotaoMais, CartaoMais, PAGINAS } from "./MaisPaginas";
// importar format também soma os textos de tokenomics.json a `t` (o nome da oitava aba está lá)
import { int } from "./format";
import { COOKIE_TEMA, type Tema } from "@/lib/tema";
import { t, type Chave } from "@/lib/idioma";
import "./tema.css";

/** O nome de cada aba é a chave da tabela; `t` o escreve no idioma de agora, ao desenhar. */
const ABAS: readonly [Chave, string][] = [["Dashboard", "/"], ["Factories", "/factories"], ["Agile", "/agile"], ["Tarefas", "/tarefas"], ["Execuções", "/execucoes"], ["Traces", "/traces"], ["FinOps", "/finops"], ["Tokenomics" as Chave, "/tokenomics"]];
/** As três abas que o caminho recorta: o número e o "só de" vêm da resposta de `/api/caminho`. */
const RECORTADAS: Record<string, "tarefas" | "execucoes" | "traces"> = { "/tarefas": "tarefas", "/execucoes": "execucoes", "/traces": "traces" };

/** A aba que cobre a página: cada uma cobre a própria rota e as filhas (`/traces/<id>`), menos Execuções, só a própria. Dashboard é só a raiz sem `?run=`; a raiz com `?run=…` é a execução, de Execuções. Fora das abas, `null`. */
export function abaDe(rota: string, comRun: boolean): Chave | null {
  if (rota === "/") return comRun ? "Execuções" : "Dashboard";
  // Desempenho e Ingestão não são desenhadas na barra, mas seguem com nome (marca, título e botão de três pontos)
  const paginas: [Chave, string][] = [...ABAS, ...PAGINAS.map((p): [Chave, string] => [p.nome, p.href])];
  const aba = paginas.find(([, href]) => href !== "/" && (rota === href || (href !== "/execucoes" && rota.startsWith(`${href}/`))));
  return aba ? aba[0] : null;
}

/** Abas da casca. A da rota atual (`abaDe`) leva aria-current="page". Com caminho, as três recortadas mostram o número e levam ao recorte; a que não é a atual ganha um ponto. */
export function Abas() {
  useIdioma();
  const atual = usePathname();
  const comRun = useSearchParams().has("run");
  const { caminho, alvo } = useCaminho();
  // a factory escolhida em outra aba vale no Agile
  const agile = alvo?.startsWith("factory=") ? `/agile?${alvo}` : "/agile";
  const daPagina = abaDe(atual, comRun);
  return (
    <>
    <nav aria-label={t("Principal")}>
      {ABAS.map(([nome, href]) => {
        const chave = RECORTADAS[href];
        const aba = chave !== undefined && caminho?.abas ? caminho.abas[chave] : undefined;
        const agora = nome === daPagina;
        if (aba === undefined)
          return (
            <a key={href} href={href === "/agile" ? agile : href} aria-current={agora ? "page" : undefined}>
              {t(nome)}
            </a>
          );
        return (
          <a key={href} href={aba.href} aria-current={agora ? "page" : undefined} aria-label={t("{aba} {n}, só de {por}", { aba: t(nome), n: int(aba.n), por: aba.por })} className={agora ? undefined : "aba-recortada"}>
            {t(nome)} <span className="aba-n">{int(aba.n)}</span>
          </a>
        );
      })}
      <BotaoMais atual={daPagina} />
    </nav>
    <CartaoMais atual={daPagina} />
    </>
  );
}

/** Está escuro agora: a escolha no atributo data-theme vence; sem ela, vale o sistema. */
export const estaEscuro = () => {
  const tema = document.documentElement.dataset.theme;
  return tema === "dark" || (tema !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
};

/** Avisa quando a escolha muda (data-theme) ou o sistema muda de tema com a página aberta. */
export const avisaTema = (quando: () => void) => {
  const sistema = window.matchMedia("(prefers-color-scheme: dark)");
  const atributo = new MutationObserver(() => quando());
  atributo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  sistema.addEventListener("change", quando);
  return () => {
    atributo.disconnect();
    sistema.removeEventListener("change", quando);
  };
};

// sol e lua: o CSS põe um no pino e o outro gravado na ponta do trilho
const SOL = (
  <svg className="tema-sol" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="4.5" />
    <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
  </svg>
);
const LUA = (
  <svg className="tema-lua" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
  </svg>
);

/** Interruptor claro/escuro: sem texto; o nome "Modo escuro" é o que o leitor de tela ouve. A escolha vai para o cookie e o atributo data-theme. */
export function ThemeButton({ escolha }: { escolha: Tema | undefined }) {
  useIdioma();
  const dark = useSyncExternalStore(avisaTema, estaEscuro, () => escolha === "dark");
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={t("Modo escuro")}
      data-testid="tema"
      className="tema"
      onClick={() => {
        const tema: Tema = estaEscuro() ? "light" : "dark";
        document.documentElement.dataset.theme = tema;
        document.cookie = `${COOKIE_TEMA}=${tema}; path=/; max-age=31536000; samesite=lax`;
      }}
    >
      <span className="tema-trilho">
        {SOL}
        {LUA}
        <span className="tema-pino">
          {SOL}
          {LUA}
        </span>
      </span>
    </button>
  );
}
