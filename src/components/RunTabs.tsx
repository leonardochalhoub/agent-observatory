"use client";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { type Chave, t } from "@/lib/idioma";
import { papelNaTela } from "@/lib/papel";
import type { ListedRun, runTree } from "@/server/metrics";
import { ESTIMATIVA } from "./AgentCard";
import { Detail, type Abrir } from "./Detail";
import { Estado } from "./Estado";
import { Graph } from "./Graph";
import { Num } from "./Provenance";
import { AoVivo } from "./AoVivo";
import { useBusca } from "./data";
import { contagem, dateTime, duration, int, usd } from "./format";
import { useIdioma } from "./Idioma";
import { Runs } from "./Runs";
import { abre } from "./openable";
import { Tabela } from "./Tabela";
import { Timeline } from "./Timeline";

/** Título, projeto, tempo, contagem e total da execução. Só mostra o que a lista e a árvore dizem: sem dado nunca vira 0. */
function Cabecalho({ run }: { run: string }) {
  useIdioma();
  const lista = useBusca<{ runs: ListedRun[] }>(`/api/runs?id=${encodeURIComponent(run)}&limit=1`);
  const known = lista.data?.runs.find((r) => String(r.id) === run && abre(r));
  const arvore = useBusca<ReturnType<typeof runTree>>(known ? `/api/runs/${run}/tree` : null);
  // execução inexistente não tem cabeçalho de dados: o painel abaixo já diz que não foi encontrada; a pílula segue
  if (lista.data && !known) return <AoVivo />;
  if (!known || !arvore.data) {
    const tentar = () => {
      lista.tentar();
      arvore.tentar();
    };
    return (
      <>
        {lista.falhou || arvore.falhou ? <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} /> : <Estado tipo="carregando" />}
        <AoVivo />
      </>
    );
  }
  const { nodes, total, totalRuns, root } = arvore.data;
  const { tokens, nanoUsd, missing } = total;
  // raiz sem ninguém abaixo diz o próprio papel; com filhos, a contagem de sempre
  const raiz = nodes.find((n) => n.id === root);
  const equipe =
    raiz && nodes.length === 1 && raiz.papel !== "supervisor"
      ? `1 ${raiz.papel === "agente" ? t("agente") : papelNaTela(raiz.papel)}`
      : [t("1 SUPERVISOR"), contagem(known.workers, "{n} WORKER", "{n} WORKERS"), contagem(known.judges, "{n} JUIZ", "{n} JUÍZES")].join(" · ");
  // tempo da árvore somada, não só o da raiz; compara o instante, não o texto
  const somados = nodes.filter((n) => totalRuns.includes(n.id));
  const instantes = (v: (string | null)[]) => v.filter((x): x is string => !!x).sort((a, b) => Date.parse(a) - Date.parse(b));
  const inicio = instantes(somados.map((n) => n.startedAt))[0] ?? null;
  const fim = instantes(somados.map((n) => n.endedAt)).at(-1) ?? null;
  const ms = inicio && fim ? Date.parse(fim) - Date.parse(inicio) : null;
  const num = (field: string, valor: unknown, text: string) => (valor === null ? text : <Num text={text} field={field} src={{ field, runs: totalRuns.join(",") }} />);
  return (
    <>
      <h1 className="cab-titulo" data-testid="cab-titulo" data-operacao>{known.label}</h1>
      <div className="cab-linha">
        {known.parte && (
          <span data-testid="parte-de">
            {t("Chamado por")} <a href={`/?run=${known.parte.root}`} data-operacao>{known.parte.label}</a>
            {known.parte.semSupervisor && t(", sem SUPERVISOR")}
          </span>
        )}
        <span data-testid="cab-projeto" data-operacao>{known.repo}</span>
        <span data-testid="cab-tempo">
          {t("Início real")}: <time dateTime={inicio ?? undefined}>{num("inicio", inicio, dateTime(inicio))}</time> · {t("Decorrido")}: {num("duracao", ms, duration(ms))}
        </span>
        <span data-testid="cab-contagem">{equipe}</span>
        {/* um nó só: o total já está no nó, não se repete aqui; a nota da estimativa vira dica e texto acessível */}
        {nodes.length > 1 && (
          <>
            <span data-testid="cab-total" title={t(ESTIMATIVA)}>
              {tokens.total === null ? t("tokens: sem dado") : <>{num("total", tokens.total, int(tokens.total))} tokens</>} · {t("Equivalente em API:")} {num("usd", nanoUsd, usd(nanoUsd, missing))}
            </span>
            <span className="sr-only">{t(ESTIMATIVA)}</span>
          </>
        )}
      </div>
      <AoVivo />
    </>
  );
}

/** Mesma busca da linha do tempo: só pede a árvore de um id que a lista mostra. */
function TabelaDaExecucao({ run, abrir }: { run: string; abrir: Abrir }) {
  useIdioma();
  const lista = useBusca<{ runs: ListedRun[] }>(`/api/runs?id=${encodeURIComponent(run)}&limit=1`);
  const known = lista.data?.runs.some((r) => String(r.id) === run && abre(r));
  const arvore = useBusca<ReturnType<typeof runTree>>(known ? `/api/runs/${run}/tree` : null);
  const tentar = () => {
    lista.tentar();
    arvore.tentar();
  };
  if (lista.data && !known) return <Estado tipo="vazio" texto={t("Execução não encontrada.")} acao={{ rotulo: t("Voltar às execuções"), href: "/execucoes" }} />;
  if (!arvore.data) return arvore.falhou || lista.falhou ? <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} /> : <Estado tipo="carregando" />;
  const tree = arvore.data;
  return <Tabela nodes={tree.nodes} abrir={abrir} />;
}

export const TABS: { id: string; label: Chave; Panel: (props: { run: string; abrir: Abrir; agente?: string | null }) => ReactNode }[] = [
  { id: "arquitetura", label: "Arquitetura", Panel: Graph },
  { id: "linha", label: "Linha do tempo", Panel: Timeline },
  { id: "tabela", label: "Tabela", Panel: TabelaDaExecucao },
];

export function RunTabs({ run }: { run: string }) {
  useIdioma();
  const [active, setActive] = useState(0);
  // o painel detail: o agente aberto, o elemento que recebe o foco ao fechar (só desta execução) e a vez, que soma a cada abertura
  const [aberto, setAberto] = useState<{ run: string; agente: string; voltar: HTMLElement; vez: number } | null>(null);
  const abrir: Abrir = (agente, voltar) => setAberto((prev) => ({ run, agente, voltar, vez: (prev?.vez ?? 0) + 1 }));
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
    <div className={detalhe ? "zonas com-detalhe" : "zonas"}>
      <aside className="zona-lista" aria-label={t("Execuções")}>
        <Runs />
      </aside>
      <div className="zona-centro">
        <div className="card run-cabecalho" data-testid="run-cabecalho">
          <Cabecalho run={run} />
          <div role="tablist" aria-label={t("Detalhe da execução")} className="tabs" onKeyDown={key}>
            {TABS.map((aba, i) => (
              <button key={aba.id} type="button" role="tab" id={`tab-${aba.id}`} data-testid={`tab-${aba.id}`} aria-selected={i === active} aria-controls={`painel-${aba.id}`} tabIndex={i === active ? 0 : -1} onClick={() => setActive(i)}>
                {t(aba.label)}
              </button>
            ))}
          </div>
        </div>
        {/* só o painel escolhido é montado: o grafo mede a própria caixa e não pode ficar escondido */}
        {TABS.map(({ id, Panel }, i) => (
          <div key={id} role="tabpanel" id={`painel-${id}`} aria-labelledby={`tab-${id}`} hidden={i !== active}>
            {i === active && <Panel run={run} abrir={abrir} agente={detalhe?.agente ?? null} />}
          </div>
        ))}
      </div>
      {detalhe && (
        <Detail
          run={run}
          agente={detalhe.agente}
          vez={detalhe.vez}
          onClose={() => {
            detalhe.voltar.focus();
            setAberto(null);
          }}
        />
      )}
    </div>
  );
}
