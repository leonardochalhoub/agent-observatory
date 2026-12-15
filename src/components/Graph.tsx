"use client";
import "@xyflow/react/dist/style.css";
import { Panel, ReactFlow, type Edge, type ReactFlowInstance } from "@xyflow/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { COMPACT_W, layoutGraph, openView } from "@/lib/graph-layout";
import { cabecalho } from "@/lib/papel";
import { temperature } from "@/lib/temperature";
import { comHora, tituloDoNo } from "@/lib/titulo";
import type { RunSummary, runTree } from "@/server/metrics";
import type { Source } from "@/server/types";
import { AgentCard, ESTIMATIVA, EspecialistaLinha, useAgentCard, withSubtree } from "./AgentCard";
import type { Abrir } from "./Detail";
import { Estado } from "./Estado";
import { useBusca } from "./data";
import { dateTime, duration, firstLine, usd } from "./format";
import { Num } from "./Provenance";
import { openable } from "./Runs";
import { Spans } from "./Spans";

const NONE = "não registrado";
const LABEL = { spawn: "delegou", handoff: "passou a tarefa", participated: "participou", evaluation: "avalia" };
const STATE = { done: "concluído", failed: "falhou", running: "em andamento", idle: "ocioso", unknown: "desconhecido" };
const cost = (m: { nanoUsd: number | null; missing: number }) => (m.nanoUsd === null ? `equivalente ${NONE}` : usd(m.nanoUsd, m.missing));
// a temperatura vem da regra do provedor, não do ledger; a fonte fica no title e para o leitor de tela
const tempLine = (n: { model: string | null; source: Source }) => {
  const t = temperature(n.model, n.source);
  return (
    <div title={t.source ?? undefined}>
      temperatura: {t.text}
      {t.source && <span className="sr-only"> fonte da temperatura: {t.source}</span>}
    </div>
  );
};

// fora do componente e memorizado por árvore: nó recriado é remedido pelo React Flow, que o esconde por um instante e dispara mouseleave
function build(tree: ReturnType<typeof runTree>) {
  const { nodes, edges, compact } = layoutGraph(tree.root, tree.nodes, tree.edges);
  const judges = nodes.filter((n) => n.layer === 0).length;
  // juiz sem papel legível: o rótulo cru vira português, com o modelo; nomes repetidos na árvore ganham a hora de início
  const titulos = comHora(nodes.map((n) => ({ id: n.id, texto: tituloDoNo({ name: n.name, model: n.model, juiz: n.layer === 0 }), inicio: n.own.startedAt })));
  const fullName = (n: (typeof nodes)[number]) => titulos.get(n.id)!;
  // na face do nó o valor próprio é métrica com fonte; no judge-detail e no sr-only fica texto puro, sem botão
  const own = (n: (typeof nodes)[number], face: boolean, label = "") =>
    face ? (
      <div data-testid="node-own-usd">
        {label}
        <Num text={usd(n.own.nanoUsd, n.own.missing)} src={{ field: "usd", runs: String(n.id) }} field="usd" />
        {/* sem preço o número é "sem dado" (o cartão do agente segue assim); o rótulo do equivalente vai junto */}
        {n.own.nanoUsd === null && ` · ${cost(n.own)}`}
      </div>
    ) : (
      <div>{label}{cost(n.own)}</div>
    );
  const card = (n: (typeof nodes)[number], face = false) => (
    <>
      <div><strong>{n.papel}</strong></div>
      <div className="one-line">{firstLine(fullName(n))}</div>
      <EspecialistaLinha node={n} />
      <div>estado: {STATE[n.status]}{n.statusInferred && " (inferido)"}</div>
      <div>modelo: {n.model ?? NONE}</div>
      {tempLine(n)}
      <div>
        contexto máximo:{" "}
        {/* sem contexto não há chamada a apontar: texto puro, sem botão */}
        {face && n.maxContext !== null ? (
          <Num text={n.maxContext.toLocaleString("pt-BR")} src={{ field: "contexto", runs: String(n.id) }} field="contexto" />
        ) : (
          n.maxContext?.toLocaleString("pt-BR") ?? NONE
        )}
        {(n.maxContext ?? 0) > 200_000 && <strong> &gt;200k</strong>}
      </div>
      {withSubtree(n) ? (
        <>
          {own(n, face, "próprio: ")}
          {face ? (
            <div data-testid="node-subtree-usd">
              com os filhos: <Num text={usd(n.subtree.nanoUsd, n.subtree.missing)} src={{ field: "usd", runs: n.subtreeRuns.join(",") }} field="usd" />
              {n.subtree.nanoUsd === null && ` · ${cost(n.subtree)}`}
            </div>
          ) : (
            <div>com os filhos: {cost(n.subtree)}</div>
          )}
        </>
      ) : (
        own(n, face)
      )}
      {!n.hasChildren && n.layer !== 0 && <div>sem workers</div>}
      {n.layer === 0 && (
        <>
          <div>veredito: {n.judgment?.verdict ?? NONE}</div>
          <div>passes: {n.judgment?.passes ?? NONE}</div>
          <div>início: {n.startedAt ? dateTime(n.startedAt) : NONE}</div>
          <div>duração: {n.startedAt && n.endedAt ? duration(Date.parse(n.endedAt) - Date.parse(n.startedAt)) : NONE}</div>
          <div>tipo: {n.judgment?.judgeType ?? NONE}</div>
          {tree.edges.some((e) => e.inferred && e.to === n.id) && <div>ligação: inferida</div>}
        </>
      )}
    </>
  );
  const flowNodes = nodes.map((n) => ({
    id: String(n.id),
    position: { x: n.x, y: n.y },
    data: {
      label: (
        <div data-testid="node" data-external-id={n.externalId} data-status={n.status} title={fullName(n)}>
          {compact && n.layer === 0 ? (
            <>
              <div aria-hidden="true">
                <strong>juiz</strong>
                {n.judgment?.verdict && <div className="one-line">{n.judgment.verdict}</div>}
                <div className="one-line">{firstLine(fullName(n))}</div>
              </div>
              {/* o texto completo fica para o leitor de tela */}
              <div className="sr-only">{card(n)}</div>
            </>
          ) : (
            card(n, true)
          )}
        </div>
      ),
    },
    // papel e especialista deixam o cartão mais alto (a fileira de baixo está a ROW = 260 px): margem e entrelinha mais justas
    style: { padding: 4, lineHeight: 1.3, ...(compact && n.layer === 0 && { width: COMPACT_W }) },
  }));
  // o tipo de ligação vai escrito e no traço: não depende de cor
  const external = new Map(nodes.map((n) => [n.id, n.externalId]));
  const flowEdges = edges.map((e, i) => ({
    id: String(i),
    source: String(e.from),
    target: String(e.to),
    label: LABEL[e.kind as keyof typeof LABEL],
    style: e.kind === "spawn" ? undefined : { strokeDasharray: e.kind === "evaluation" ? "6 4" : "2 3" },
    domAttributes: { "data-testid": "edge", "data-from": external.get(e.from), "data-to": external.get(e.to), "data-kind": e.kind } as Edge["domAttributes"], // data-* não está no tipo do React Flow
  }));
  return { nodes, compact, judges, card, flowNodes, flowEdges };
}

export function Graph({ run, abrir }: { run: string; abrir: Abrir }) {
  const box = useRef<HTMLDivElement>(null);
  const flow = useRef<ReactFlowInstance | null>(null);
  const view = useRef<{ x: number; y: number; zoom: number } | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  // mouse e teclado em juízes diferentes: vale o último gesto
  const [last, setLast] = useState<"hover" | "focus">("hover");
  // a lista decide se o id pode ser aberto: assim um id inexistente não vira "dados desatualizados"
  const lista = useBusca<{ runs: RunSummary[] }>("/api/runs");
  const list = lista.data;
  const known = list?.runs.some((r) => String(r.id) === run && openable(r));
  const arvore = useBusca<ReturnType<typeof runTree>>(known ? `/api/runs/${run}/tree` : null);
  const tree = arvore.data;
  const graph = useMemo(() => (tree ? build(tree) : null), [tree]);
  // juiz compacto fica só com o judge-detail
  const agent = useAgentCard((id) => !(graph?.compact && graph.nodes.some((n) => n.layer === 0 && String(n.id) === id)));
  // altura da caixa = até o pé do cartão mais baixo no enquadramento de abertura, medido no DOM
  const fit = () => {
    if (!view.current || !graph) return;
    const { y, zoom } = view.current;
    const bottoms = graph.nodes.map((n) => y + (n.y + (box.current?.querySelector<HTMLElement>(`.react-flow__node[data-id="${n.id}"]`)?.offsetHeight ?? 0)) * zoom);
    setHeight(Math.ceil(Math.max(...bottoms)) + 16);
  };
  // árvore trocada (nó que sai ou muda de lugar não avisa por onNodesChange): mede de novo depois de desenhar
  useEffect(() => {
    const frame = requestAnimationFrame(fit);
    return () => cancelAnimationFrame(frame);
  }, [graph]);
  if (list && !known) return <Estado tipo="vazio" texto="Execução não encontrada." acao={{ rotulo: "Voltar às execuções", href: "/" }} />;
  if (!tree || !graph) {
    const tentar = () => {
      lista.tentar();
      arvore.tentar();
    };
    return lista.falhou || arvore.falhou ? <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /> : <Estado tipo="carregando" />;
  }

  const { nodes, compact, judges, card, flowNodes, flowEdges } = graph;
  const header = cabecalho(
    nodes.find((n) => n.id === tree.root)!.papel,
    nodes.filter((n) => n.id !== tree.root).map((n) => n.papel),
  );
  // resumo só entra se o valor não está escrito em um cartão nem na outra linha
  const onCards = new Set(nodes.flatMap((n) => (withSubtree(n) ? [cost(n.own), cost(n.subtree)] : [cost(n.own)])));
  // juízes com chamada entram na linha mesmo sem nó de juiz no grafo (a soma vem da API, não do cartão)
  const showJudges = (judges > 0 || tree.judges.agents > 0) && !onCards.has(cost(tree.judges));
  const showTotal = !onCards.has(cost(tree.total)) && !(showJudges && cost(tree.total) === cost(tree.judges));

  const open = () => {
    // o zoom sai da altura máxima, não da atual: senão a caixa encolhida mudaria o enquadramento seguinte
    view.current = openView(nodes, box.current!.clientWidth, window.innerHeight * 0.7);
    void flow.current?.setViewport(view.current);
    fit();
  };
  const judge = (id: string | null) => (compact ? nodes.find((n) => n.layer === 0 && String(n.id) === id) : undefined);
  const [first, second] = last === "hover" ? [hovered, focused] : [focused, hovered];
  // o mouse parado fora de um juiz não apaga o detalhe do juiz focado
  const detail = judge(first) ?? judge(second);
  const carded = nodes.find((n) => String(n.id) === agent.id);

  return (
    <>
      <p data-testid="graph-header">{header}</p>
      <p className="muted">{ESTIMATIVA}</p>
      {showTotal && <p data-testid="graph-total">Total (com juízes): {cost(tree.total)}</p>}
      {showJudges && <p data-testid="graph-judges">Equivalente em API dos juízes: {cost(tree.judges)}</p>}
      <div
        ref={box}
        data-testid="graph"
        style={{ height: height === null ? "70vh" : `min(70vh, max(360px, ${height}px))` }}
        // o React Flow não expõe foco por nó: o evento sobe até aqui
        onFocus={(e) => {
          setFocused(e.target.closest(".react-flow__node")?.getAttribute("data-id") ?? null);
          setLast("focus");
          // o foco que volta do painel detail (Esc, Fechar) não reabre o cartão do nó
          const vemDoDetalhe = e.relatedTarget instanceof Element && !!e.relatedTarget.closest('[data-testid="detail"]');
          if (!vemDoDetalhe) agent.focus(e);
        }}
        onBlur={() => setFocused(null)}
        onKeyDown={(e) => {
          agent.key(e);
          // Enter ou espaço no próprio nó abre o detalhe; um número dentro do nó é outro gesto
          const no = e.target as HTMLElement;
          if ((e.key === "Enter" || e.key === " ") && no.matches(".react-flow__node")) abrir(no.dataset.id!, no, true);
        }}
      >
        <ReactFlow
          key={run}
          // só na abertura: atualização ao vivo não reenquadra
          onInit={(instance) => {
            flow.current = instance as unknown as ReactFlowInstance;
            open();
          }}
          // nó novo ou remedido: a altura acompanha
          onNodesChange={fit}
          onNodeMouseEnter={(_, node) => {
            setHovered(node.id);
            setLast("hover");
            agent.show(node.id);
          }}
          onNodeMouseLeave={() => setHovered(null)}
          onNodeClick={(event, node) => {
            agent.show(node.id);
            // no toque o cartão abre neste mesmo gesto: focar ou rolar o painel o fecharia
            const toque = (event.nativeEvent as PointerEvent).pointerType === "touch";
            abrir(node.id, box.current!.querySelector<HTMLElement>(`.react-flow__node[data-id="${node.id}"]`)!, toque);
          }}
          onMove={agent.place}
          // sem seleção: o React Flow tiraria o foco do nó no Esc
          elementsSelectable={false}
          minZoom={0.05}
          panOnScroll
          nodesDraggable={false}
          nodesConnectable={false}
          nodes={flowNodes}
          edges={flowEdges}
        >
          <Panel position="top-right">
            <button type="button" aria-label="Aproximar" onClick={() => void flow.current?.zoomIn()}>+</button>{" "}
            <button type="button" aria-label="Afastar" onClick={() => void flow.current?.zoomOut()}>−</button>{" "}
            <button type="button" onClick={() => void flow.current?.fitView()}>Centralizar tudo</button>{" "}
            <button type="button" onClick={open}>Ir ao supervisor</button>
          </Panel>
          {detail && (
            <Panel position="bottom-left" style={{ pointerEvents: "none" }}>
              <div data-testid="judge-detail" className="judge-detail">{card(detail)}</div>
            </Panel>
          )}
        </ReactFlow>
      </div>
      {carded && (
        <AgentCard node={carded} subtreeRunning={nodes.some((n) => n.status === "running" && carded.subtreeRuns.includes(n.id))} state={agent} />
      )}
      <Spans run={run} />
    </>
  );
}
