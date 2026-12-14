"use client";
import { useState, type KeyboardEvent } from "react";
import { Graph } from "./Graph";
import { Timeline } from "./Timeline";

const TABS = [
  { id: "arquitetura", label: "Arquitetura", Panel: Graph },
  { id: "linha", label: "Linha do tempo", Panel: Timeline },
];

export function RunTabs({ run }: { run: string }) {
  const [active, setActive] = useState(0);
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const to: Record<string, number> = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: TABS.length - 1 };
    const next = to[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const i = (next + TABS.length) % TABS.length;
    setActive(i);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[i]!.focus();
  };
  return (
    <>
      <div role="tablist" aria-label="Detalhe da execução" className="tabs" onKeyDown={key}>
        {TABS.map((t, i) => (
          <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} data-testid={`tab-${t.id}`} aria-selected={i === active} aria-controls={`painel-${t.id}`} tabIndex={i === active ? 0 : -1} onClick={() => setActive(i)}>
            {t.label}
          </button>
        ))}
      </div>
      {/* só o painel escolhido é montado: o grafo mede a própria caixa e não pode ficar escondido */}
      {TABS.map(({ id, Panel }, i) => (
        <div key={id} role="tabpanel" id={`painel-${id}`} aria-labelledby={`tab-${id}`} hidden={i !== active}>
          {i === active && <Panel run={run} />}
        </div>
      ))}
    </>
  );
}
