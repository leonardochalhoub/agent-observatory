"use client";
import { Capped } from "./Capped";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { GrupoDeSoltos, ListedRun } from "@/server/metrics";
import type { TarefaComTotais } from "@/server/tarefas";
import { Estado } from "./Estado";
import { Num } from "./Provenance";
import { useBusca } from "./data";
import { dataCurta, dateTime, diaCurto, STATUS, subtitulo, usd } from "./format";

export { openable } from "./openable";

const PAGINA = 50;
const TAREFA_NUM = /^\d{1,15}$/;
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
  const urlAtual = useSearchParams();
  // ?tarefa=<n> abre já filtrado; depois a tela troca a URL sem recarregar. null = todas as tarefas
  const [tarefa, setTarefa] = useState<string | null>(urlAtual.get("tarefa"));
  // fora do formato numérico o servidor responde 400: a tela não pede e mostra o vazio da tarefa
  const tarefaInvalida = tarefa !== null && !TAREFA_NUM.test(tarefa);
  // o servidor filtra e pagina: a busca, o "só com workers" e a tarefa valem para todas as execuções
  const query = search.trim();
  const params = new URLSearchParams({ limit: String(limite) });
  if (query) params.set("q", query);
  if (onlyWorkers) params.set("workers", "1");
  if (tarefa !== null && !tarefaInvalida) params.set("tarefa", tarefa);
  const { data, falhou, tentar } = useBusca<{ runs: ListedRun[]; count: number; all: number; grupos?: GrupoDeSoltos[]; antigos?: GrupoDeSoltos[] }>(tarefaInvalida ? null : `/api/runs?${params}`);
  // se /api/tarefas falhar, o select fica só com "Todas as tarefas" e a lista segue
  const tarefas = useBusca<{ tarefas: TarefaComTotais[] }>("/api/tarefas").data?.tarefas ?? [];
  const tituloDaTarefa = tarefa === null ? "" : (tarefas.find((t) => String(t.numero) === tarefa)?.titulo ?? `Tarefa ${tarefa}`);
  // o item aberto (?run=) leva aria-current; a lista só aparece sem ?run=, então hoje ninguém o marca
  const aberto = urlAtual.get("run");
  const filtering = !!query || onlyWorkers;
  const limpar = () => {
    setSearch("");
    setOnlyWorkers(false);
    setLimite(PAGINA);
  };
  // troca só o ?tarefa= da URL, sem router.push: a página não recarrega e o resto da URL fica
  const escolherTarefa = (valor: string | null) => {
    setTarefa(valor);
    setLimite(PAGINA);
    const p = new URLSearchParams(window.location.search);
    if (valor === null) p.delete("tarefa");
    else p.set("tarefa", valor);
    const qs = p.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  };
  const vazioDaTarefa = <Estado tipo="vazio" texto="Nenhuma execução para esta tarefa." />;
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
  // com tarefa, `all` já vem filtrado pelo servidor: o contador usa `count`
  const nDaTarefa = tarefaInvalida ? 0 : data?.count;
  const contador =
    tarefa !== null
      ? nDaTarefa === undefined ? "" : `${plural(nDaTarefa, "execução", "execuções")} desta tarefa`
      : data ? `${filtering ? `${data.count} de ` : ""}${plural(data.all, "execução", "execuções")}` : "";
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
        <label htmlFor="filtro-tarefa">Tarefa</label>
        <select id="filtro-tarefa" value={tarefa ?? ""} onChange={(e) => escolherTarefa(e.target.value || null)}>
          <option value="">Todas as tarefas</option>
          {tarefas.map((t) => (
            <option key={t.numero} value={String(t.numero)}>
              {t.titulo}
            </option>
          ))}
        </select>
        {tarefa !== null && (
          <span className="filtro-tarefa-pilula" data-testid="filtro-tarefa-pilula">
            {tituloDaTarefa}
            <button type="button" aria-label="Limpar filtro de tarefa" onClick={() => escolherTarefa(null)}>
              ×
            </button>
          </span>
        )}
        <span className="muted" data-testid="run-count">
          {contador}
        </span>
      </div>
      <div data-testid="run-list">
        {tarefaInvalida ? (
          vazioDaTarefa
        ) : !data ? (
          falhou ? <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /> : <Estado tipo="carregando" linhas={6} />
        ) : data.runs.length === 0 && grupos.length === 0 && antigos.length === 0 ? (
          tarefa !== null ? (
            vazioDaTarefa
          ) : filtering ? (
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
