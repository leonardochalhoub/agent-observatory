import type { ReactNode } from "react";
import { t } from "@/lib/idioma";

/** Regra do dono: no máximo `shown` linhas à vista (30, se a tela não pedir menos); o resto recolhido. */
export function Capped<T>({ items, render, shown = 30 }: { items: T[]; render: (list: T[]) => ReactNode; shown?: number }) {
  return (
    <>
      {render(items.slice(0, shown))}
      {items.length > shown && (
        <details>
          <summary>{t("Mais {n} itens", { n: items.length - shown })}</summary>
          {render(items.slice(shown))}
        </details>
      )}
    </>
  );
}
