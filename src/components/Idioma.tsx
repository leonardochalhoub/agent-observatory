"use client";
import { createContext, useContext, useEffect, useMemo,useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { COOKIE_IDIOMA, define, IDIOMAS, t, type Idioma } from "@/lib/idioma";
import { local } from "@/lib/endereco";
import "./idioma.css";

type Valor = { idioma: Idioma; muda: (idioma: Idioma) => void };
const Contexto = createContext<Valor>({ idioma: "pt", muda: /** Sem provedor, trocar o idioma não faz nada. */ () => {} });
/** O idioma de agora e a troca. Quem mostra texto chama isto na primeira linha: ao trocar, redesenha no lugar (sem `key`, que recomeçaria a página). */
export const useIdioma = (): Valor => useContext(Contexto);

// ---------- o endereço no idioma escolhido ----------

/** O idioma dos endereços; fica fora do React porque o `history` trocado abaixo é um só. */
let dosEnderecos: Idioma = "pt";
let historicoTrocado = false;

/** O que vai para a barra: o caminho no idioma. Endereço de outro site fica como veio. */
function naBarra(url: string | URL): string {
  const u = new URL(url, window.location.href);
  return u.origin === window.location.origin ? local(`${u.pathname}${u.search}${u.hash}`, dosEnderecos) : String(url);
}

/** Reescreve o endereço da barra no idioma escolhido. */
const acertaBarra = () => window.history.replaceState(window.history.state, "", window.location.href);

/** Troca, uma vez, `pushState` e `replaceState` (o Next e as telas passam por eles) e acerta o voltar. Não se desfaz: o Next embrulha estas funções. */
function trocaHistorico() {
  if (historicoTrocado) return;
  historicoTrocado = true;
  for (const nome of ["pushState", "replaceState"] as const) {
    const original = window.history[nome].bind(window.history);
    /** Grava no histórico o endereço já traduzido. */
    window.history[nome] = (estado, sobra, url) => original(estado, sobra, url == null ? url : naBarra(url));
  }
  window.addEventListener("popstate", acertaBarra);
}

/** Põe no idioma o `href` do link; só grava quando muda, para o observador não entrar em laço. */
function acertaLink(a: Element) {
  const href = a.getAttribute("href");
  if (href === null) return;
  const novo = local(href, dosEnderecos);
  if (novo !== href) a.setAttribute("href", novo);
}
/** Traduz os links de um trecho que entrou na página. */
function acertaDentro(raiz: Element) {
  if (raiz.matches("a")) acertaLink(raiz);
  raiz.querySelectorAll("a[href]").forEach(acertaLink);
}

/** O único lugar que escreve endereço traduzido: a barra e os links, também os que chegam depois. */
function useEnderecos(idioma: Idioma) {
  useEffect(() => {
    dosEnderecos = idioma;
    trocaHistorico();
    acertaBarra();
    acertaDentro(document.body);
    const observador = new MutationObserver((mudancas) => {
      for (const m of mudancas) {
        if (m.type === "attributes") {
          if ((m.target as Element).matches("a")) acertaLink(m.target as Element);
        } else m.addedNodes.forEach((n) => n instanceof Element && acertaDentro(n));
      }
    });
    observador.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["href"] });
    return () => observador.disconnect();
  }, [idioma]);
}

/** Guarda o idioma; `define` roda ao desenhar, antes dos filhos. A troca põe o `lang` do html e grava o cookie de um ano. */
export function IdiomaProvider({ inicial, children }: { inicial: Idioma; children: ReactNode }) {
  const [idioma, setIdioma] = useState<Idioma>(inicial);
  define(idioma);
  useEnderecos(idioma);
  const valor = useMemo<Valor>(
    () => ({
      idioma,
      /** Troca o idioma: atributo da página, cookie de um ano e estado. */
      muda: (escolhido) => {
        document.documentElement.lang = IDIOMAS[escolhido].lang;
        document.cookie = `${COOKIE_IDIOMA}=${escolhido}; path=/; max-age=31536000; samesite=lax`;
        setIdioma(escolhido);
      },
    }),
    [idioma],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

const ORDEM: Idioma[] = ["pt", "es", "en"];

/** A bandeira desenhada, sem emoji, redonda pelo CSS (18 × 18). As cores ficam no idioma.css, por classe. Enfeite: o nome e a sigla já dizem o idioma. */
function Bandeira({ idioma }: { idioma: Idioma }) {
  return (
    <svg className={`bandeira bandeira-${idioma}`} viewBox="0 0 18 18" aria-hidden="true" focusable="false">
      {idioma === "pt" && (
        <>
          <path className="campo" d="M0 0H18V18H0Z" />
          <path className="losango" d="M9 3 16 9 9 15 2 9Z" />
          <circle className="circulo" cx="9" cy="9" r="2.9" />
        </>
      )}
      {idioma === "es" && (
        <>
          <path className="faixa-a" d="M0 0H18V18H0Z" />
          <path className="faixa-b" d="M0 4.5H18V13.5H0Z" />
        </>
      )}
      {idioma === "en" && (
        <>
          <path className="faixa-a" d="M0 0H18V18H0Z" />
          <path className="faixa-b" d="M0 2.57H18V5.14H0ZM0 7.71H18V10.29H0ZM0 12.86H18V15.43H0Z" />
          <path className="canto" d="M0 0H9.5V10.29H0Z" />
          <path className="estrelas" d="M3 3.2H4.4V4.6H3ZM5.2 3.2H6.6V4.6H5.2ZM7.4 3.2H8.8V4.6H7.4ZM3 6.4H4.4V7.8H3ZM5.2 6.4H6.6V7.8H5.2ZM7.4 6.4H8.8V7.8H7.4Z" />
        </>
      )}
      <circle className="anel" cx="9" cy="9" r="8.5" />
    </svg>
  );
}

/** quanto a sigla do idioma escolhido fica à vista */
const SIGLA_MS = 3000;

/** Abaixo de 1200 px: um botão com a bandeira de agora, que abre a lista. A partir de 1200 px: o trilho com os três idiomas à vista (a mesma lista, sem o popover). Depois de cada escolha, a sigla aparece por SIGLA_MS. */
export function SeletorDeIdioma() {
  const { idioma, muda } = useIdioma();
  const [trocado, setTrocado] = useState<Idioma | null>(null);
  // cada escolha cria outro objeto, e a conta recomeça; sem escolha, a sigla não tem classe (nem movimento)
  const [sigla, setSigla] = useState<{ aberta: boolean } | null>(null);
  useEffect(() => {
    if (!sigla?.aberta) return;
    const relogio = setTimeout(() => setSigla({ aberta: false }), SIGLA_MS);
    return () => clearTimeout(relogio);
  }, [sigla]);
  /** Deixa a sigla do idioma à vista por um tempo. */
  const mostra = () => setSigla({ aberta: true });
  const classeDaSigla = sigla === null ? "idioma-sigla" : `idioma-sigla ${sigla.aberta ? "aberta" : "fechada"}`;
  const lista = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const agora = IDIOMAS[idioma];
  /** Escolhe um idioma na lista. */
  const escolhe = (i: Idioma) => {
    muda(i);
    setTrocado(i);
    mostra();
  };
  /** Home e End vão às pontas e escolhem. Enter com a lista aberta fecha antes de o foco voltar ao botão: sem o preventDefault, o mesmo Enter abriria a lista de novo. */
  const teclado = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" && lista.current?.matches(":popover-open")) {
      e.preventDefault();
      lista.current.hidePopover();
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const i = e.key === "Home" ? ORDEM[0] : ORDEM[ORDEM.length - 1];
      e.currentTarget.querySelector<HTMLInputElement>(`input[value="${i}"]`)?.focus();
      escolhe(i);
    }
  };
  return (
    <div className="idioma">
      <button ref={botao} type="button" className="idioma-botao" popoverTarget="idioma-lista" aria-label={agora.nome}>
        <Bandeira idioma={idioma} />
        <svg className="idioma-seta" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
          <path d="M3 4.5 6 7.5 9 4.5" />
        </svg>
      </button>
      {/* abaixo de 1200 px a sigla sai num balão embaixo do botão */}
      <span className={`idioma-balao ${classeDaSigla}`} aria-hidden="true">
        {agora.sigla}
      </span>
      <div
        id="idioma-lista"
        ref={lista}
        popover="auto"
        className="idioma-lista"
        data-testid="idioma-lista"
        onToggle={(e) => {
          // fechou por Esc ou clique fora, ou pela escolha: o foco volta ao botão quando estava na lista ou se perdeu
          const foco = document.activeElement;
          if (!e.currentTarget.matches(":popover-open") && (foco === null || foco === document.body || e.currentTarget.contains(foco))) botao.current?.focus();
        }}
      >
        <div role="radiogroup" className="idioma-trilho" style={{ "--escolhido": ORDEM.indexOf(idioma) } as CSSProperties} aria-label={t("Idioma")} aria-describedby="idioma-aviso" onKeyDown={teclado}>
          <span className="idioma-pino" aria-hidden="true" />
          {ORDEM.map((i) => (
            <label key={i} className="idioma-opcao" lang={IDIOMAS[i].lang}>
              {/* o clique do mouse tira o foco do rádio (as setas voltam a rolar a página) e fecha a lista; as setas do teclado não */}
              <input
                type="radio"
                name="idioma"
                value={i}
                checked={i === idioma}
                aria-label={IDIOMAS[i].nome}
                onClick={(e) => {
                  mostra(); // também na bandeira já escolhida, que não dispara onChange
                  if (e.detail > 0) {
                    e.currentTarget.blur();
                    lista.current?.hidePopover();
                  }
                }}
                onChange={() => escolhe(i)}
              />
              <Bandeira idioma={i} />
              <span className={i === idioma ? classeDaSigla : "idioma-sigla"} aria-hidden="true">
                {IDIOMAS[i].sigla}
              </span>
              <span className="idioma-nome">{IDIOMAS[i].nome}</span>
              <svg className="idioma-certo" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path d="M3.5 8.5 6.5 11.5 12.5 5" />
              </svg>
            </label>
          ))}
        </div>
        <p id="idioma-aviso" className="idioma-aviso">{t("Seus pedidos, nomes de agentes, ferramentas e traces ficam no idioma original.")}</p>
      </div>
      <span role="status" className="sr-only">
        {trocado === null ? "" : t("Idioma: {nome}", { nome: IDIOMAS[trocado].nome })}
      </span>
    </div>
  );
}
