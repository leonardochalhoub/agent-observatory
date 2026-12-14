"use client";
import type { RunSummary } from "@/server/metrics";
import { useJson } from "./data";
import { dateTime, firstLine, SOURCE } from "./format";

// mínimo para escolher a execução; busca e filtros são da folha exec-lista, o componente dos 30 é da lista-30
// quem pode ser aberto: a lista mostra só estes, e o grafo só aceita estes
export const openable = (r: RunSummary) => !r.child && (r.kind === "main" || r.kind === "bot" || (r.source === "fabrica" && r.role === "supervisor"));

export function Runs() {
  const data = useJson<{ runs: RunSummary[] }>("/api/runs");
  if (!data) return <p>Carregando…</p>;
  const runs = data.runs.filter(openable);
  const items = (list: RunSummary[]) => (
    <ul>
      {list.map((r) => (
        <li key={r.id}>
          <a href={`/?run=${r.id}`}>{firstLine(r.name)}</a> · {r.project} · {SOURCE[r.source]} · {dateTime(r.startedAt)}
        </li>
      ))}
    </ul>
  );
  return (
    <>
      {runs.length === 0 && <p>Nenhuma execução registrada.</p>}
      {items(runs.slice(0, 30))}
      {runs.length > 30 && (
        <details>
          <summary>Mais {runs.length - 30} itens</summary>
          {items(runs.slice(30))}
        </details>
      )}
    </>
  );
}
