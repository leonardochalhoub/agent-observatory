"use client";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import type { ListedRun, RunSummary, runTree } from "@/server/metrics";
import { Detail, type Abrir } from "./Detail";
import { Estado } from "./Estado";
import { Graph } from "./Graph";
import { useBusca } from "./data";
import { dateTime, duration, int, usd } from "./format";
import { openable } from "./Runs";
import { Tabela } from "./Tabela";
import { Timeline } from "./Timeline";

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Título, projeto, tempo, contagem e total da execução. Só mostra o que a lista e a árvore dizem: sem dado nunca vira 0. */
function Cabecalho({ run }: { run: string }) {
  const lista = useBusca<{ runs: ListedRun[] }>("/api/runs");
  const known = lista.data?.runs.find((r) => String(r.id) === run && openable(r));
  const arvore = useBusca<ReturnType<typeof runTree>>(known ? `/api/runs/${run}/tree` : null);
  // execução inexistente não tem cabeçalho: o painel abaixo já diz que não foi encontrada
  if (lista.data && !known) return null;
  if (!known || !arvore.data) {
    const tentar = () => {
      lista.tentar();
      arvore.tentar();
    };
    return lista.falhou || arvore.falhou ? <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /> : <Estado tipo="carregando" />;
  }
  const { tokens, nanoUsd } = arvore.data.total;
  const ms = known.startedAt && known.endedAt ? Date.parse(known.endedAt) - Date.parse(known.startedAt) : null;
  return (
    <>
      <h2 className="cab-titulo" data-testid="cab-titulo">{known.label}</h2>
      <p className="cab-linha muted">
        <span data-testid="cab-projeto">{known.repo}</span>
        <span data-testid="cab-tempo">
          <time dateTime={known.startedAt ?? undefined}>{dateTime(known.startedAt)}</time> · {duration(ms)}
        </span>
      </p>
      <p className="cab-linha">
        <span data-testid="cab-contagem">{`1 supervisor · ${plural(known.workers, "worker", "workers")} · ${plural(known.judges, "juiz", "juízes")}`}</span>
        <span data-testid="cab-total">{`${tokens.total === null ? "tokens: sem dado" : `${int(tokens.total)} tokens`} · Equivalente em API: ${usd(nanoUsd)}`}</span>
      </p>
    </>
  );
}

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
      <div className="card run-cabecalho" data-testid="run-cabecalho">
        <a className="ghost" href="/">← Execuções</a>
        <Cabecalho run={run} />
        <div role="tablist" aria-label="Detalhe da execução" className="tabs" onKeyDown={key}>
          {TABS.map((t, i) => (
            <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} data-testid={`tab-${t.id}`} aria-selected={i === active} aria-controls={`painel-${t.id}`} tabIndex={i === active ? 0 : -1} onClick={() => setActive(i)}>
              {t.label}
            </button>
          ))}
        </div>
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
