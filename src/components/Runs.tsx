"use client";
import { Capped } from "./Capped";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { ListedRun, RunSummary } from "@/server/metrics";
import { Estado } from "./Estado";
import { Num } from "./Provenance";
import { useBusca } from "./data";
import { dateTime, SOURCE, STATUS, usd } from "./format";

// quem pode ser aberto: a lista mostra só estes, e o grafo só aceita estes
export const openable = (r: RunSummary) => !r.child && (r.kind === "main" || r.kind === "bot" || (r.source === "fabrica" && r.role === "supervisor"));

// sem acento nem caixa
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// forma e texto dizem o mesmo; o ícone é decorativo (aria-hidden)
const ICONE_STATUS: Record<string, string> = { done: "●", failed: "✕", running: "▶", idle: "○", unknown: "?" };
const COR_STATUS: Record<string, string> = { failed: "var(--color-expense)", running: "var(--color-income)" };
const Selo = ({ icone, cor, children }: { icone: string; cor?: string; children: string }) => (
  <span className="badge" style={cor ? { color: cor } : undefined}>
    <span aria-hidden="true">{icone} </span>
    {children}
  </span>
);

export function Runs() {
  const { data, falhou, tentar } = useBusca<{ runs: ListedRun[] }>("/api/runs");
  const [search, setSearch] = useState("");
  const [onlyWorkers, setOnlyWorkers] = useState(false);
  // o item aberto (?run=) leva aria-current; a lista só aparece sem ?run=, então hoje ninguém o marca
  const aberto = useSearchParams().get("run");
  if (!data) return falhou ? <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /> : <Estado tipo="carregando" linhas={6} />;
  // compara o instante, não o texto (fusos diferentes); sem data vai para o fim
  const at = (r: ListedRun) => Date.parse(r.startedAt ?? "") || 0;
  const runs = data.runs.filter(openable).sort((a, b) => at(b) - at(a));
  const query = fold(search.trim());
  const found = runs.filter(
    (r) => (!onlyWorkers || r.workers > 0) && (!query || [r.label, r.repo, r.branch, r.taskId].some((v) => v && fold(v).includes(query))),
  );
  const filtering = !!query || onlyWorkers;
  const limpar = () => {
    setSearch("");
    setOnlyWorkers(false);
  };
  const items = (list: ListedRun[]) => (
    <ul className="run-lista">
      {list.map((r) => (
        <li key={r.id} className="run-item" data-testid="run-item" data-run-id={r.id} aria-current={String(r.id) === aberto ? "true" : undefined}>
          <a className="run-nome" data-testid="run-nome" href={`/?run=${r.id}`}>{r.label}</a>
          <span className="muted run-projeto" data-testid="run-projeto">{r.repo} · {SOURCE[r.source]}</span>
          <span className="run-selos" data-testid="run-selos">
            {r.workers > 0 && <Selo icone="◆">{plural(r.workers, "worker", "workers")}</Selo>}
            {r.judges > 0 && <Selo icone="◇">{plural(r.judges, "juiz", "juízes")}</Selo>}
            {r.over200k > 0 && <Selo icone="▲">{`${r.over200k} acima de 200k`}</Selo>}
            <Selo icone={ICONE_STATUS[r.status] ?? "○"} cor={COR_STATUS[r.status]}>{STATUS[r.status] ?? r.status}</Selo>
          </span>
          <span className="muted run-data" data-testid="run-data">{dateTime(r.startedAt)}</span>
          <span className="run-custo" data-testid="run-custo">
            {r.nanoUsd === null ? usd(null) : <Num text={usd(r.nanoUsd, r.missing)} field="usd" src={{ field: "usd", runs: r.runIds.join(",") }} />}
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <div className="card run-filtros" data-testid="run-filtros">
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
      <div data-testid="run-list">
        {found.length === 0 ? (
          filtering ? (
            <Estado tipo="vazio" texto="Nenhuma execução neste filtro" acao={{ rotulo: "Limpar filtros", onClick: limpar }} />
          ) : (
            <Estado tipo="vazio" texto="Nenhuma execução registrada." acao={{ rotulo: "Atualizar", onClick: tentar }} />
          )
        ) : (
          <Capped items={found} render={items} />
        )}
      </div>
    </>
  );
}
