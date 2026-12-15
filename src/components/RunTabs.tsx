"use client";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import type { RunSummary, runTree } from "@/server/metrics";
import { Detail, type Abrir } from "./Detail";
import { Estado } from "./Estado";
import { Graph } from "./Graph";
import { useBusca } from "./data";
import { openable } from "./Runs";
import { Tabela } from "./Tabela";
import { Timeline } from "./Timeline";

/** Mesma busca da linha do tempo: só pede a árvore de um id que a lista mostra. */
function TabelaDaExecucao({ run, abrir }: { run: string; abrir: Abrir }) {
  const lista = useBusca<{ runs: RunSummary[] }>("/api/runs");
  const known = lista.data?.runs.some((r) => String(r.id) === run && openable(r));
  const arvore = useBusca<ReturnType<typeof runTree>>(known ? `/api/runs/${run}/tree` : null);
  const tentar = () => {
    lista.tentar();
    arvore.tentar();
  };
  if (lista.data && !known) return <Estado tipo="vazio" texto="Execução não encontrada." acao={{ rotulo: "Voltar às execuções", href: "/" }} />;
  if (!arvore.data) return arvore.falhou || lista.falhou ? <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /> : <Estado tipo="carregando" />;
  const tree = arvore.data;
  return <Tabela nodes={tree.nodes} abrir={abrir} />;
}

export const TABS: { id: string; label: string; Panel: (props: { run: string; abrir: Abrir }) => ReactNode }[] = [
  { id: "arquitetura", label: "Arquitetura", Panel: Graph },
  { id: "linha", label: "Linha do tempo", Panel: Timeline },
  { id: "tabela", label: "Tabela", Panel: TabelaDaExecucao },
];

export function RunTabs({ run }: { run: string }) {
  const [active, setActive] = useState(0);
  // o painel detail: o agente aberto e o elemento que recebe o foco ao fechar (só desta execução)
  const [aberto, setAberto] = useState<{ run: string; agente: string; voltar: HTMLElement; quieto?: boolean } | null>(null);
  const abrir: Abrir = (agente, voltar, quieto) => setAberto({ run, agente, voltar, quieto });
  const detalhe = aberto?.run === run ? aberto : null;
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
          {i === active && <Panel run={run} abrir={abrir} />}
        </div>
      ))}
      {detalhe && (
        <Detail
          run={run}
          agente={detalhe.agente}
          quieto={detalhe.quieto}
          onClose={() => {
            detalhe.voltar.focus();
            setAberto(null);
          }}
        />
      )}
    </>
  );
}
