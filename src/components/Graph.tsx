"use client";
import "@xyflow/react/dist/style.css";
import { ReactFlow } from "@xyflow/react";
import { layoutGraph } from "@/lib/graph-layout";
import type { RunSummary, runTree } from "@/server/metrics";
import { useJson } from "./data";
import { dateTime, duration, firstLine, usd } from "./format";
import { openable } from "./Runs";

const NONE = "não registrado";
const LABEL = { spawn: "delegou", handoff: "passou a tarefa", participated: "participou", evaluation: "avalia" };
const ROLE: Record<string, string> = { judge: "juiz", supervisor: "supervisor", executor: "worker" };
const cost = (m: { nanoUsd: number | null; missing: number }) => (m.nanoUsd === null ? `custo ${NONE}` : usd(m.nanoUsd, m.missing));
// os cartões são mais altos que o vão do layout: as camadas se afastam e o juiz, o mais alto, ainda sobe
const SPREAD = 1.6;
const JUDGE_LIFT = 100;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function Graph({ run }: { run: string }) {
  // a lista decide se o id pode ser aberto: assim um id inexistente não vira "dados desatualizados"
  const list = useJson<{ runs: RunSummary[] }>("/api/runs");
  const known = list?.runs.some((r) => String(r.id) === run && openable(r));
  const tree = useJson<ReturnType<typeof runTree>>(known ? `/api/runs/${run}/tree` : null);
  if (list && !known) return <p>Execução não encontrada.</p>;
  if (!tree) return <p>Carregando…</p>;

  const { nodes, edges } = layoutGraph(tree.root, tree.nodes, tree.edges);
  const judges = nodes.filter((n) => n.layer === 0).length;
  const workers = nodes.length - judges - 1;
  return (
    <>
      <p data-testid="graph-header">1 supervisor, {count(workers, "worker", "workers")}, {count(judges, "juiz", "juízes")}</p>
      <p data-testid="graph-total">Total (com juízes): {cost(tree.total)}</p>
      {judges > 0 && <p data-testid="graph-judges">Juízes ({judges}): {cost(tree.judges)}</p>}
      <div data-testid="graph" style={{ height: "70vh" }}>
        <ReactFlow
          fitView
          minZoom={0.1}
          nodesDraggable={false}
          nodesConnectable={false}
          nodes={nodes.map((n) => ({
            id: String(n.id),
            position: { x: n.x, y: n.y * SPREAD - (n.layer === 0 ? JUDGE_LIFT : 0) },
            data: {
              label: (
                <div data-testid="node" data-external-id={n.externalId} title={n.name}>
                  <strong>{n.id === tree.root ? "supervisor" : n.layer === 0 ? "juiz" : (ROLE[n.role ?? ""] ?? n.role ?? "worker")}</strong>
                  <div style={{ overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{firstLine(n.name)}</div>
                  <div>modelo: {n.model ?? NONE}</div>
                  <div>temperatura: {n.judgment?.judgeTemperature ?? NONE}</div>
                  <div>
                    contexto máximo: {n.maxContext?.toLocaleString("pt-BR") ?? NONE}
                    {(n.maxContext ?? 0) > 200_000 && <strong> &gt;200k</strong>}
                  </div>
                  {n.hasChildren && n.layer !== 0 ? (
                    <>
                      <div>próprio: {cost(n.own)}</div>
                      <div>com os filhos: {cost(n.subtree)}</div>
                    </>
                  ) : (
                    <div>{cost(n.own)}</div>
                  )}
                  {!n.hasChildren && n.layer !== 0 && <div>sem workers</div>}
                  {n.layer === 0 && (
                    <>
                      {tree.edges.some((e) => e.to === n.id && e.inferred) && <div>ligação: inferida</div>}
                      <div>veredito: {n.judgment?.verdict ?? NONE}</div>
                      <div>passes: {n.judgment?.passes ?? NONE}</div>
                      <div>início: {n.startedAt ? dateTime(n.startedAt) : NONE}</div>
                      <div>duração: {n.startedAt && n.endedAt ? duration(Date.parse(n.endedAt) - Date.parse(n.startedAt)) : NONE}</div>
                      <div>tipo: {n.judgment?.judgeType ?? NONE}</div>
                    </>
                  )}
                </div>
              ),
            },
          }))}
          // o tipo de ligação vai escrito e no traço: não depende de cor
          edges={edges.map((e, i) => ({
            id: String(i),
            source: String(e.from),
            target: String(e.to),
            label: LABEL[e.kind as keyof typeof LABEL],
            style: e.kind === "spawn" ? undefined : { strokeDasharray: e.kind === "evaluation" ? "6 4" : "2 3" },
          }))}
        />
      </div>
    </>
  );
}
