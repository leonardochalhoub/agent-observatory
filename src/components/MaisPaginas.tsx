"use client";
import { useRef } from "react";
import { useIdioma } from "./Idioma";
import { t, type Chave } from "@/lib/idioma";
import "./mais-paginas.css";

/** As páginas que ficam fora das abas: nome, endereço, frase e o desenho do ícone (só traço). */
export const PAGINAS: readonly { nome: Chave; href: string; frase: Chave; tracos: readonly string[] }[] = [
  { nome: "Desempenho", href: "/desempenho", frase: "Quanto cada tarefa passou do previsto, e por quê.", tracos: ["M12 14l4-4", "M3.34 19a10 10 0 1 1 17.32 0"] },
  { nome: "Ingestão", href: "/ingestao", frase: "Os arquivos foram lidos? O que ficou de fora?", tracos: ["M12 2.5V10m-3-3 3 3 3-3", "M7 5H6.2a2 2 0 0 0-1.8 1.1L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-2.4-5.9A2 2 0 0 0 17.8 5H17", "M2 12.5h5.5l2 3h5l2-3H22"] },
  { nome: "Agentes", href: "/agentes", frase: "Quem são, quanto trabalham e quanto custam.", tracos: ["M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8", "M3 21v-1a6 6 0 0 1 12 0v1", "M16 3.13a4 4 0 0 1 0 7.75", "M21 21v-1a6 6 0 0 0-4-5.66"] },
  { nome: "Bots", href: "/bots", frase: "Quais bots usamos, onde, como e quanto custam.", tracos: ["M12 8V4", "M6 8h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2", "M9 13v2", "M15 13v2", "M2 14h2", "M20 14h2"] },
  { nome: "Tipos de Tarefas", href: "/tipos-de-tarefas", frase: "Quanto cada tipo de tarefa leva, custa e testa, e o que fica fora do normal.", tracos: ["M8 6h13", "M8 12h13", "M8 18h13", "M3 6h2", "M3 12h2", "M3 18h2"] },
  { nome: "Linhagem", href: "/linhagem", frase: "De onde vem cada tabela e coluna, e como se ligam.", tracos: ["M4 6h6", "M14 6h6", "M4 18h6", "M14 18h6", "M7 6v12", "M17 6v12"] },
  { nome: "Vigia", href: "/vigia", frase: "Atividade, efeitos, custos e propostas do Vigia, com o que fica sem dado.", tracos: ["M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12", "M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0"] },
  { nome: "Teste Simples", href: "/teste-simples", frase: "Executa uma pergunta pela Factory e mostra a resposta com os tempos.", tracos: ["M4 5h16v11H8l-4 3V5", "M8 9h8", "M8 12h5"] },
  { nome: "Factory School", href: "/factory-school", frase: "Percurso do pedido à lição", tracos: ["M2 9l10-5 10 5-10 5-10-5", "M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5", "M22 9v6"] },
];

/** O botão de três pontos, último filho da barra. Na página de dentro (`atual`), leva o nome dela. */
export function BotaoMais({ atual }: { atual: Chave | null }) {
  useIdioma();
  const pagina = PAGINAS.find((p) => p.nome === atual);
  const menu = `${t("Mais páginas: Desempenho, Ingestão, Agentes, Bots, Tipos de Tarefas, Linhagem e Vigia")}, ${t("Teste Simples")}`;
  return (
    <button type="button" className="mais" popoverTarget="mais-paginas" data-pagina={pagina ? "" : undefined} aria-label={pagina ? `${t("{pagina}. Mais páginas: Desempenho, Ingestão, Agentes, Bots, Tipos de Tarefas, Linhagem e Vigia", { pagina: t(pagina.nome) })}, ${t("Teste Simples")}` : menu}>
      {/* na Factory School o nome não cabe na barra a 1272; o h1 e o rótulo falado já o dizem */}
      {pagina && pagina.href !== "/factory-school" && <span>{t(pagina.nome)}</span>}
      <span className="pontos" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </button>
  );
}

/** Põe o cartão 4 px abaixo da barra, alinhado ao botão; até 720 px ocupa a largura da janela. */
function posiciona(cartao: HTMLElement) {
  const barra = cartao.closest("header");
  const botao = barra?.querySelector(".mais");
  if (!barra || !botao) return;
  const celular = window.matchMedia("(max-width: 720px)").matches;
  const esquerda = celular ? 8 : Math.max(8, Math.min(botao.getBoundingClientRect().left - 8, window.innerWidth - 16 - 320));
  Object.assign(cartao.style, {
    position: "absolute",
    inset: "auto",
    margin: "0",
    top: `${barra.getBoundingClientRect().bottom + window.scrollY + 4}px`,
    left: `${esquerda + window.scrollX}px`,
    width: celular ? "calc(100vw - 16px)" : "",
  });
  // o escurecido (até 720 px) começa abaixo da barra: a barra fica com a cor cheia e recebe o clique
  cartao.style.setProperty("--barra", `${barra.getBoundingClientRect().bottom}px`);
}

/** O cartão de páginas. Abrir, fechar (Esc e clique fora) e a ordem do Tab são do `popover` nativo. */
export function CartaoMais({ atual }: { atual: Chave | null }) {
  useIdioma();
  const cartao = useRef<HTMLDivElement>(null);
  return (
    <div
      id="mais-paginas"
      ref={cartao}
      popover="auto"
      role="group"
      aria-label={`${t("Mais páginas: Desempenho, Ingestão, Agentes, Bots, Tipos de Tarefas, Linhagem e Vigia")}, ${t("Teste Simples")}`}
      onBeforeToggle={(e) => {
        if (e.newState === "open") posiciona(e.currentTarget);
      }}
    >
      {PAGINAS.map((p) => (
        <a key={p.href} href={p.href} aria-current={p.nome === atual ? "page" : undefined} onClick={() => cartao.current?.hidePopover()}>
          <span className="mais-icone">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              {p.tracos.map((d) => (
                <path key={d} d={d} />
              ))}
            </svg>
          </span>
          <span className="mais-texto">
            <span className="mais-nome">{t(p.nome)}</span>
            <span className="mais-frase">{t(p.frase)}</span>
          </span>
        </a>
      ))}
    </div>
  );
}
