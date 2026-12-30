"use client";
// F61 cartao-arrasta: o gesto de arrastar, o botão de posição, o selo "Ordem sua" e a faixa de ordem não guardada.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as PonteiroReact, type FocusEvent } from "react";
import { t, type Chave } from "@/lib/idioma";
import { arrastou, type Acao } from "./arrasto";

export interface NaMao {
  numero: number;
  /** caixa do cartão quando foi pego, em relação à janela */
  left: number;
  top: number;
  largura: number;
  altura: number;
  dy: number;
  /** o cartão diante do qual o vão está (null = fim da coluna) */
  abaixoDe: number | null;
}

/**
 * Arrasto com o ponteiro (mouse ou caneta; o toque rola a página e usa o botão de posição).
 * `alvo` diz diante de qual cartão o vão fica; `solta` recebe o cartão e esse vizinho.
 */
export function useArrasto(alvo: (numero: number, y: number) => number | null, solta: (numero: number, abaixoDe: number | null) => void, pega: (numero: number | null) => void) {
  const [mao, setMao] = useState<NaMao | null>(null);
  const atual = useRef({ alvo, solta, pega });
  atual.current = { alvo, solta, pega };
  const limpa = useRef<(() => void) | null>(null);
  // o clique que o navegador dá ao soltar um arrasto não abre a tarefa
  const arrastado = useRef(false);
  useEffect(() => () => limpa.current?.(), []);

  /** Começa a vigiar o ponteiro sobre um cartão; toque, outro botão ou tecla modificadora não arrastam. */
  const aperta = (e: PonteiroReact<HTMLElement>, numero: number) => {
    arrastado.current = false;
    if (e.button !== 0 || e.pointerType === "touch" || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!(e.target as HTMLElement).closest('[data-testid="quadro-cartao"]')) return;
    limpa.current?.();
    const li = e.currentTarget;
    const ponteiro = e.pointerId;
    const inicio = { x: e.clientX, y: e.clientY };
    let pego: NaMao | null = null;

    /** Passada a folga, pega o cartão e acompanha o ponteiro, marcando o vizinho do vão. */
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== ponteiro) return;
      if (!pego) {
        if (!arrastou(inicio, { x: ev.clientX, y: ev.clientY })) return;
        const r = li.getBoundingClientRect();
        pego = { numero, left: r.left, top: r.top, largura: r.width, altura: r.height, dy: 0, abaixoDe: null };
        arrastado.current = true;
        window.getSelection()?.removeAllRanges();
        atual.current.pega(numero);
      }
      pego = { ...pego, dy: ev.clientY - inicio.y, abaixoDe: atual.current.alvo(numero, ev.clientY) };
      setMao(pego);
    };
    /** Desliga os ouvintes e solta o cartão, sem mover. */
    const fim = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", sobe);
      window.removeEventListener("pointercancel", cancela);
      window.removeEventListener("keydown", tecla, true);
      window.removeEventListener("blur", devolve);
      limpa.current = null;
      if (pego) {
        setMao(null);
        atual.current.pega(null);
      }
    };
    /** A janela perdeu o foco: desiste do arrasto. */
    const devolve = () => fim();
    /** O ponteiro foi cancelado: desiste do arrasto. */
    const cancela = (ev: PointerEvent) => {
      if (ev.pointerId === ponteiro) fim();
    };
    /** Soltou o ponteiro: entrega o cartão e o vizinho, se houve arrasto. */
    const sobe = (ev: PointerEvent) => {
      if (ev.pointerId !== ponteiro) return;
      const solto = pego && { numero, abaixoDe: atual.current.alvo(numero, ev.clientY) };
      fim();
      if (solto) atual.current.solta(solto.numero, solto.abaixoDe);
    };
    /** Esc desiste do arrasto. */
    const tecla = (ev: globalThis.KeyboardEvent) => {
      if (ev.key !== "Escape" || !pego) return;
      ev.stopPropagation();
      fim();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", sobe);
    window.addEventListener("pointercancel", cancela);
    window.addEventListener("keydown", tecla, true);
    window.addEventListener("blur", devolve);
    limpa.current = fim;
  };

  return { mao, aperta, arrastado };
}

const ACOES: { acao: Acao; rotulo: Chave; parado: Chave }[] = [
  { acao: "topo", rotulo: "Para o topo", parado: "Já é o primeiro" },
  { acao: "subir", rotulo: "Subir uma posição", parado: "Já é o primeiro" },
  { acao: "descer", rotulo: "Descer uma posição", parado: "Já é o último" },
];

/** Diz se o foco saiu do elemento. */
const saiu = (e: FocusEvent<HTMLElement>): boolean => !e.currentTarget.contains(e.relatedTarget as Node | null);

/** O botão de posição do cartão e o menu dele. `noTopo`, `primeiro` e `ultimo` (à vista) desligam o que não muda nada. */
export function BotaoPosicao({ titulo, noTopo, primeiro, ultimo, move }: { titulo: string; noTopo: boolean; primeiro: boolean; ultimo: boolean; move: (acao: Acao) => void }) {
  const [aberto, setAberto] = useState<"abaixo" | "acima" | null>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (aberto) menu.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')?.focus();
  }, [aberto]);
  /** Fecha o menu e devolve o foco ao botão. */
  const fecha = () => {
    setAberto(null);
    botao.current?.focus();
  };
  /** Teclado do menu: Esc fecha; setas, Home e End andam pelos itens. */
  const tecla = (e: KeyboardEvent) => {
    if (!aberto) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      fecha();
      return;
    }
    const itens = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const i = itens.indexOf(document.activeElement as HTMLElement);
    const proximo = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: itens.length - 1 }[e.key];
    if (proximo === undefined) return;
    e.preventDefault();
    itens[(proximo + itens.length) % itens.length]?.focus();
  };
  return (
    <div className="quadro-posicao" data-testid="cartao-controle" onKeyDown={tecla} onBlur={(e) => saiu(e) && setAberto(null)}>
      <button
        ref={botao}
        type="button"
        data-testid="cartao-posicao"
        aria-haspopup="menu"
        aria-expanded={aberto !== null}
        aria-label={t("Mudar a posição de “{titulo}”", { titulo })}
        onClick={(e) => {
          // perto do fim da janela o menu abre para cima
          const perto = e.currentTarget.getBoundingClientRect().bottom + 160 > window.innerHeight;
          setAberto(aberto ? null : perto ? "acima" : "abaixo");
        }}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 5 6 2 9 5M3 7 6 10 9 7" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </button>
      {aberto && (
        <div ref={menu} role="menu" className="quadro-menu" data-lado={aberto}>
          {ACOES.map(({ acao, rotulo, parado }) => {
            const desligado = { topo: noTopo, subir: primeiro, descer: ultimo }[acao];
            return (
              <button
                key={acao}
                type="button"
                role="menuitem"
                tabIndex={-1}
                aria-disabled={desligado || undefined}
                onClick={() => {
                  if (desligado) return;
                  fecha();
                  move(acao);
                }}
              >
                <span>{t(rotulo)}</span>
                {desligado && <small>{t(parado)}</small>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** O lugar onde o cartão vai cair. */
export function Vao({ altura, n, total }: { altura: number; n: number; total: number }) {
  return (
    <li className="quadro-vao" style={{ height: altura }}>
      {t("posição {n} de {total}", { n, total })}
    </li>
  );
}

/**
 * O selo da ordem da coluna: o ícone de pessoa leva a ordem aos bots; o de robô é inerte. `retorno`: a pessoa acabou de
 * voltar aos bots, e o cartão diz "Ordem dos bots" e oferece Desfazer, até ela mexer de novo na coluna.
 */
export function SeloOrdem({ automatica, retorno = false, volta, desfaz }: { automatica: boolean; retorno?: boolean; volta: () => void; desfaz: () => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  // quem escolheu pelo botão continua com o foco no selo quando ele troca de ícone
  const segue = useRef(false);
  const mostra = automatica && retorno;
  useEffect(() => {
    if (!segue.current) return;
    segue.current = false;
    caixa.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [automatica]);
  return (
    <div ref={caixa} className="quadro-selo" data-testid="cartao-controle">
      <span data-testid="coluna-ordem">
        {automatica ? (
          // o robô não faz nada: não grava, não muda a ordem e não abre cartão (B-4)
          <span role="img" tabIndex={-1} className="quadro-ordem quadro-ordem-robo" aria-label={t("Ordem dos bots")} title={t("Ordem dos bots")}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 1.5v2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <rect x="3" y="3.5" width="10" height="8" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="6" cy="7.5" r="1" fill="currentColor" />
              <circle cx="10" cy="7.5" r="1" fill="currentColor" />
              <path d="M6 14.5v-3M10 14.5v-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <span className="quadro-ordem-rotulo">{t("Dos bots")}</span>
          </span>
        ) : (
          <button
            type="button"
            className="quadro-ordem"
            aria-label={t("Ordem sua. Voltar à ordem automática")}
            title={t("Ordem sua. Voltar à ordem automática")}
            onClick={() => {
              segue.current = true;
              volta();
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="8" cy="5.5" r="2.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="M2.75 14c.4-2.7 2.5-4.5 5.25-4.5s4.85 1.8 5.25 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <span className="quadro-ordem-rotulo">{t("Sua ordem")}</span>
          </button>
        )}
      </span>
      {mostra && (
        <div className="quadro-selo-volta">
          <span>{t("Ordem dos bots")}</span>
          <button
            type="button"
            onClick={() => {
              segue.current = true;
              desfaz();
            }}
          >
            {t("Desfazer")}
          </button>
        </div>
      )}
    </div>
  );
}

/** Aviso de que a ordem não foi guardada, com o botão de tentar de novo. */
export function FaixaFalha({ titulo, tentar }: { titulo: string; tentar: () => void }) {
  return (
    <div className="quadro-falha" data-testid="quadro-falha" role="alert">
      <span>{t("Não consegui guardar a ordem de “{titulo}”.", { titulo })}</span>
      <button type="button" onClick={tentar}>
        {t("Tentar de novo")}
      </button>
    </div>
  );
}
