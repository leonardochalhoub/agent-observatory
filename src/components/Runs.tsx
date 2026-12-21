"use client";
import { Capped } from "./Capped";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { GrupoDeSoltos, ListedRun } from "@/server/metrics";
import { Estado } from "./Estado";
import { Num } from "./Provenance";
import { useBusca } from "./data";
import { dataCurta, dateTime, SOURCE, STATUS, usd } from "./format";

export { openable } from "./openable";

const PAGINA = 50;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// forma e texto dizem o mesmo; o ícone é decorativo (aria-hidden)
const ICONE_STATUS: Record<string, string> = { done: "●", failed: "✕", running: "▶", idle: "○", unknown: "?" };
const COR_STATUS: Record<string, string> = { failed: "var(--color-expense)", running: "var(--color-income)" };
// com `num`, na coluna estreita só o número fica à vista (.selo-palavra some); o texto inteiro segue no title e no DOM
const Selo = ({ icone, cor, num, children }: { icone: string; cor?: string; num?: number; children: string }) => (
  <span className="badge" style={cor ? { color: cor } : undefined} title={children}>
    <span aria-hidden="true">{icone} </span>
    {num === undefined ? children : (
      <>
        <span>{num}</span>
        <span className="selo-palavra"> {children.slice(String(num).length + 1)}</span>
      </>
    )}
  </span>
);

export function Runs() {
  const [search, setSearch] = useState("");
  const [onlyWorkers, setOnlyWorkers] = useState(false);
  const [limite, setLimite] = useState(PAGINA);
  // o servidor filtra e pagina: a busca e o "só com workers" valem para todas as execuções
  const query = search.trim();
  const params = new URLSearchParams({ limit: String(limite) });
  if (query) params.set("q", query);
  if (onlyWorkers) params.set("workers", "1");
  const { data, falhou, tentar } = useBusca<{ runs: ListedRun[]; count: number; all: number; grupos: GrupoDeSoltos[] }>(`/api/runs?${params}`);
  // o item aberto (?run=) leva aria-current; a lista só aparece sem ?run=, então hoje ninguém o marca
  const aberto = useSearchParams().get("run");
  const filtering = !!query || onlyWorkers;
  const limpar = () => {
    setSearch("");
    setOnlyWorkers(false);
    setLimite(PAGINA);
  };
  // linhas e grupos de soltos na mesma ordem do instante, o mais recente primeiro
  type Entrada = { r: ListedRun } | { g: GrupoDeSoltos };
  const entradas = (d: NonNullable<typeof data>): Entrada[] =>
    [...d.runs.map((r): Entrada => ({ r })), ...(d.grupos ?? []).map((g): Entrada => ({ g }))].sort((a, b) => Date.parse(("r" in a ? a.r.startedAt : a.g.startedAt) ?? "") * -1 - Date.parse(("r" in b ? b.r.startedAt : b.g.startedAt) ?? "") * -1);
  const items = (list: Entrada[]) => (
    <ul className="run-lista">
      {list.map((e) => "g" in e ? (
        <li key={e.g.key} className="run-item run-grupo" data-testid="run-grupo">
          <details>
            <summary data-testid="run-grupo-titulo">{plural(e.g.runs.length, "worker solto", "workers soltos")} · {e.g.repo} · {e.g.dia}</summary>
            <p className="muted" data-testid="run-grupo-motivo">{e.g.motivos.map((m) => `${m.n}: ${m.motivo}`).join(" · ")}</p>
            <ul className="run-lista">{e.g.runs.map((r) => linha(r))}</ul>
          </details>
        </li>
      ) : linha(e.r))}
    </ul>
  );
  const linha = (r: ListedRun) => (
        <li key={r.id} className="run-item" data-testid="run-item" data-run-id={r.id} aria-current={String(r.id) === aberto ? "true" : undefined}>
          <a className="run-nome" data-testid="run-nome" href={`/?run=${r.id}`} title={r.label}>{r.label}</a>
          <span className="muted run-projeto" data-testid="run-projeto" title={`${r.repo} · ${SOURCE[r.source]}${r.solto ? ` · ${r.solto}` : ""}`}>{r.repo} · {SOURCE[r.source]}{r.solto ? ` · ${r.solto}` : ""}</span>
          <span className="run-selos" data-testid="run-selos">
            {r.workers > 0 && <Selo icone="◆" num={r.workers}>{plural(r.workers, "worker", "workers")}</Selo>}
            {r.judges > 0 && <Selo icone="◇" num={r.judges}>{plural(r.judges, "juiz", "juízes")}</Selo>}
            {r.over200k > 0 && <Selo icone="▲" num={r.over200k}>{`${r.over200k} acima de 200k`}</Selo>}
            <Selo icone={ICONE_STATUS[r.status] ?? "○"} cor={COR_STATUS[r.status]}>{STATUS[r.status] ?? r.status}</Selo>
          </span>
          <span className="muted run-data" data-testid="run-data" title={dateTime(r.startedAt)}>{dataCurta(r.startedAt)}</span>
          <span className="run-custo" data-testid="run-custo">
            {r.nanoUsd === null ? usd(null) : <Num text={usd(r.nanoUsd, r.missing)} field="usd" src={{ field: "usd", runs: r.runIds.join(",") }} />}
          </span>
        </li>
  );
  return (
    <>
      <div className="card run-filtros" data-testid="run-filtros">
        <label className="busca">
          Buscar{" "}
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setLimite(PAGINA);
            }}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={onlyWorkers}
            onChange={(e) => {
              setOnlyWorkers(e.target.checked);
              setLimite(PAGINA);
            }}
          />{" "}
          Só com workers
        </label>
        <span className="muted" data-testid="run-count">
          {data ? `${filtering ? `${data.count} de ` : ""}${plural(data.all, "execução", "execuções")}` : ""}
        </span>
      </div>
      <div data-testid="run-list">
        {!data ? (
          falhou ? <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /> : <Estado tipo="carregando" linhas={6} />
        ) : data.runs.length + (data.grupos ?? []).length === 0 ? (
          filtering ? (
            <Estado tipo="vazio" texto="Nenhuma execução neste filtro" acao={{ rotulo: "Limpar filtros", onClick: limpar }} />
          ) : (
            <Estado tipo="vazio" texto="Nenhuma execução registrada." acao={{ rotulo: "Atualizar", onClick: tentar }} />
          )
        ) : (
          <>
            <Capped items={entradas(data)} render={items} />
            {data.count > data.runs.length && (
              <button type="button" data-testid="run-mais" onClick={() => setLimite(limite + PAGINA)}>
                Carregar mais ({data.count - data.runs.length})
              </button>
            )}
          </>
        )}
      </div>
    </>
  );
}
