"use client";
import { useState } from "react";
import type { ListedRun, RunSummary } from "@/server/metrics";
import { useJson } from "./data";
import { dateTime, SOURCE } from "./format";

// quem pode ser aberto: a lista mostra só estes, e o grafo só aceita estes
export const openable = (r: RunSummary) => !r.child && (r.kind === "main" || r.kind === "bot" || (r.source === "fabrica" && r.role === "supervisor"));

// sem acento nem caixa
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function Runs() {
  const data = useJson<{ runs: ListedRun[] }>("/api/runs");
  const [search, setSearch] = useState("");
  const [onlyWorkers, setOnlyWorkers] = useState(false);
  if (!data) return <p>Carregando…</p>;
  // compara o instante, não o texto (fusos diferentes); sem data vai para o fim
  const at = (r: ListedRun) => Date.parse(r.startedAt ?? "") || 0;
  const runs = data.runs.filter(openable).sort((a, b) => at(b) - at(a));
  const query = fold(search.trim());
  const found = runs.filter(
    (r) => (!onlyWorkers || r.workers > 0) && (!query || [r.label, r.repo, r.branch, r.taskId].some((v) => v && fold(v).includes(query))),
  );
  const items = (list: ListedRun[]) => (
    <ul>
      {list.map((r) => (
        <li key={r.id} data-testid="run-item">
          <a href={`/?run=${r.id}`}>{r.label}</a> · {r.repo} · {SOURCE[r.source]} · {dateTime(r.startedAt)}
          {r.workers > 0 && <span className="badge">{plural(r.workers, "worker", "workers")}</span>}
          {r.judges > 0 && <span className="badge">{plural(r.judges, "juiz", "juízes")}</span>}
          {r.over200k > 0 && <span className="badge">{r.over200k} acima de 200k</span>}
        </li>
      ))}
    </ul>
  );
  return (
    <>
      {runs.length === 0 ? (
        <p>Nenhuma execução registrada.</p>
      ) : (
        <>
          <div className="filters">
            <label>
              Buscar <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
            <label>
              <input type="checkbox" checked={onlyWorkers} onChange={(e) => setOnlyWorkers(e.target.checked)} /> Só com workers
            </label>
            <span className="muted" data-testid="run-count">
              {`${query || onlyWorkers ? `${found.length} de ` : ""}${runs.length} execuções`}
            </span>
          </div>
          {found.length === 0 && <p>Nenhuma execução com esse filtro.</p>}
        </>
      )}
      {items(found.slice(0, 30))}
      {found.length > 30 && (
        <details>
          <summary>Mais {found.length - 30} itens</summary>
          {items(found.slice(30))}
        </details>
      )}
    </>
  );
}
