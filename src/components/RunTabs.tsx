"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { type Chave, t, traduz } from "@/lib/idioma";
import { rotuloNaTela } from "@/lib/nome-da-execucao";
import { papelNaTela } from "@/lib/papel";
import type { TempoDoGrupo } from "@/server/contas-tarefas";
import type { ListedRun, runTree } from "@/server/metrics";
import { ESTIMATIVA } from "./AgentCard";
import { Detail, type Abrir } from "./Detail";
import { Estado } from "./Estado";
import { Graph } from "./Graph";
import { Num } from "./Provenance";
import { AoVivo } from "./AoVivo";
import { useBusca } from "./data";
import { contagem, dateTime, duration, int, usd } from "./format";
import { janelaDoGrupo, reinicioMaisRecente } from "./foto";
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
    /** Refaz os pedidos da lista e da árvore. */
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
  const { nodes, total, totalRuns, root, tempo } = arvore.data;
  const { tokens, nanoUsd, missing } = total;
  // raiz sem ninguém abaixo diz o próprio papel; com filhos, a contagem de sempre
  const raiz = nodes.find((n) => n.id === root);
  const equipe =
    raiz && nodes.length === 1 && raiz.papel !== "supervisor"
      ? `1 ${raiz.papel === "agente" ? t("agente") : papelNaTela(raiz.papel)}`
      : [t("1 SUPERVISOR"), contagem(known.workers, "{n} WORKER", "{n} WORKERS"), contagem(known.judges, "{n} JUIZ", "{n} JUÍZES")].join(" · ");
  // o tempo do grupo: o resumo do servidor, ou os nós somados só sem resumo (a mesma conta da foto)
  const somados = nodes.filter((n) => totalRuns.includes(n.id));
  const { inicio, fim, ms } = janelaDoGrupo(tempo, somados);
  /** Número do cabeçalho com o botão da fonte; sem valor, só o texto. */
  const num = (field: string, valor: unknown, text: string) => (valor === null ? text : <Num text={text} field={field} src={{ field, runs: totalRuns.join(",") }} />);
  return (
    <>
      <h1 className="cab-titulo" data-testid="cab-titulo" data-operacao>{rotuloNaTela(known.label)}</h1>
      <div className="cab-linha">
        {known.parte && (
          <span data-testid="parte-de">
            {t("Chamado por")} <a href={`/?run=${known.parte.root}`} data-operacao>{rotuloNaTela(known.parte.label)}</a>
            {known.parte.semSupervisor && t(", sem SUPERVISOR")}
          </span>
        )}
        <span data-testid="cab-projeto" data-operacao>{known.repo}</span>
        <span data-testid="cab-tempo">
          {t("Início real")}: <time dateTime={inicio ?? undefined}>{num("inicio", inicio, dateTime(inicio))}</time> · {t("Fim")}: <time dateTime={fim ?? undefined}>{num("fim", fim, dateTime(fim))}</time> · {t("Decorrido")}: {num("duracao", ms, duration(ms))}
        </span>
        {tempo && <ResumoDoTempo tempo={tempo} runs={totalRuns} />}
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

/** Qual dos dois `i` abriu o cartão do tempo. */
type Quem = "pausas" | "reinicios";

/**
 * O resumo do tempo do grupo: trabalho, espera, agente-horas, pausas e último reinício. Cada `i` abre o mesmo cartão
 * (em passar o mouse e em focar; o clique fixa; Esc fecha e devolve o foco). O cartão fica na árvore sempre: fechado, tem 0 px.
 * Tradeoff: um leitor de tela lê o conteúdo do cartão fechado; o teste E2E o confere depois de fechado.
 */
export function ResumoDoTempo({ tempo, runs }: { tempo: TempoDoGrupo; runs?: number[] }) {
  useIdioma();
  const sem = t("sem dado");
  const id = useId();
  const [quem, setQuem] = useState<Quem | null>(null);
  const [fixo, setFixo] = useState(false);
  const botoes = useRef<Record<Quem, HTMLButtonElement | null>>({ pausas: null, reinicios: null });
  // ao devolver o foco, o `focus` não pode reabrir o cartão que acabou de fechar
  const devolvendo = useRef(false);
  useEffect(() => {
    if (quem === null) return;
    /** Esc fecha o cartão do tempo e devolve o foco ao "i" que o abriu. */
    const tecla = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const botao = botoes.current[quem];
      setQuem(null);
      setFixo(false);
      devolvendo.current = true;
      botao?.focus();
      devolvendo.current = false;
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [quem]);
  /** Propriedades do botão "i": mouse e foco abrem o cartão, o clique fixa. */
  const gatilho = (q: Quem) => ({
    /** Guarda o botão, para devolver o foco a ele. */
    ref: (el: HTMLButtonElement | null) => {
      botoes.current[q] = el;
    },
    /** Abre o cartão ao passar o mouse, se nenhum está fixado. */
    onMouseEnter: () => {
      if (!fixo) setQuem(q);
    },
    /** Fecha ao tirar o mouse, se não está fixado nem com foco. */
    onMouseLeave: () => {
      if (!fixo && document.activeElement !== botoes.current[q]) setQuem(null);
    },
    /** Abre o cartão ao focar, menos quando o foco só está sendo devolvido. */
    onFocus: () => {
      if (!devolvendo.current) setQuem(q);
    },
    /** Fecha ao perder o foco, se não está fixado. */
    onBlur: () => {
      if (!fixo) setQuem(null);
    },
    /** Fixa o cartão ou, se já fixado neste botão, fecha. */
    onClick: () => {
      if (fixo && quem === q) {
        setQuem(null);
        setFixo(false);
      } else {
        setQuem(q);
        setFixo(true);
      }
    },
  });
  const pausas = tempo.pausas;
  const reinicios = tempo.reinicios;
  const ordenados = reinicios === null ? null : [...reinicios].sort((a, b) => Date.parse(b) - Date.parse(a));
  const ultimo = reinicioMaisRecente(reinicios);
  /** Um dos tempos do resumo, com o botão da fonte; sem valor ou sem as execuções, só o texto. */
  const comFonte = (field: string, valor: number | null, chave: "Trabalho: {tempo}" | "Espera: {tempo}" | "Agente-horas: {tempo}") => {
    if (valor === null || !runs) return t(chave, { tempo: valor === null ? sem : duration(valor) });
    // o botão é só o valor (data-metric nunca leva o rótulo): a frase traduzida é partida no lugar dele
    const [antes, depois] = t(chave, { tempo: "\u0000" }).split("\u0000");
    return (
      <>
        {antes}
        <Num text={duration(valor)} field={field} src={{ field, runs: runs.join(",") }} />
        {depois}
      </>
    );
  };
  return (
    <div className="cab-tempo-resumo" data-testid="cab-resumo-tempo">
      <span data-testid="cab-trabalho">{comFonte("trabalho-resumo", tempo.trabalhoMs, "Trabalho: {tempo}")}</span>
      <span data-testid="cab-espera">{comFonte("espera-resumo", tempo.esperaMs, "Espera: {tempo}")}</span>
      <span data-testid="cab-agente-horas">{comFonte("agente-horas-resumo", tempo.agenteHorasMs, "Agente-horas: {tempo}")}</span>
      <span data-testid="cab-pausas">
        {pausas === null ? t("Pausas: {n}", { n: sem }) : contagem(pausas.length, "{n} pausa", "{n} pausas")}
        <button type="button" className="cab-tempo-ajuda" aria-label={t("Detalhes das pausas")} aria-expanded={quem === "pausas"} aria-controls={`${id}-cartao`} {...gatilho("pausas")}>
          i
        </button>
      </span>
      <span data-testid="cab-reinicio">
        {t("Último reinício: {quando}", { quando: ultimo === null ? (reinicios === null ? sem : t("nenhum")) : dateTime(ultimo) })}
        <button type="button" className="cab-tempo-ajuda" aria-label={t("Detalhes dos reinícios")} aria-expanded={quem === "reinicios"} aria-controls={`${id}-cartao`} {...gatilho("reinicios")}>
          i
        </button>
      </span>
      <div id={`${id}-cartao`} role="tooltip" className="tempo-cartao" data-aberto={quem === null ? "false" : "true"} data-testid="cab-cartao-tempo">
        <span className="tempo-cartao-titulo">{t("Pausas")}</span>
        {pausas === null ? (
          <span>{sem}</span>
        ) : pausas.length === 0 ? (
          <span>{contagem(0, "{n} pausa", "{n} pausas")}</span>
        ) : (
          <ul>
            {pausas.map((p) => (
              <li key={p.inicio}>
                {dateTime(p.inicio)} – {dateTime(p.fim)} · {duration(p.duracaoMs)} · {traduz(p.motivo)}
              </li>
            ))}
          </ul>
        )}
        <span className="tempo-cartao-titulo">{t("Reinícios (UTC−3)")}</span>
        {ordenados === null ? (
          <span>{sem}</span>
        ) : ordenados.length === 0 ? (
          <span>{t("nenhum")}</span>
        ) : (
          <ul>
            {ordenados.map((r, i) => (
              <li key={`${r}-${i}`} data-ultimo={i === 0 ? "true" : undefined}>
                {dateTime(r)}
                {i === 0 && <> · {t("mais recente")}</>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Mesma busca da linha do tempo: só pede a árvore de um id que a lista mostra. */
function TabelaDaExecucao({ run, abrir }: { run: string; abrir: Abrir }) {
  useIdioma();
  const lista = useBusca<{ runs: ListedRun[] }>(`/api/runs?id=${encodeURIComponent(run)}&limit=1`);
  const known = lista.data?.runs.some((r) => String(r.id) === run && abre(r));
  const arvore = useBusca<ReturnType<typeof runTree>>(known ? `/api/runs/${run}/tree` : null);
  /** Refaz os pedidos da lista e da árvore. */
  const tentar = () => {
    lista.tentar();
    arvore.tentar();
  };
  if (lista.data && !known) return <Estado tipo="vazio" texto={t("Execução não encontrada.")} acao={{ rotulo: t("Voltar às execuções"), href: "/execucoes" }} />;
  if (!arvore.data) return arvore.falhou || lista.falhou ? <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} /> : <Estado tipo="carregando" />;
  const tree = arvore.data;
  return <Tabela nodes={tree.nodes} abrir={abrir} />;
}

/** A aba Arquitetura da execução. */
function ArquiteturaDaExecucao({ run, abrir, agente }: { run: string; abrir: Abrir; agente?: string | null }) {
  return <Graph run={run} abrir={abrir} agente={agente} compararTempo />;
}

export const TABS: { id: string; label: Chave; Panel: (props: { run: string; abrir: Abrir; agente?: string | null }) => ReactNode }[] = [
  { id: "arquitetura", label: "Arquitetura", Panel: ArquiteturaDaExecucao },
  { id: "linha", label: "Linha do tempo", Panel: Timeline },
  { id: "tabela", label: "Tabela", Panel: TabelaDaExecucao },
];

/** Página de uma execução: lista, cabeçalho, abas (arquitetura, linha do tempo, tabela) e o painel de detalhe. */
export function RunTabs({ run }: { run: string }) {
  useIdioma();
  const [active, setActive] = useState(0);
  // o painel detail: o agente aberto, o elemento que recebe o foco ao fechar (só desta execução) e a vez, que soma a cada abertura
  const [aberto, setAberto] = useState<{ run: string; agente: string; voltar: HTMLElement; vez: number } | null>(null);
  /** Abre o detalhe de um agente e guarda para onde o foco volta. */
  const abrir: Abrir = (agente, voltar) => setAberto((prev) => ({ run, agente, voltar, vez: (prev?.vez ?? 0) + 1 }));
  const detalhe = aberto?.run === run ? aberto : null;
  /** Setas, Home e End trocam de aba e levam o foco. */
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
