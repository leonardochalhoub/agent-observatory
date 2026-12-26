"use client";
import { Capped } from "./Capped";
import { createContext, useContext, useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { useRevision } from "./data";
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
