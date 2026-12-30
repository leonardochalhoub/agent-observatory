"use client";
import { type ReactNode, type SyntheticEvent, useState } from "react";
import { t } from "@/lib/idioma";

/**
 * Como `Capped`, mas o resto vem do servidor: `more` é chamado uma vez, na primeira vez que o recolhido abre.
 * O recolhido traz primeiro as linhas que já vieram (de `shown` em diante) e depois as do servidor.
 */
export function CappedRemoto<T>({ items, total, more, render, shown = 30 }: { items: T[]; total: number; more: () => Promise<T[]>; render: (list: T[]) => ReactNode; shown?: number }) {
  const [rest, setRest] = useState<T[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [asked, setAsked] = useState(false);
  /** Na primeira vez que o recolhido abre, pede o resto ao servidor; se falhar, a tela avisa. */
  const onToggle = (e: SyntheticEvent<HTMLDetailsElement>) => {
    if (!e.currentTarget.open || asked) return;
    setAsked(true);
    more().then(setRest, () => setFailed(true));
  };
  const recolhido = [...items.slice(shown), ...(rest ?? [])];
  return (
    <>
      {render(items.slice(0, shown))}
      {total > shown && (
        <details onToggle={onToggle}>
          <summary>{t("Mais {n} itens", { n: total - shown })}</summary>
          {recolhido.length > 0 && render(recolhido)}
          {failed ? <p className="muted">{t("Não foi possível carregar o resto.")}</p> : !rest && <p className="muted">{t("Carregando…")}</p>}
        </details>
      )}
    </>
  );
}
