"use client";
import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { COOKIE_IDIOMA, define, IDIOMAS, t, type Idioma } from "@/lib/idioma";
import "./idioma.css";

type Valor = { idioma: Idioma; muda: (idioma: Idioma) => void };
const Contexto = createContext<Valor>({ idioma: "pt", muda: () => {} });
/** O idioma de agora e a troca. Quem mostra texto chama isto na primeira linha: ao trocar, redesenha no lugar (sem `key`, que recomeçaria a página). */
export const useIdioma = (): Valor => useContext(Contexto);

/** Guarda o idioma; `define` roda ao desenhar, antes dos filhos. A troca põe o `lang` do html e grava o cookie de um ano. */
export function IdiomaProvider({ inicial, children }: { inicial: Idioma; children: ReactNode }) {
  const [idioma, setIdioma] = useState<Idioma>(inicial);
  define(idioma);
  const valor = useMemo<Valor>(
    () => ({
      idioma,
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

/** A bandeira desenhada, sem emoji. As cores ficam no idioma.css, por classe. Enfeite: o nome e a sigla já dizem o idioma. */
function Bandeira({ idioma }: { idioma: Idioma }) {
  return (
    <svg className={`bandeira bandeira-${idioma}`} width="20" height="14" viewBox="0 0 20 14" aria-hidden="true" focusable="false">
      {idioma === "pt" && (
        <>
          <rect className="campo" width="20" height="14" rx="2" />
          <path className="losango" d="M10 1.6 18.4 7 10 12.4 1.6 7Z" />
          <circle className="circulo" cx="10" cy="7" r="3.2" />
        </>
      )}
      {idioma === "es" && (
        <>
          <path className="faixa-a" d="M0 0H20V3.5H0Z" />
          <path className="faixa-b" d="M0 3.5H20V10.5H0Z" />
          <path className="faixa-a" d="M0 10.5H20V14H0Z" />
        </>
      )}
      {idioma === "en" && (
        <>
          {[0, 1, 2, 3, 4, 5, 6].map((k) => (
            <path key={k} className={k % 2 === 0 ? "faixa-a" : "faixa-b"} d={`M0 ${2 * k}H20V${2 * k + 2}H0Z`} />
          ))}
          <path className="canto" d="M0 0H8.5V7H0Z" />
        </>
      )}
      <rect className="contorno" x="0.5" y="0.5" width="19" height="13" rx="1.5" />
    </svg>
  );
}

/** Abaixo de 1200 px: um botão com a bandeira e a sigla de agora, que abre a lista. A partir de 1200 px: os três segmentos à vista na barra (a mesma lista, sem o popover). */
export function SeletorDeIdioma() {
  const { idioma, muda } = useIdioma();
  const [trocado, setTrocado] = useState<Idioma | null>(null);
  const lista = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const agora = IDIOMAS[idioma];
  return (
    <div className="idioma">
      <button ref={botao} type="button" className="idioma-botao" popoverTarget="idioma-lista" aria-label={t("{sigla}, idioma: {nome}", { sigla: agora.sigla, nome: agora.nome })}>
        <Bandeira idioma={idioma} />
        <span className="idioma-sigla">{agora.sigla}</span>
      </button>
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
        <div role="radiogroup" aria-label={t("Idioma")} title={t("Seus pedidos, nomes de agentes, ferramentas e traces ficam no idioma original.")}>
          {ORDEM.map((i) => (
            <label key={i} className="idioma-opcao">
              {/* o clique do mouse fecha a lista; as setas do teclado não */}
              <input
                type="radio"
                name="idioma"
                value={i}
                checked={i === idioma}
                aria-label={IDIOMAS[i].nome}
                onClick={(e) => {
                  if (e.detail > 0) lista.current?.hidePopover();
                }}
                onChange={() => {
                  muda(i);
                  setTrocado(i);
                }}
              />
              <Bandeira idioma={i} />
              <span className="idioma-sigla">{IDIOMAS[i].sigla}</span>
              <span className="idioma-nome">{IDIOMAS[i].nome}</span>
            </label>
          ))}
        </div>
        <p className="idioma-aviso">{t("Seus pedidos, nomes de agentes, ferramentas e traces ficam no idioma original.")}</p>
      </div>
      <span role="status" className="sr-only">
        {trocado === null ? "" : t("Idioma: {nome}", { nome: IDIOMAS[trocado].nome })}
      </span>
    </div>
  );
}
