import type { ReactNode } from "react";

const SHOWN = 30;

/** Regra do dono: no máximo 30 linhas à vista; o resto recolhido. */
export function Capped<T>({ items, render }: { items: T[]; render: (list: T[]) => ReactNode }) {
  return (
    <>
      {render(items.slice(0, SHOWN))}
      {items.length > SHOWN && (
        <details>
          <summary>Mais {items.length - SHOWN} itens</summary>
          {render(items.slice(SHOWN))}
        </details>
      )}
    </>
  );
}
