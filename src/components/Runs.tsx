"use client";
import { Capped } from "./Capped";
import { useState } from "react";
import type { ListedRun, RunSummary } from "@/server/metrics";
import { Estado } from "./Estado";
import { useBusca } from "./data";
import { dateTime, SOURCE } from "./format";

// quem pode ser aberto: a lista mostra só estes, e o grafo só aceita estes
export const openable = (r: RunSummary) => !r.child && (r.kind === "main" || r.kind === "bot" || (r.source === "fabrica" && r.role === "supervisor"));

// sem acento nem caixa
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function Runs() {
  const { data, falhou, tentar } = useBusca<{ runs: ListedRun[] }>("/api/runs");
  const [search, setSearch] = useState("");
  const [onlyWorkers, setOnlyWorkers] = useState(false);
  if (!data) return falhou ? <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /> : <Estado tipo="carregando" linhas={6} />;
  // compara o instante, não o texto (fusos diferentes); sem data vai para o fim
  const at = (r: ListedRun) => Date.parse(r.startedAt ?? "") || 0;
  const runs = data.runs.filter(openable).sort((a, b) => at(b) - at(a));
  const query = fold(search.trim());
  const found = runs.filter(
    (r) => (!onlyWorkers || r.workers > 0) && (!query || [r.label, r.repo, r.branch, r.taskId].some((v) => v && fold(v).includes(query))),
  );
  const filtering = !!query || onlyWorkers;
  const items = (list: ListedRun[]) => (
    <ul>
      {list.map((r) => (
        <li key={r.id} data-testid="run-item" data-run-id={r.id}>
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
      <div className="filters">
        <label>
          Buscar <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label>
          <input type="checkbox" checked={onlyWorkers} onChange={(e) => setOnlyWorkers(e.target.checked)} /> Só com workers
        </label>
        <span className="muted" data-testid="run-count">
          {`${filtering ? `${found.length} de ` : ""}${plural(runs.length, "execução", "execuções")}`}
        </span>
      </div>
      {found.length === 0 &&
        (filtering ? (
          <p>Nenhuma execução com esse filtro.</p>
        ) : (
          <Estado tipo="vazio" texto="Nenhuma execução registrada." acao={{ rotulo: "Atualizar", onClick: tentar }} />
        ))}
      <div data-testid="run-list">
        <Capped items={found} render={items} />
      </div>
    </>
  );
}
