"use client";
import { Capped } from "./Capped";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { GrupoDeSoltos, ListedRun } from "@/server/metrics";
import { Estado } from "./Estado";
import { Num } from "./Provenance";
import { useBusca } from "./data";
import { dataCurta, dateTime, diaCurto, STATUS, subtitulo, usd } from "./format";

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
  const { data, falhou, tentar } = useBusca<{ runs: ListedRun[]; count: number; all: number; grupos?: GrupoDeSoltos[]; antigos?: GrupoDeSoltos[] }>(`/api/runs?${params}`);
  // o item aberto (?run=) leva aria-current; a lista só aparece sem ?run=, então hoje ninguém o marca
  const aberto = useSearchParams().get("run");
  const filtering = !!query || onlyWorkers;
  const limpar = () => {
    setSearch("");
    setOnlyWorkers(false);
    setLimite(PAGINA);
  };
  const items = (list: ListedRun[]) => (
    <ul className="run-lista">
      {list.map((r) => (
        <li key={r.id} className="run-item" data-testid="run-item" data-run-id={r.id} aria-current={String(r.id) === aberto ? "true" : undefined}>
          <a className="run-nome" data-testid="run-nome" href={`/?run=${r.id}`} title={r.label}>{r.label}</a>
          <span className="muted run-projeto" data-testid="run-projeto" title={subtitulo(r)}>{subtitulo(r)}</span>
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
      ))}
    </ul>
  );
  const gruposDoDia = (lista: GrupoDeSoltos[]) => lista.map((g) => (
    <details key={g.key} className="run-grupo" data-testid="run-grupo">
      <summary data-testid="run-grupo-titulo">{plural(g.runs.length, "worker solto", "workers soltos")} · {g.repo} · {diaCurto(g.dia)}</summary>
      <p className="muted run-grupo-motivo" data-testid="run-grupo-motivo">{g.motivos.map((m) => `${m.n}: ${m.motivo}`).join(" · ")}</p>
      {items(g.runs)}
    </details>
  ));
  const grupos = gruposDoDia(data?.grupos ?? []);
  // soltos de antes do registro: um só grupo, recolhido, no fim da lista
  const antigos = data?.antigos ?? [];
  const nAntigos = antigos.reduce((n, g) => n + g.runs.length, 0);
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
        ) : data.runs.length === 0 && grupos.length === 0 && antigos.length === 0 ? (
          filtering ? (
            <Estado tipo="vazio" texto="Nenhuma execução neste filtro" acao={{ rotulo: "Limpar filtros", onClick: limpar }} />
          ) : (
            <Estado tipo="vazio" texto="Nenhuma execução registrada." acao={{ rotulo: "Atualizar", onClick: tentar }} />
          )
        ) : (
          <>
            {grupos}
            <Capped items={data.runs} render={items} />
            {data.count > data.runs.length && (
              <button type="button" data-testid="run-mais" onClick={() => setLimite(limite + PAGINA)}>
                Carregar mais ({data.count - data.runs.length})
              </button>
            )}
            {antigos.length > 0 && (
              <details className="run-grupo" data-testid="run-grupo-antigos">
                <summary data-testid="run-grupo-antigos-titulo">{`Antes do registro de nascimento (21/12): ${plural(nAntigos, "worker", "workers")} sem supervisor conhecido`}</summary>
                {gruposDoDia(antigos)}
              </details>
            )}
          </>
        )}
      </div>
    </>
  );
}
