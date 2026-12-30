"use client";
// F71 cartão das tentativas: a faixa do cartão, a lista das anteriores (popover ao lado) e o details do celular. A pilha é só CSS.
import "./tentativas.css";
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { estadoDaCaixa } from "@/lib/caixa";
import { t, traduz } from "@/lib/idioma";
import type { Trabalho } from "@/lib/tentativas";
import { dataCurta, usd } from "./format";
import { useIdioma } from "./Idioma";

/** Motivo como o cartão e a lista escrevem: os dois de troca de tentativa saem curtos. */
export function motivoCurto(motivo: string): string {
  if (motivo === "a tentativa foi substituída por outra") return t("Substituída por outra");
  if (motivo === "a tentativa não foi aceita") return t("Não aceita");
  return traduz(motivo);
}

type Lista = { id: string; aberta: number | null; setAberta: (cartao: number | null) => void };

/** Uma lista por desenho: o id dela e qual cartão a tem aberta. */
export function useLista(): Lista {
  const id = `tent-${useId()}`;
  const [aberta, setAberta] = useState<number | null>(null);
  return { id, aberta, setAberta };
}

// contexto, e não propriedade: abrir a lista não pode recriar os nós do React Flow (nó recriado é remedido e pisca)
export const ListaContexto = createContext<Lista>({ id: "", aberta: null, setAberta: /** Sem provedor, abrir a lista não faz nada. */ () => {} });

/** O pé do cartão: abre a lista das anteriores. */
export function Faixa({ cartao, anteriores }: { cartao: number; anteriores: number }) {
  useIdioma();
  const { id, aberta, setAberta } = useContext(ListaContexto);
  const aqui = aberta === cartao;
  return (
    <button
      type="button"
      className="tent-faixa nodrag nopan"
      data-testid="tentativas-faixa"
      aria-expanded={aqui}
      aria-controls={id}
      onClick={(e) => {
        // o clique não chega ao nó: o painel não abre
        e.stopPropagation();
        setAberta(aqui ? null : cartao);
      }}
    >
      {t("Ver lista · {n} antes", { n: anteriores })}
      <span className="tent-seta" aria-hidden="true">
        ▾
      </span>
    </button>
  );
}

/** Abre um trabalho em um cartão por tentativa, ou junta de novo. `total` conta todas as tentativas. */
export const AlternarContexto = createContext<(cartao: number, total: number) => void>(() => {});

/** Botão que abre um trabalho em um cartão por tentativa, ou junta de novo. */
export function Desaninhar({ cartao, nome, total, aberto }: { cartao: number; nome: string; total: number; aberto: boolean }) {
  useIdioma();
  const alternar = useContext(AlternarContexto);
  return (
    <button
      type="button"
      // nokey: o Espaço é do botão, não do arrasto do desenho
      className="tent-desaninhar nodrag nopan nokey"
      aria-label={aberto ? t("Aninhar de novo: {nome}", { nome }) : t("Desaninhar: {nome}, {n} antes desta", { nome, n: total - 1 })}
      onClick={(e) => {
        // o clique não chega ao nó: o painel não abre
        e.stopPropagation();
        alternar(cartao, total);
      }}
    >
      {t(aberto ? "Aninhar de novo" : "Desaninhar")}
    </button>
  );
}

type Abre = (id: number, linha: HTMLElement) => void;

/** As anteriores, da mais nova para a mais antiga. Com filhos no cartão, o custo de cada uma é o com os filhos, como o total. */
function Linhas({ trabalho, comFilhos, abre }: { trabalho: Trabalho; comFilhos: boolean; abre: Abre }) {
  return (
    <ul className="tent-itens">
      {trabalho.antes.map(({ n, no }) => {
        const conta = comFilhos ? no.subtree : no.own;
        const estado = estadoDaCaixa(no);
        return (
          <li key={no.id} className="tent-item">
            <button type="button" className="tent-linha" data-testid="tentativas-linha" onClick={(e) => abre(no.id, e.currentTarget)}>
              {t("{n}ª · {quando} · {custo}", { n, quando: dataCurta(no.own.startedAt), custo: usd(conta.nanoUsd, conta.missing) })}
            </button>
            <span className="tent-sub">
              <span data-testid="tentativas-motivo">{estado.motivo ? motivoCurto(estado.motivo) : traduz(estado.texto)}</span>
              <a className="tent-trace" href={`/traces/${no.id}`}>
                {t("Abrir o trace")}
              </a>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Celular: as anteriores embaixo da linha do trabalho. */
export function Anteriores({ trabalho, comFilhos, abre }: { trabalho: Trabalho; comFilhos: boolean; abre: Abre }) {
  useIdioma();
  return (
    <details className="tent-det">
      <summary>{t("{n} antes desta", { n: trabalho.antes.length })}</summary>
      <Linhas trabalho={trabalho} comFilhos={comFilhos} abre={abre} />
    </details>
  );
}

type Props = {
  lista: Lista;
  /** o trabalho do cartão aberto */
  trabalho: Trabalho | undefined;
  comFilhos: boolean;
  /** a caixa do desenho, onde está o cartão */
  desenho: () => HTMLElement | null;
  abrir: (agente: string, voltar: HTMLElement) => void;
};

/** A lista ao lado do cartão (900 px ou mais) ou no pé da janela. Fora do nó do React Flow, na camada de cima. */
export function ListaTentativas({ lista, trabalho, comFilhos, desenho, abrir }: Props) {
  useIdioma();
  const { id, aberta, setAberta } = lista;
  const ref = useRef<HTMLDivElement>(null);
  const faixa = useRef<HTMLElement | null>(null);
  const anteriores = trabalho?.antes.length ?? 0;

  /** data-resta: há linha escondida embaixo (o CSS apaga o fim do texto). */
  const marcaResto = () => {
    const itens = ref.current!.querySelector(".tent-itens");
    ref.current!.toggleAttribute("data-resta", !!itens && itens.scrollHeight - itens.clientHeight - itens.scrollTop > 1);
  };

  /** À direita do cartão; à esquerda se não couber ou se só assim o SUPERVISOR fica à vista; pé com pé; dentro da área. */
  const posiciona = () => {
    const el = ref.current!;
    el.style.top = el.style.left = el.style.maxHeight = "";
    el.querySelector(".tent-itens")?.scrollTo(0, 0);
    marcaResto();
    if (!faixa.current?.isConnected || window.innerWidth < 900) return;
    const f = faixa.current.getBoundingClientRect();
    const c = faixa.current.closest(".react-flow__node")!.getBoundingClientRect();
    const a = faixa.current.closest(".grafo-area")!.getBoundingClientRect();
    const pe = Math.min(c.bottom, a.bottom - 8);
    el.style.maxHeight = `${Math.min(a.height - 16, pe - a.top - 8)}px`;
    const [w, h] = [el.offsetWidth, el.offsetHeight];
    const topo = pe - h;
    const [dir, esq] = [c.right + 8, c.left - 8 - w];
    const chefe = faixa.current.closest(".grafo-area")!.querySelector(".rotulo-supervisor")?.closest(".react-flow__node")?.getBoundingClientRect();
    /** Diz se a lista, naquela posição, taparia o cartão do SUPERVISOR. */
    const cobre = (x: number) => !!chefe && x < chefe.right && x + w > chefe.left && topo < chefe.bottom && topo + h > chefe.top;
    const cabeD = dir + w <= a.right - 8;
    const cabeE = esq >= a.left + 8;
    const direita = (cabeD && !(cobre(dir) && cabeE && !cobre(esq))) || !cabeE;
    el.dataset.lado = direita ? "direita" : "esquerda";
    el.style.left = `${direita ? dir : esq}px`;
    el.style.top = `${topo}px`;
    el.style.setProperty("--seta-y", `${Math.max(12, Math.min(f.top + f.height / 2 - topo - 1, h - 14))}px`);
    marcaResto();
  };

  useLayoutEffect(() => {
    const el = ref.current!;
    if (aberta === null || anteriores === 0) {
      if (el.matches(":popover-open")) el.hidePopover();
      return;
    }
    faixa.current = desenho()?.querySelector<HTMLElement>(`.react-flow__node[data-id="${aberta}"] .tent-faixa`) ?? null;
    if (!el.matches(":popover-open")) el.showPopover();
    posiciona();
  }, [aberta, anteriores]);

  // o trabalho sumiu (outra execução, árvore nova): a lista não fica marcada como aberta
  useEffect(() => {
    if (aberta !== null && anteriores === 0) setAberta(null);
  }, [aberta, anteriores]);

  useEffect(() => {
    if (aberta === null) return;
    // um quadro depois: o desenho se reenquadra no mesmo resize
    /** Reposiciona a lista no quadro seguinte ao redimensionar. */
    const refaz = () => requestAnimationFrame(posiciona);
    window.addEventListener("resize", refaz);
    return () => window.removeEventListener("resize", refaz);
  }, [aberta]);

  /** Teclado da lista de tentativas; o Esc não chega ao painel de detalhe. */
  const teclas = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      // o navegador fecha a lista; sem isto o mesmo Esc fecharia também o painel de detalhe
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      return;
    }
    const linhas = [...e.currentTarget.querySelectorAll<HTMLButtonElement>(".tent-linha")];
    const item = (document.activeElement as HTMLElement).closest(".tent-item");
    const i = linhas.findIndex((l) => l.closest(".tent-item") === item);
    let proximo: number;
    if (e.key === "ArrowDown") proximo = Math.min(linhas.length - 1, i + 1);
    else if (e.key === "ArrowUp") proximo = Math.max(0, i - 1);
    else if (e.key === "Home") proximo = 0;
    else if (e.key === "End") proximo = linhas.length - 1;
    else return;
    e.preventDefault();
    linhas[proximo]?.focus();
  };

  return (
    <div
      ref={ref}
      id={id}
      popover="auto"
      role="group"
      aria-label={t("Tentativas anteriores")}
      className="tent-lista"
      data-testid="tentativas-lista"
      onKeyDown={teclas}
      // a rolagem da .tent-itens não sobe: só na captura
      onScrollCapture={marcaResto}
      onToggle={(e) => {
        if (e.newState === "open") {
          e.currentTarget.querySelector<HTMLButtonElement>(".tent-linha")?.focus({ preventScroll: true });
          return;
        }
        const foco = document.activeElement;
        if (foco === null || foco === document.body || e.currentTarget.contains(foco)) faixa.current?.focus({ preventScroll: true });
        setAberta(null);
      }}
    >
      <span className="tent-ponta" data-testid="tentativas-ponta" aria-hidden="true" />
      {aberta !== null && trabalho && (
        <>
          <div className="tent-topo">
            <span>{t("Tentativas anteriores")}</span>
            <button type="button" className="tent-fechar" onClick={() => ref.current!.hidePopover()}>
              {t("Fechar")}
            </button>
          </div>
          <Linhas
            trabalho={trabalho}
            comFilhos={comFilhos}
            abre={(agente) => {
              setAberta(null);
              abrir(String(agente), faixa.current!);
            }}
          />
          <p className="tent-total">
            {t("Total: {n} tentativas", { n: trabalho.tentativa! })} · {usd((comFilhos ? trabalho.subtree : trabalho.own).nanoUsd, (comFilhos ? trabalho.subtree : trabalho.own).missing)}
          </p>
        </>
      )}
    </div>
  );
}
