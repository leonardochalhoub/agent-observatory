"use client";
import { type ReactNode, type SyntheticEvent, useState } from "react";

const SHOWN = 30;

/** Como `Capped`, mas o resto vem do servidor: `more` é chamado uma vez, na primeira vez que o recolhido abre. */
export function CappedRemoto<T>({ items, total, more, render }: { items: T[]; total: number; more: () => Promise<T[]>; render: (list: T[]) => ReactNode }) {
  const [rest, setRest] = useState<T[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [asked, setAsked] = useState(false);
  const onToggle = (e: SyntheticEvent<HTMLDetailsElement>) => {
    if (!e.currentTarget.open || asked) return;
    setAsked(true);
    more().then(setRest, () => setFailed(true));
  };
  return (
    <>
      {render(items.slice(0, SHOWN))}
      {total > SHOWN && (
        <details onToggle={onToggle}>
          <summary>Mais {total - SHOWN} itens</summary>
          {failed ? <p className="muted">Não foi possível carregar o resto.</p> : rest ? render(rest) : <p className="muted">Carregando…</p>}
        </details>
      )}
    </>
  );
}
