"use client";
import { createPortal, flushSync } from "react-dom";
import { Capped } from "./Capped";
import { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useBusca, useRevision } from "./data";
import { dateTime } from "./format";
import { useIdioma } from "./Idioma";
import { datas, t, traduz } from "@/lib/idioma";

export type Source = Record<string, string | number | undefined>;
type Item = { sourcePath: string; line: number; readAt: string; originRemoved: boolean };

type Actions = { open: (q: Source, owner: string) => void; release: (owner: string) => void };
const Actions = createContext<Actions>({ open: /** Sem provedor, abrir a fonte não faz nada. */ () => {}, release: /** Sem provedor, soltar a fonte não faz nada. */ () => {} });

/** "Ver a fonte": arquivo, linha, regra e hora da leitura do número clicado. */
export function ProvenanceProvider({ children }: { children: ReactNode }) {
  useIdioma();
  // o pedido da fonte e a resposta dele vivem juntos: clicar de novo ou fechar descarta os dois
  const [asked, setAsked] = useState<{ owner: string; query: string; found?: { rule: string; note?: string; items: Item[] } } | null>(null);
  const found = asked?.found;
  /** Fecha a janela da fonte e descarta o pedido. */
  const close = () => setAsked(null);
  const actions = useMemo<Actions>(
    () => ({
      /** Abre a janela da fonte e pede a regra e as linhas do número, guardando quem pediu. */
      open: (q, owner) => {
        const params = new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)]));
        setAsked({ owner, query: String(params) });
      },
      /** Fecha a janela só se ela ainda for de quem a solta. */
      release: (owner) => setAsked((a) => (a?.owner === owner ? null : a)),
    }),
    [],
  );
  useEffect(() => {
    if (!asked || asked.found) return;
    const { query } = asked;
    const request = new AbortController();
    fetch(`/api/provenance?${query}`, { signal: request.signal })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      // só vale se o pedido ainda é o atual: fechar ou soltar o número não ressuscita a janela
      .then((data) => setAsked((a) => (a === asked ? { ...asked, found: data } : a)))
      .catch(() => setAsked((a) => (a === asked ? null : a)));
    return () => request.abort();
  }, [asked]);
  // Escape vale também com o pedido ainda pendente
  const active = asked !== null;
  useEffect(() => {
    if (!active) return;
    /** Esc fecha a janela da fonte, mesmo com o pedido pendente. */
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      close();
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [active]);
  return (
    <Actions.Provider value={actions}>
      {children}
      {found && (
        <div className="provenance" data-testid="provenance" role="dialog" aria-label={t("Fonte do número")}>
          <button onClick={close}>{t("Fechar")}</button>
          <p>{t("Regra: {regra}", { regra: datas(traduz(found.rule)) })}</p>
          {found.note && <p className="muted">{traduz(found.note)}</p>}
          <Capped
            items={found.items}
            render={(list) => (
          <ul>
            {list.map((i) => (
              <li key={`${i.sourcePath}:${i.line}`}>
                <code>{`${i.sourcePath}:${i.line}`}</code>
                {i.originRemoved && ` ${t("(origem removida)")}`}
                <br />
                {t("Lido em: {quando}", { quando: dateTime(i.readAt || null) })}
              </li>
            ))}
          </ul>
            )}
          />
          {/* com nota (Tarefas e Aceitas), a nota diz que as linhas estão na lista: não há "não registrado" */}
          {!found.items.length && !found.note && <p>{t("Não registrado pela fonte")}</p>}
        </div>
      )}
    </Actions.Provider>
  );
}

/** "Ver a fonte": botão à parte do número (nunca dentro de um link). Abre a mesma janela do `Num`, sem navegar. */
export function VerAFonte({ src, id }: { src: Source; id: string }) {
  const { open, release } = useContext(Actions);
  const owner = useId();
  // como o `Num`: se o recorte muda, a janela desta fonte fecha
  const shown = JSON.stringify(src);
  useEffect(() => () => release(owner), [release, owner, shown]);
  return (
    <button
      type="button"
      className="fonte"
      data-testid="ver-fonte"
      data-fonte={id}
      title={t("Fonte")}
      onClick={(e) => {
        e.stopPropagation();
        open(src, owner);
      }}
      onKeyDown={(e) => e.key !== "Escape" && e.stopPropagation()}
    >
      {t("Ver a fonte")}
    </button>
  );
}

/** Um número de métrica: só o valor, e o clique abre a fonte. */
export function Num({ text, src, field, name }: { text: string; src: Source; field?: string; name?: string }) {
  const { open, release } = useContext(Actions);
  const id = useId();
  // a fonte é deste número: se ele sai da tela ou muda (recorte, valor ou dado novo), ela fecha
  const shown = JSON.stringify([src, text, useRevision()]);
  useEffect(() => () => release(id), [release, id, shown]);
  return (
    <button
      type="button"
      className="num"
      title={t("Fonte")}
      data-metric={name ?? String(src.field)}
      data-field={field}
      aria-description={t("ver a fonte")}
      onClick={(e) => {
        e.stopPropagation();
        open(src, id);
      }}
      onKeyDown={(e) => e.key !== "Escape" && e.stopPropagation()}
    >
      {text}
    </button>
  );
}

type MetadadosDoIndicador = {
  nome: string;
  significado: string;
  cartao?: string;
  valor?: string | null;
  fonteLocal?: { rule: string; note: string };
  horaDaLeitura?: string | null;
  regra?: string;
  periodo: string;
  factory: string;
  src?: Source;
  href?: string;
  fontesHref: string;
  rotuloBotao?: string;
  classeBotao?: string;
  detalhes?: ReactNode;
};

/** Botão de informação de um indicador: significado, período, factory, fonte, regra e hora; o que a fonte não registra aparece como não registrado. */
export function FonteDoIndicador({ nome, significado, cartao, valor, fonteLocal, horaDaLeitura, regra, periodo, factory, src, href, fontesHref, rotuloBotao, classeBotao, detalhes }: MetadadosDoIndicador) {
  const [modo, setModo] = useState<"hover" | "focus" | "click" | null>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  const fecharBotao = useRef<HTMLButtonElement>(null);
  const rolagemAntes = useRef(0);
  const [movel, setMovel] = useState(false);
  const id = useId();
  const query = new URLSearchParams(Object.entries(src ?? {}).flatMap(([k, v]) => v === undefined || v === "" ? [] : [[k, String(v)]])).toString();
  const aberta = modo !== null;
  const pedido = useBusca<{ rule: string; note?: string; source?: string; items: Item[] }>(aberta && query ? `/api/provenance?${query}` : null);
  const prova = pedido.data?.items[0];
  const ausente = t("Não registrado pela fonte");
  const espera = aberta && query && !pedido.data && !pedido.falhou ? t("Carregando…") : ausente;

  useEffect(() => {
    if (!cartao) return;
    const consulta = matchMedia("(max-width: 560px)");
    /** Acompanha se a tela está no tamanho de celular. */
    const atualiza = () => setMovel(consulta.matches);
    atualiza();
    consulta.addEventListener("change", atualiza);
    return () => consulta.removeEventListener("change", atualiza);
  }, [cartao]);

  useLayoutEffect(() => {
    const el = painel.current;
    const ancora = area.current;
    if (!cartao || !aberta || movel || !el || !ancora) return;
    /** Mantém o painel dentro da janela e fora de cima do próprio botão. */
    const reposiciona = () => {
      el.style.removeProperty("inset");
      const box = el.getBoundingClientRect();
      const origem = ancora.getBoundingClientRect();
      let x = Math.max(16, Math.min(box.left, document.documentElement.clientWidth - 16 - box.width));
      const y = Math.max(16, Math.min(box.top, innerHeight - 16 - box.height));
      // o painel alto, puxado para dentro da janela, não pode cair sobre o próprio botão: abrir no hover roubaria o clique
      const alvo = botao.current!.getBoundingClientRect();
      if (x < alvo.right && x + box.width > alvo.left && y < alvo.bottom && y + box.height > alvo.top) {
        x = alvo.left - box.width >= 16 ? alvo.left - box.width : alvo.right;
      }
      el.style.setProperty("inset", `${y - origem.top}px auto auto ${x - origem.left}px`);
    };
    const observador = new ResizeObserver(reposiciona);
    observador.observe(el);
    reposiciona();
    window.addEventListener("resize", reposiciona);
    window.addEventListener("scroll", reposiciona, true);
    return () => {
      observador.disconnect();
      window.removeEventListener("resize", reposiciona);
      window.removeEventListener("scroll", reposiciona, true);
      el.style.removeProperty("inset");
    };
    // a resposta muda a altura do painel: reposiciona no mesmo commit, sem esperar o quadro do ResizeObserver
  }, [aberta, cartao, movel, pedido.data, pedido.falhou]);

  // no celular a abertura rola a página até o painel: guarda a rolagem de antes para devolvê-la ao fechar
  useLayoutEffect(() => {
    if (aberta && movel) rolagemAntes.current = window.scrollY;
  }, [aberta, movel]);

  // no celular o painel entra no fluxo, abaixo da dobra: rola até ele e leva o foco; a resposta muda a altura, então confere de novo
  useLayoutEffect(() => {
    const el = painel.current;
    if (!cartao || !aberta || !movel || !el) return;
    window.scrollBy({ top: el.getBoundingClientRect().top - 16, behavior: "instant" });
  }, [aberta, cartao, movel, pedido.data, pedido.falhou]);

  useLayoutEffect(() => {
    if (cartao && aberta && movel) painel.current?.focus({ preventScroll: true });
  }, [aberta, cartao, movel]);

  /** Fecha o painel, devolve o foco ao botão e, no celular, a rolagem. */
  const fechar = () => {
    botao.current?.focus({ preventScroll: true });
    // o espaço do fim da página sai junto com o painel: fecha antes e só então devolve a rolagem de antes da abertura
    flushSync(() => setModo(null));
    if (movel) window.scrollTo({ top: rolagemAntes.current, behavior: "instant" });
  };

  useEffect(() => {
    const elemento = area.current?.parentElement;
    if (!elemento) return;
    /** Abre o painel ao passar o mouse, fora do celular. */
    const entra = (e: PointerEvent) => { if (!movel && e.pointerType === "mouse") setModo((atual) => atual ?? "hover"); };
    /** Fecha o painel aberto só pelo mouse quando ele sai. */
    const sai = () => setModo((atual) => atual === "hover" ? null : atual);
    elemento.addEventListener("pointerenter", entra);
    elemento.addEventListener("pointerleave", sai);
    return () => {
      elemento.removeEventListener("pointerenter", entra);
      elemento.removeEventListener("pointerleave", sai);
    };
  }, [movel]);

  useEffect(() => {
    if (!aberta) return;
    /** Fecha o painel no toque ou clique fora dele. */
    const fora = (e: PointerEvent) => {
      if (!area.current?.contains(e.target as Node) && !painel.current?.contains(e.target as Node)) setModo(null);
    };
    /** Esc fecha o painel e devolve o foco. */
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      fechar();
    };
    window.addEventListener("pointerdown", fora);
    window.addEventListener("keydown", esc, true);
    return () => {
      window.removeEventListener("pointerdown", fora);
      window.removeEventListener("keydown", esc, true);
    };
  }, [aberta]);

  const regraDoCartao = pedido.data?.rule ?? fonteLocal?.rule;
  const calculo = regraDoCartao ? datas(traduz(regraDoCartao)) : regra ?? espera;
  const fonteDoCartao = pedido.data?.source ?? fonteLocal?.note;
  const destinoMovel = cartao && movel ? area.current?.closest(cartao === "tempo" ? ".tempos" : ".indicadores") : null;
  const acabamento = cartao && aberta && (
    <div ref={painel} className="indicador-meta indicador-meta-acabamento" data-indicador={cartao} id={id} role="region" aria-label={nome} tabIndex={-1}>
      <div className="indicador-meta-topo">
        <h3>{nome}</h3>
        <button type="button" ref={fecharBotao} onClick={fechar} onKeyDown={(e) => {
          if (movel && e.key === "Tab" && e.shiftKey) {
            e.preventDefault();
            botao.current?.focus();
          }
        }}>{t("Fechar")}</button>
      </div>
      <div className="indicador-meta-rolagem">
        <strong className="indicador-meta-valor">{valor && valor !== "–" ? valor : cartao === "tempo" && fonteLocal ? t("Sem dado") : ausente}</strong>
        <dl>
          <div><dt>{t("Período")}</dt><dd>{periodo}</dd></div>
          <div><dt>{t("Factory")}</dt><dd>{factory}</dd></div>
          <div><dt>{t("Fonte")}</dt><dd>{fonteDoCartao ? traduz(fonteDoCartao) : espera}</dd></div>
          <div>
            <dt>{t("Cálculo")}</dt>
            <dd>
              <p><b>{t("Significado")}</b> {significado.replace(/\.$/, "")} · <b>{t("Regra")}</b> {calculo}</p>
            </dd>
          </div>
          <div><dt>{t("Hora da leitura")}</dt><dd>{horaDaLeitura ? dateTime(horaDaLeitura) : ausente}</dd></div>
        </dl>
        {pedido.data?.note && <p>{traduz(pedido.data.note)}</p>}
        {detalhes}
      </div>
      <div className="indicador-meta-acoes">
        {href && <a className="indicador-meta-lista" href={href}>{t("Abrir lista de {indicador}", { indicador: nome })}</a>}
        <a className="indicador-meta-fontes" href={fontesHref}>{t("Fontes dos Dados")}</a>
      </div>
    </div>
  );

  return (
    <div className="indicador-fonte" ref={area} onBlur={(e) => {
      if (!e.currentTarget.contains(e.relatedTarget) && !painel.current?.contains(e.relatedTarget)) setModo((atual) => atual === "focus" ? null : atual);
    }}>
      <button
        type="button"
        ref={botao}
        className={classeBotao ? `indicador-info ${classeBotao}` : "indicador-info"}
        aria-label={rotuloBotao ?? `${t("Fonte do número")} · ${nome}`}
        aria-expanded={aberta}
        aria-controls={aberta ? id : undefined}
        onKeyDown={(e) => {
          if (movel && aberta && e.key === "Tab" && !e.shiftKey) {
            e.preventDefault();
            fecharBotao.current?.focus();
          }
        }}
        onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setModo("focus"); }}
        onClick={() => {
          if (movel && modo === "click") fechar();
          else setModo((atual) => atual === "click" ? null : "click");
        }}
      >
        <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <circle cx="8" cy="8" r="6.5" />
          <path d="M8 7.5v3.75" />
          <circle cx="8" cy="5" r=".8" fill="currentColor" stroke="none" />
        </svg>
      </button>
      {destinoMovel ? createPortal(acabamento, destinoMovel) : acabamento}
      {aberta && !cartao && (
        <div className="indicador-meta" id={id} role="region" aria-label={nome}>
          <div className="indicador-meta-corpo">
            <h3>{nome}</h3>
            <dl>
              <dt>{t("Significado")}</dt><dd>{significado}</dd>
              <dt>{t("Período")}</dt><dd>{periodo}</dd>
              <dt>{t("Factory")}</dt><dd>{factory}</dd>
              <dt>{t("Fonte")}</dt><dd>{prova ? <><code>{prova.sourcePath}:{prova.line}</code>{prova.originRemoved && ` ${t("(origem removida)")}`}</> : fonteDoCartao ? traduz(fonteDoCartao) : espera}</dd>
              <dt>{t("Regra")}</dt><dd>{pedido.data?.rule ? datas(traduz(pedido.data.rule)) : regra ?? espera}</dd>
              <dt>{t("Hora da leitura")}</dt><dd>{horaDaLeitura ? dateTime(horaDaLeitura) : prova?.readAt ? dateTime(prova.readAt) : espera}</dd>
            </dl>
            {pedido.data?.note && <p>{traduz(pedido.data.note)}</p>}
            {detalhes}
          </div>
          {href && <a href={href}>{t("Abrir lista")}</a>}
          <a className="indicador-meta-fontes" href={fontesHref}>{t("Fontes dos Dados")}</a>
        </div>
      )}
    </div>
  );
}
