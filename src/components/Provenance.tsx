"use client";
import { Capped } from "./Capped";
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useBusca, useRevision } from "./data";
import { dateTime } from "./format";
import { useIdioma } from "./Idioma";
import { datas, t, traduz } from "@/lib/idioma";

export type Source = Record<string, string | number | undefined>;
type Item = { sourcePath: string; line: number; readAt: string; originRemoved: boolean };

type Actions = { open: (q: Source, owner: string) => void; release: (owner: string) => void };
const Actions = createContext<Actions>({ open: () => {}, release: () => {} });

/** "Ver a fonte": arquivo, linha, regra e hora da leitura do número clicado. */
export function ProvenanceProvider({ children }: { children: ReactNode }) {
  useIdioma();
  // o pedido da fonte e a resposta dele vivem juntos: clicar de novo ou fechar descarta os dois
  const [asked, setAsked] = useState<{ owner: string; query: string; found?: { rule: string; note?: string; items: Item[] } } | null>(null);
  const found = asked?.found;
  const close = () => setAsked(null);
  const actions = useMemo<Actions>(
    () => ({
      open: (q, owner) => {
        const params = new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)]));
        setAsked({ owner, query: String(params) });
      },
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

export function FonteDoIndicador({ nome, significado, regra, periodo, factory, src, href, fontesHref, rotuloBotao, classeBotao, detalhes }: MetadadosDoIndicador) {
  const [modo, setModo] = useState<"hover" | "focus" | "click" | null>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const id = useId();
  const query = new URLSearchParams(Object.entries(src ?? {}).flatMap(([k, v]) => v === undefined || v === "" ? [] : [[k, String(v)]])).toString();
  const aberta = modo !== null;
  const pedido = useBusca<{ rule: string; note?: string; items: Item[] }>(aberta && query ? `/api/provenance?${query}` : null);
  const prova = pedido.data?.items[0];
  const ausente = t("Não registrado pela fonte");
  const espera = aberta && query && !pedido.data && !pedido.falhou ? t("Carregando…") : ausente;

  useEffect(() => {
    const elemento = area.current?.parentElement;
    if (!elemento) return;
    const entra = (e: PointerEvent) => { if (e.pointerType === "mouse") setModo((atual) => atual ?? "hover"); };
    const sai = () => setModo((atual) => atual === "hover" ? null : atual);
    elemento.addEventListener("pointerenter", entra);
    elemento.addEventListener("pointerleave", sai);
    return () => {
      elemento.removeEventListener("pointerenter", entra);
      elemento.removeEventListener("pointerleave", sai);
    };
  }, []);

  useEffect(() => {
    if (!aberta) return;
    const fora = (e: PointerEvent) => {
      if (!area.current?.contains(e.target as Node)) setModo(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      botao.current?.focus({ preventScroll: true });
      setModo(null);
    };
    window.addEventListener("pointerdown", fora);
    window.addEventListener("keydown", esc, true);
    return () => {
      window.removeEventListener("pointerdown", fora);
      window.removeEventListener("keydown", esc, true);
    };
  }, [aberta]);

  return (
    <div className="indicador-fonte" ref={area} onBlur={(e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setModo((atual) => atual === "focus" ? null : atual);
    }}>
      <button
        type="button"
        ref={botao}
        className={classeBotao ? `indicador-info ${classeBotao}` : "indicador-info"}
        aria-label={rotuloBotao ?? `${t("Fonte do número")} · ${nome}`}
        aria-expanded={aberta}
        aria-controls={aberta ? id : undefined}
        onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setModo("focus"); }}
        onClick={() => setModo((atual) => atual === "click" ? null : "click")}
      >
        <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <circle cx="8" cy="8" r="6.5" />
          <path d="M8 7.5v3.75" />
          <circle cx="8" cy="5" r=".8" fill="currentColor" stroke="none" />
        </svg>
      </button>
      {aberta && (
        <div className="indicador-meta" id={id} role="region" aria-label={nome}>
          <div className="indicador-meta-corpo">
            <h3>{nome}</h3>
            <dl>
              <dt>{t("Significado")}</dt><dd>{significado}</dd>
              <dt>{t("Período")}</dt><dd>{periodo}</dd>
              <dt>{t("Factory")}</dt><dd>{factory}</dd>
              <dt>{t("Fonte")}</dt><dd>{prova ? <><code>{prova.sourcePath}:{prova.line}</code>{prova.originRemoved && ` ${t("(origem removida)")}`}</> : espera}</dd>
              <dt>{t("Regra")}</dt><dd>{pedido.data?.rule ? datas(traduz(pedido.data.rule)) : regra ?? espera}</dd>
              <dt>{t("Hora da leitura")}</dt><dd>{prova?.readAt ? dateTime(prova.readAt) : espera}</dd>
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
