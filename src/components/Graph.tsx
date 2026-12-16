"use client";
import "@xyflow/react/dist/style.css";
import { BaseEdge, getBezierPath, MarkerType, Position, ReactFlow, type Edge, type EdgeProps, type ReactFlowInstance } from "@xyflow/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CARD_W, layoutGraph, openView, sobrepoe } from "@/lib/graph-layout";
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
// ponta em px fixos: não cresce com o traço grosso da aresta ativa
const SETA = { type: MarkerType.ArrowClosed, width: 28, height: 28, color: "var(--muted)", markerUnits: "userSpaceOnUse" };
// retornos que chegam ao mesmo pai, cada um num ponto próprio
const RETORNOS = [48, -48, 72, -72];

// delegação: ida cheia (com o rótulo) e retorno tracejado, do topo do filho à base do pai, ao lado da ida
function Criacao({ sourceX, sourceY, targetX, targetY, markerEnd, style, label, data }: EdgeProps) {
  const dx = data!.dx as number;
  const [ida, labelX, labelY] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition: Position.Bottom, targetPosition: Position.Top });
  const [volta] = getBezierPath({ sourceX: targetX + dx, sourceY: targetY, targetX: sourceX + dx, targetY: sourceY + 2, sourcePosition: Position.Top, targetPosition: Position.Bottom });
  return (
    <>
      <BaseEdge path={ida} markerEnd={markerEnd} style={style} label={label} labelX={labelX} labelY={labelY} />
      <BaseEdge path={volta} markerEnd={markerEnd} style={{ strokeDasharray: "6 4" }} />
    </>
  );
}
const EDGE_TYPES = { criacao: Criacao };

type Posicoes = Map<number, { x: number; y: number }>;
type Linha = { id: number; externalId: string; titulo: string; estado: string; nivel: number };
const medido = (nodes: { id: number }[], heights: Map<number, number>) => nodes.every((n) => heights.get(n.id));
// depois da primeira medição completa, o mesmo conjunto de nós fica onde está, salvo se passar a se sobrepor
function manter<N extends { id: number; x: number; y: number }>(nodes: N[], fixas: Posicoes | null, heights: Map<number, number>): N[] {
  if (!fixas || fixas.size !== nodes.length || !nodes.every((n) => fixas.has(n.id))) return nodes;
  const mantidos = nodes.map((n) => ({ ...n, ...fixas.get(n.id)! }));
  return sobrepoe(mantidos, heights) ? nodes : mantidos;
}
const mesmasAlturas = (a: Map<number, number>, b: Map<number, number>) => a.size === b.size && [...b].every(([id, h]) => a.get(id) === h);

// fora do componente e memorizado por árvore e alturas medidas: nó recriado é remedido pelo React Flow, que o esconde por um instante e dispara mouseleave
function build(tree: ReturnType<typeof runTree>, heights: Map<number, number>, fixas: Posicoes | null) {
  const layout = layoutGraph(tree.root, tree.nodes, tree.edges, heights);
  const { edges } = layout;
  const nodes = manter(layout.nodes, fixas, heights);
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
  const running = new Set(nodes.filter((n) => n.status === "running").map((n) => n.id));
  const retornos = new Map<number, number>();
  const retorno = (pai: number) => {
    const i = retornos.get(pai) ?? 0;
    retornos.set(pai, i + 1);
    return RETORNOS[i % RETORNOS.length]!;
  };
  const flowEdges = edges.map((e, i) => ({
    id: String(i),
    source: String(e.from),
    target: String(e.to),
    ...(e.kind === "spawn" && { type: "criacao", data: { dx: retorno(e.from) } }),
    // aresta ativa: traço mais grosso e texto, sem animação
    label: LABEL[e.kind as keyof typeof LABEL] + (running.has(e.to) ? " · em andamento" : ""),
    style: {
      ...(e.kind !== "spawn" && { strokeDasharray: e.kind === "evaluation" ? "6 4" : "2 3" }),
      ...(running.has(e.to) && { strokeWidth: 3 }),
    },
    markerEnd: SETA,
    domAttributes: { "data-testid": "edge", "data-from": external.get(e.from), "data-to": external.get(e.to), "data-kind": e.kind } as Edge["domAttributes"], // data-* não está no tipo do React Flow
  }));
  // lista em árvore (tela estreita): o supervisor primeiro, fora de grupo; depois juízes e workers, cada um em grupo.
  // workers = tudo que não é juiz, em pré-ordem a partir do supervisor (sub-worker no nível seguinte); nó que ninguém delegou entra no nível 1
  const porId = new Map(nodes.map((n) => [n.id, n]));
  const vistos = new Set<number>();
  const linha = (n: (typeof nodes)[number], nivel: number): Linha => ({ id: n.id, externalId: n.externalId, titulo: firstLine(fullName(n)), estado: STATE[n.status] + (n.statusInferred ? " (inferido)" : ""), nivel });
  // juiz não leva os filhos: o que ele criou (se criou) cai nos workers
  const juizes: Linha[] = [];
  for (const n of nodes) if (n.layer === 0) { vistos.add(n.id); juizes.push(linha(n, 0)); }
  const supervisor: Linha[] = [];
  const raiz = porId.get(tree.root);
  if (raiz) { vistos.add(raiz.id); supervisor.push(linha(raiz, 0)); }
  const trabalhadores: Linha[] = [];
  const visitar = (id: number, nivel: number) => {
    const n = porId.get(id);
    if (!n || vistos.has(id)) return;
    vistos.add(id);
    trabalhadores.push(linha(n, nivel));
    for (const e of edges) if (e.kind === "spawn" && e.from === id) visitar(e.to, nivel + 1);
  };
  for (const e of edges) if (e.kind === "spawn" && e.from === tree.root) visitar(e.to, 1);
  for (const n of nodes) visitar(n.id, 1);
  return { nodes, flowNodes, flowEdges, arvore: { supervisor, juizes, trabalhadores } };
}

const VISIVEIS = 30;
function Arvore({ arvore }: { arvore: ReturnType<typeof build>["arvore"] }) {
  const { supervisor, juizes, trabalhadores } = arvore;
  const todas = [...supervisor, ...juizes, ...trabalhadores];
  // os 30 primeiros da ordem da lista (supervisor incluído) ficam visíveis; o resto vai para "Mais N itens"
  const visiveis = new Set(todas.slice(0, VISIVEIS).map((l) => l.id));
  const item = (l: Linha) => (
    <li key={l.id} data-testid="tree-item" data-tree-id={l.externalId}>
      <div data-testid="tree-nome" style={{ marginLeft: l.nivel * 16 }}>
        {l.titulo} <span className="muted">· {l.estado}</span>
      </div>
    </li>
  );
  const lista = (parte: Linha[]) => <ul>{parte.filter((l) => visiveis.has(l.id)).map(item)}</ul>;
  // grupo recolhível, aberto por padrão; sem integrantes não aparece
  const grupo = (rotulo: string, parte: Linha[]) =>
    parte.length > 0 && (
      <details open>
        <summary>
          {rotulo} ({parte.length})
        </summary>
        {lista(parte)}
      </details>
    );
  const ocultas = todas.slice(VISIVEIS);
  return (
    <div className="graph-tree" data-testid="graph-tree">
      {todas.length === 1 && <p>Esta execução não delegou a ninguém</p>}
      {lista(supervisor)}
      {grupo("Juízes", juizes)}
      {grupo("Workers", trabalhadores)}
      {ocultas.length > 0 && (
        <details>
          <summary>Mais {ocultas.length} itens</summary>
          <ul>{ocultas.map(item)}</ul>
        </details>
      )}
    </div>
  );
}

export function Graph({ run, abrir }: { run: string; abrir: Abrir }) {
  const box = useRef<HTMLDivElement>(null);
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
  // só vale na tela estreita (CSS): a execução em que o botão abriu o grafo
  const [abertoEm, setAbertoEm] = useState<string | null>(null);
  const aberto = abertoEm === run;

  // altura da caixa = a janela menos o que está acima dela; mínimo de 440 px a partir de 900 px de largura, 360 px abaixo disso
  useLayoutEffect(() => {
    if (!box.current) return;
    const ajusta = () => setHeight(Math.max(window.innerWidth >= 900 ? 440 : 360, window.innerHeight - (box.current!.getBoundingClientRect().top + window.scrollY)));
    ajusta();
    window.addEventListener("resize", ajusta);
    return () => window.removeEventListener("resize", ajusta);
  }, [graph, aberto]);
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
  }, [graph, aberto]);
  // o enquadramento de abertura acontece uma vez, com as alturas medidas; depois disso nada chama setViewport
  useEffect(() => {
    if (!instancia || enquadradaEm.current === instancia || !graph || !box.current || height === null || !medido(graph.nodes, heights)) return;
    enquadradaEm.current = instancia;
    void instancia.setViewport(openView(graph.nodes, box.current.clientWidth, box.current.clientHeight, heights));
  }, [instancia, graph, height, heights]);
  if (list && !known) return <Estado tipo="vazio" texto="Execução não encontrada." acao={{ rotulo: "Voltar às execuções", href: "/" }} />;
  if (!tree || !graph) {
    const tentar = () => {
      lista.tentar();
      arvore.tentar();
    };
    return lista.falhou || arvore.falhou ? <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /> : <Estado tipo="carregando" />;
  }

  const { nodes, flowNodes, flowEdges, arvore: grupos } = graph;
  const open = () => {
    void flow.current?.setViewport(openView(nodes, box.current!.clientWidth, box.current!.clientHeight, heights));
  };
  const carded = nodes.find((n) => String(n.id) === agent.id);

  return (
    <>
      <button type="button" className="abrir-grafo" aria-expanded={aberto} onClick={() => setAbertoEm(aberto ? null : run)}>
        Abrir o grafo
      </button>
      {/* fechado, o grafo continua montado e medido (só invisível); a lista vem depois para não empurrar a caixa */}
      <div className={aberto ? "grafo-caixa" : "grafo-caixa fechado"}>
      <div className="graph-bar">
        {/* barra fora da caixa: os botões nunca cobrem um nó */}
        <div data-testid="graph-controls">
          <button type="button" aria-label="Aproximar" onClick={() => void flow.current?.zoomIn()}>+</button>{" "}
          <button type="button" aria-label="Afastar" onClick={() => void flow.current?.zoomOut()}>−</button>{" "}
          <button type="button" onClick={() => void flow.current?.fitView()}>Centralizar tudo</button>{" "}
          <button type="button" onClick={open}>Ir ao supervisor</button>
        </div>
        <p className="muted">{ESTIMATIVA}</p>
        {/* a legenda fica fora da caixa: nunca cobre um nó, e a altura da caixa já a desconta */}
        <p className="muted" data-testid="graph-legend">Linha cheia: delegou. Linha tracejada: retorno ao criador, passagem de tarefa, participação ou avaliação.</p>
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
          edgeTypes={EDGE_TYPES}
          nodes={flowNodes}
          edges={flowEdges}
        />
      </div>
      </div>
      {!aberto && <Arvore arvore={grupos} />}
      {carded &&<AgentCard node={carded} subtreeRunning={nodes.some((n) => n.status === "running" && carded.subtreeRuns.includes(n.id))} state={agent} />}
      <Spans run={run} />
    </>
  );
}
