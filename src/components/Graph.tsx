"use client";
import "@xyflow/react/dist/style.css";
import { BaseEdge, MarkerType, Panel, Position, ReactFlow, getBezierPath, type Edge, type EdgeProps, type ReactFlowInstance } from "@xyflow/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CARD_W, layoutGraph, openView, sobrepoe } from "@/lib/graph-layout";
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
type Posicoes = Map<number, { x: number; y: number }>;
const medido = (nodes: { id: number }[], heights: Map<number, number>) => nodes.every((n) => heights.get(n.id));
// depois da primeira medição completa, o mesmo conjunto de nós fica onde está, salvo se passar a se sobrepor
function manter<N extends { id: number; x: number; y: number }>(nodes: N[], fixas: Posicoes | null, heights: Map<number, number>): N[] {
  if (!fixas || fixas.size !== nodes.length || !nodes.every((n) => fixas.has(n.id))) return nodes;
  const mantidos = nodes.map((n) => ({ ...n, ...fixas.get(n.id)! }));
  return sobrepoe(mantidos, heights) ? nodes : mantidos;
}
const mesmasAlturas = (a: Map<number, number>, b: Map<number, number>) => a.size === b.size && [...b].every(([id, h]) => a.get(id) === h);
// delegação: a ida cheia e o retorno tracejado correm lado a lado, na mesma aresta (um só data-testid="edge")
const RETORNO_DX = 24;
function Criacao({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, label, style, markerEnd, interactionWidth }: EdgeProps) {
  const [ida, labelX, labelY] = getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition });
  const [volta] = getBezierPath({
    sourceX: targetX + RETORNO_DX, sourceY: targetY, sourcePosition: Position.Top,
    targetX: sourceX + RETORNO_DX, targetY: sourceY, targetPosition: Position.Bottom,
  });
  return (
    <>
      <BaseEdge path={ida} label={label} labelX={labelX} labelY={labelY} style={style} markerEnd={markerEnd} interactionWidth={interactionWidth} />
      <BaseEdge path={volta} style={{ ...style, strokeDasharray: "6 4" }} markerEnd={markerEnd} interactionWidth={interactionWidth} />
    </>
  );
}
// fora do componente: tipo de aresta estável entre renderizações
const EDGE_TYPES = { criacao: Criacao };

// fora do componente e memorizado por árvore e alturas medidas: nó recriado é remedido pelo React Flow, que o esconde por um instante e dispara mouseleave
function build(tree: ReturnType<typeof runTree>, heights: Map<number, number>, fixas: Posicoes | null) {
  const layout = layoutGraph(tree.root, tree.nodes, tree.edges, heights);
  const { edges } = layout;
  const nodes = manter(layout.nodes, fixas, heights);
  const judges = nodes.filter((n) => n.layer === 0).length;
  // juiz sem papel legível: o rótulo cru vira português, com o modelo; nomes repetidos na árvore ganham a hora de início
  const titulos = comHora(nodes.map((n) => ({ id: n.id, texto: tituloDoNo({ name: n.name, model: n.model, juiz: n.layer === 0 }), inicio: n.own.startedAt })));
  const fullName = (n: (typeof nodes)[number]) => titulos.get(n.id)!;
  // o valor próprio é métrica com fonte no cartão
  const own = (n: (typeof nodes)[number], label = "") => (
    <div data-testid="node-own-usd">
      {label}
      <Num text={usd(n.own.nanoUsd, n.own.missing)} src={{ field: "usd", runs: String(n.id) }} field="usd" />
      {/* sem preço o número é "sem dado" (o cartão do agente segue assim); o rótulo do equivalente vai junto */}
      {n.own.nanoUsd === null && ` · ${cost(n.own)}`}
    </div>
  );
  const card = (n: (typeof nodes)[number]) => (
    <>
      <div>
        {/* o papel é o texto original; o supervisor sai em maiúsculas só pelo CSS */}
        <strong className={n.id === tree.root && n.papel === "supervisor" ? "rotulo-supervisor" : undefined}>
          {n.layer === 0 ? `Juiz · ${n.judgment?.judgeType ?? NONE}` : n.papel}
        </strong>
      </div>
      <div>{firstLine(fullName(n))}</div>
      <EspecialistaLinha node={n} />
      <div>estado: {STATE[n.status]}{n.statusInferred && " (inferido)"}</div>
      <div>modelo: {n.model ?? NONE}</div>
      {tempLine(n)}
      <div>
        contexto máximo:{" "}
        {/* sem contexto não há chamada a apontar: texto puro, sem botão */}
        {n.maxContext !== null ? (
          <Num text={n.maxContext.toLocaleString("pt-BR")} src={{ field: "contexto", runs: String(n.id) }} field="contexto" />
        ) : (
          NONE
        )}
        {(n.maxContext ?? 0) > 200_000 && <strong> &gt;200k</strong>}
      </div>
      {withSubtree(n) ? (
        <>
          {own(n, "próprio: ")}
          <div data-testid="node-subtree-usd">
            com os filhos: <Num text={usd(n.subtree.nanoUsd, n.subtree.missing)} src={{ field: "usd", runs: n.subtreeRuns.join(",") }} field="usd" />
            {n.subtree.nanoUsd === null && ` · ${cost(n.subtree)}`}
          </div>
        </>
      ) : (
        own(n)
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
  // largura fixa, altura do conteúdo; o supervisor tem a borda mais forte (a dos demais é a normal)
  // supervisor é a raiz da árvore: outro nó com o mesmo papel fica com a borda normal
  const flowNodes = nodes.map((n) => ({
    id: String(n.id),
    position: { x: n.x, y: n.y },
    data: {
      label: (
        <div data-testid="node" className="grafo-no" data-external-id={n.externalId} data-status={n.status} title={fullName(n)}>
          {card(n)}
        </div>
      ),
    },
    style: { width: CARD_W, padding: 4, lineHeight: 1.3, ...(n.id === tree.root && n.papel === "supervisor" && { border: "2px solid var(--color-strong)" }) },
  }));
  // o tipo de ligação vai escrito e no traço: não depende de cor
  const external = new Map(nodes.map((n) => [n.id, n.externalId]));
  const status = new Map(nodes.map((n) => [n.id, n.status]));
  // toda aresta tem ponta; a que chega a um agente em andamento é mais grossa e diz isso no rótulo
  const flowEdges = edges.map((e, i) => {
    const ativa = status.get(e.to) === "running";
    return {
      id: String(i),
      source: String(e.from),
      target: String(e.to),
      type: e.kind === "spawn" ? "criacao" : undefined,
      label: `${LABEL[e.kind as keyof typeof LABEL]}${ativa ? " · em andamento" : ""}`,
      style: { strokeWidth: ativa ? 4 : 2, ...(e.kind !== "spawn" && { strokeDasharray: e.kind === "evaluation" ? "6 4" : "2 3" }) },
      markerEnd: { type: MarkerType.ArrowClosed },
      domAttributes: { "data-testid": "edge", "data-from": external.get(e.from), "data-to": external.get(e.to), "data-kind": e.kind } as Edge["domAttributes"], // data-* não está no tipo do React Flow
    };
  });
  return { nodes, judges, flowNodes, flowEdges };
}

export function Graph({ run, abrir }: { run: string; abrir: Abrir }) {
  const box = useRef<HTMLDivElement>(null);
  const legenda = useRef<HTMLParagraphElement>(null);
  const flow = useRef<ReactFlowInstance | null>(null);
  // instância do React Flow em estado: o onInit chega depois da montagem, então o enquadramento espera por ela
  const [instancia, setInstancia] = useState<ReactFlowInstance | null>(null);
  // a instância que já foi enquadrada: cada uma enquadra uma vez, com as alturas medidas; a atualização ao vivo não reenquadra
  const enquadradaEm = useRef<ReactFlowInstance | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const [heights, setHeights] = useState<Map<number, number>>(() => new Map());
  // a lista decide se o id pode ser aberto: assim um id inexistente não vira "dados desatualizados"
  const lista = useBusca<{ runs: RunSummary[] }>("/api/runs");
  const list = lista.data;
  const known = list?.runs.some((r) => String(r.id) === run && openable(r));
  const arvore = useBusca<ReturnType<typeof runTree>>(known ? `/api/runs/${run}/tree` : null);
  const tree = arvore.data;
  const fixas = useRef<Posicoes | null>(null);
  const graph = useMemo(() => (tree ? build(tree, heights, fixas.current) : null), [tree, heights]);
  useEffect(() => {
    if (graph && medido(graph.nodes, heights)) fixas.current = new Map(graph.nodes.map((n) => [n.id, { x: n.x, y: n.y }]));
  }, [graph]);
  const agent = useAgentCard(() => true);

  // altura da caixa = a janela menos o que está acima dela e a legenda (abaixo da caixa, com 8 px de margem); mínimo de 440 px a partir de 900 px de largura, 360 px abaixo disso
  useLayoutEffect(() => {
    if (!box.current) return;
    const ajusta = () => setHeight(Math.max(window.innerWidth >= 900 ? 440 : 360, window.innerHeight - (box.current!.getBoundingClientRect().top + window.scrollY) - (legenda.current?.offsetHeight ?? 0) - 8));
    ajusta();
    window.addEventListener("resize", ajusta);
    return () => window.removeEventListener("resize", ajusta);
  }, [graph]);
  // altura real de cada cartão (offsetHeight não sofre o zoom): o layout depende dela e só muda quando ela muda
  const medir = () => {
    const next = new Map<number, number>();
    box.current?.querySelectorAll<HTMLElement>(".react-flow__node").forEach((el) => next.set(Number(el.dataset.id), el.offsetHeight));
    setHeights((prev) => (mesmasAlturas(prev, next) ? prev : next));
  };
  // árvore nova: mede de novo depois de desenhar (nó que entra não avisa por onNodesChange sem remedir)
  useEffect(() => {
    const frame = requestAnimationFrame(medir);
    return () => cancelAnimationFrame(frame);
  }, [graph]);
  // o enquadramento de abertura acontece uma vez, com as alturas medidas; depois disso nada chama setViewport
  useEffect(() => {
    if (!instancia || enquadradaEm.current === instancia || !graph || !box.current || height === null || !medido(graph.nodes, heights)) return;
    enquadradaEm.current = instancia;
    void instancia.setViewport(openView(graph.nodes, box.current.clientWidth, box.current.clientHeight));
  }, [instancia, graph, height, heights]);
  if (list && !known) return <Estado tipo="vazio" texto="Execução não encontrada." acao={{ rotulo: "Voltar às execuções", href: "/" }} />;
  if (!tree || !graph) {
    const tentar = () => {
      lista.tentar();
      arvore.tentar();
    };
    return lista.falhou || arvore.falhou ? <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /> : <Estado tipo="carregando" />;
  }

  const { nodes, judges, flowNodes, flowEdges } = graph;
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
    void flow.current?.setViewport(openView(nodes, box.current!.clientWidth, box.current!.clientHeight));
  };
  const carded = nodes.find((n) => String(n.id) === agent.id);

  return (
    <>
      <div className="grafo-resumo">
        <p data-testid="graph-header">{header}</p>
        <p className="muted">{ESTIMATIVA}</p>
        {showTotal && <p data-testid="graph-total">Total (com juízes): {cost(tree.total)}</p>}
        {showJudges && <p data-testid="graph-judges">Equivalente em API dos juízes: {cost(tree.judges)}</p>}
      </div>
      <div
        ref={box}
        className="graph"
        data-testid="graph"
        style={height === null ? undefined : { height }}
        // o React Flow não expõe foco por nó: o evento sobe até aqui
        onFocus={(e) => {
          // o foco que volta do painel detail (Esc, Fechar) não reabre o cartão do nó
          const vemDoDetalhe = e.relatedTarget instanceof Element && !!e.relatedTarget.closest('[data-testid="detail"]');
          if (!vemDoDetalhe) agent.focus(e);
        }}
        onKeyDown={(e) => {
          agent.key(e);
          // Enter ou espaço no próprio nó abre o detalhe; um número dentro do nó é outro gesto
          const no = e.target as HTMLElement;
          if ((e.key === "Enter" || e.key === " ") && no.matches(".react-flow__node")) abrir(no.dataset.id!, no, true);
        }}
      >
        <ReactFlow
          key={run}
          onInit={(instance) => {
            flow.current = instance as unknown as ReactFlowInstance;
            setInstancia(flow.current);
          }}
          // nó novo ou remedido: as alturas acompanham
          onNodesChange={medir}
          onNodeMouseEnter={(_, node) => agent.show(node.id)}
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
          edgeTypes={EDGE_TYPES}
        >
          <Panel position="top-right">
            <button type="button" aria-label="Aproximar" onClick={() => void flow.current?.zoomIn()}>+</button>{" "}
            <button type="button" aria-label="Afastar" onClick={() => void flow.current?.zoomOut()}>−</button>{" "}
            <button type="button" onClick={() => void flow.current?.fitView()}>Centralizar tudo</button>{" "}
            <button type="button" onClick={open}>Ir ao supervisor</button>
          </Panel>
        </ReactFlow>
      </div>
      <p ref={legenda} className="muted grafo-legenda" data-testid="graph-legend">Linha cheia: delegou · linha tracejada: retorno</p>
      {carded && <AgentCard node={carded} subtreeRunning={nodes.some((n) => n.status === "running" && carded.subtreeRuns.includes(n.id))} state={agent} />}
      <Spans run={run} />
    </>
  );
}
