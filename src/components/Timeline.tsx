"use client";
import { useMemo } from "react";
import { lanesOf } from "@/lib/timeline";
import type { RunSummary, runTree } from "@/server/metrics";
import { Capped } from "./Capped";
import { useJson } from "./data";
import { Fields } from "./Fields";
import { dateTime, firstLine, STATUS } from "./format";
import { Num } from "./Provenance";
import { openable } from "./Runs";

const LANE_FIELDS = ["duracao", "usd", "total"];
const at = (ms: number | null) => dateTime(ms === null ? null : new Date(ms).toISOString());

export function Timeline({ run }: { run: string }) {
  // mesma regra do grafo: só busca a árvore de um id que a lista mostra
  const list = useJson<{ runs: RunSummary[] }>("/api/runs");
  const known = list?.runs.some((r) => String(r.id) === run && openable(r));
  const tree = useJson<ReturnType<typeof runTree>>(known ? `/api/runs/${run}/tree` : null);
  const line = useMemo(() => (tree ? lanesOf(tree.nodes) : null), [tree]);
  if (list && !known) return <p>Execução não encontrada.</p>;
  if (!tree || !line) return <p>Carregando…</p>;

  const nodes = new Map(tree.nodes.map((n) => [n.id, n]));
  // a fonte do eixo são só as execuções que formam a janela
  const runs = line.lanes.filter((l) => l.bar).map((l) => l.id).join(",");
  // janela de um ponto só: não há proporção a desenhar, fica apenas o traço de início
  const instant = line.fromMs === line.toMs;

  return (
    <>
      <p className="axis">
        <span>Início: <span data-testid="axis-start"><Num text={at(line.fromMs)} src={{ field: "inicio", runs }} /></span></span>
        <span>Fim: <span data-testid="axis-end"><Num text={at(line.toMs)} src={{ field: "fim", runs }} /></span></span>
      </p>
      <Capped
        items={line.lanes}
        render={(shown) => (
          <ul className="timeline">
            {shown.map((l) => (
              <li key={l.id} data-testid="lane" data-external-id={l.externalId}>
                <div className="one-line">
                  <strong>{l.judge ? "juiz" : firstLine(l.name)}</strong>
                  {l.judge && ` ${firstLine(l.name)} · tipo: ${l.tipo ?? "não registrado"}`}
                  {` · ${STATUS[nodes.get(l.id)!.status]}`}
                  {nodes.get(l.id)!.statusInferred && " (inferido)"}
                  {l.reversed && " · horários inconsistentes: fim antes do início"}
                </div>
                <div className="lane" aria-hidden="true">
                  {l.bar && (
                    <>
                      <div data-testid="lane-bar" style={{ left: `${l.left}%`, width: instant ? 0 : `${l.width}%` }} />
                      {/* a barra é a duração exata; o traço só marca o início, para um agente curto não sumir */}
                      <div data-testid="lane-start" style={{ left: `min(${l.left}%, calc(100% - 2px))` }} />
                    </>
                  )}
                </div>
                <Fields metric={nodes.get(l.id)!.own} runs={[l.id]} fields={LANE_FIELDS} running={nodes.get(l.id)!.status === "running"} />
              </li>
            ))}
          </ul>
        )}
      />
    </>
  );
}
