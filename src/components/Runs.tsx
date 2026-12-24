"use client";
import { Capped } from "./Capped";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { GrupoDeSoltos, ListedRun } from "@/server/metrics";
import type { TarefaComTotais } from "@/server/tarefas";
import { Estado } from "./Estado";
import { RecorteDaLista, useCaminho } from "./Caminho";
import { Num } from "./Provenance";
import { useBusca } from "./data";
import { lePeriodo } from "@/lib/period";
import { dataCurta, dateTime, diaCurto, STATUS, subtitulo, usd } from "./format";

export { openable } from "./openable";

const PAGINA = 50;
const TAREFA_NUM = /^\d{1,15}$/;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** A tarefa de cada execução: a do despacho mais novo que a chamou. Despachos por início, do mais antigo ao mais novo; o último ganha. */
function tarefaDeCadaExecucao(tarefas: TarefaComTotais[]): Map<number, { numero: number; titulo: string }> {
  const inicio = (iso: string | null) => Date.parse(iso ?? "") || 0;
  const despachos = tarefas.flatMap((t) => t.despachos.map((d) => ({ t, d }))).sort((a, b) => inicio(a.d.inicio) - inicio(b.d.inicio));
  const mapa = new Map<number, { numero: number; titulo: string }>();
  for (const { t, d } of despachos) for (const id of d.execucoes) mapa.set(id, { numero: t.numero, titulo: t.titulo });
  return mapa;
}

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
  const { alvo, lista } = useCaminho();
  // ao lado de uma execução aberta (?run=) o endereço é da execução: a tarefa escolhida fica aqui, num state, e o endereço não muda
  const lateral = lista === null;
  const [tarefaLocal, setTarefaLocal] = useState<string | null>(null);
  // na lista, a tarefa e a factory do endereço. null = todas. Tarefa fora do formato numérico vem como texto e não é pedida
  const tarefa = lateral ? tarefaLocal : urlAtual.get("tarefa");
  const factory = !lateral && alvo?.startsWith("factory=") ? alvo.slice("factory=".length) : null;
  // fora do formato numérico o servidor responde 400: a tela não pede e mostra o vazio da tarefa
  const tarefaInvalida = tarefa !== null && !TAREFA_NUM.test(tarefa);
  // o servidor filtra e pagina: a busca, o "só com workers" e o recorte (tarefa ou factory) valem para todas as execuções
  const query = search.trim();
  const params = new URLSearchParams({ limit: String(limite) });
  if (query) params.set("q", query);
  if (onlyWorkers) params.set("workers", "1");
  if (tarefa !== null && !tarefaInvalida) params.set("tarefa", tarefa);
  else if (factory) params.set("factory", factory);
  // o atalho do cartão de factory leva o período: a lista é só dele; sem `periodo=` na URL, a lista inteira
  const periodo = lePeriodo(urlAtual.get("periodo"));
  if (periodo !== null && !lateral) params.set("periodo", periodo);
  const { data, falhou, tentar } = useBusca<{ runs: ListedRun[]; count: number; all: number; grupos?: GrupoDeSoltos[]; antigos?: GrupoDeSoltos[] }>(tarefaInvalida ? null : `/api/runs?${params}`);
  // se /api/tarefas falhar, o select fica só com "Todas as tarefas" e a lista segue; na factory, só as tarefas dela
  const tarefas = useBusca<{ tarefas: TarefaComTotais[] }>(factory ? `/api/tarefas?${new URLSearchParams({ factory })}` : "/api/tarefas").data?.tarefas ?? [];
  const tarefaDaExecucao = tarefaDeCadaExecucao(tarefas);
  // o item aberto (?run=) leva aria-current; a lista só aparece sem ?run=, então hoje ninguém o marca
  const aberto = urlAtual.get("run");
  const filtering = !!query || onlyWorkers;
  const limpar = () => {
    setSearch("");
    setOnlyWorkers(false);
    setLimite(PAGINA);
  };
  // na lista, a escolha é o recorte do endereço: troca a URL sem recarregar, e "Todas as tarefas" tira qualquer recorte
  const escolherTarefa = (valor: string | null) => {
    setLimite(PAGINA);
    if (lateral) {
      setTarefaLocal(valor);
      return;
    }
    // com `null` no lugar do state, o Next acompanha a troca: a faixa e as abas leem o recorte novo
    window.history.replaceState(null, "", `${window.location.pathname}${valor === null ? "" : `?tarefa=${valor}`}`);
  };
  const vazioDaTarefa = <Estado tipo="vazio" texto="Nenhuma execução para esta tarefa." />;
  // os atalhos da linha (só na lista larga, por CSS): sem execução aberta ao lado; a tarefa some dentro do recorte de uma tarefa
  const atalhos = (r: ListedRun) => {
    if (aberto !== null) return null;
    const da = tarefa === null ? tarefaDaExecucao.get(r.id) : undefined;
    return (
      <>
        {da && (
          <a className="run-atalho run-tarefa" data-testid="run-tarefa" href={`/tarefas/${da.numero}`} title={da.titulo}>
            {r.label === da.titulo ? "Abrir a tarefa" : `Tarefa: ${da.titulo}`}
          </a>
        )}
        <a className="run-atalho" data-testid="run-traces" href={`/traces?run=${r.id}`}>{plural(r.runIds.length, "trace", "traces")}</a>
      </>
    );
  };
  const items = (list: ListedRun[]) => (
    <ul className="run-lista">
      {list.map((r) => (
        <li key={r.id} className="run-item" data-testid="run-item" data-run-id={r.id} aria-current={String(r.id) === aberto ? "true" : undefined}>
          <a className="run-nome" data-testid="run-nome" href={`/?run=${r.id}`} title={r.label}>{r.label}</a>
          <span className="run-de">
            <span className="muted run-projeto" data-testid="run-projeto" title={subtitulo(r)}>{subtitulo(r)}</span>
            {atalhos(r)}
          </span>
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
  // com recorte (tarefa ou factory), `all` já vem filtrado pelo servidor: o contador usa `count`
  const nDaTarefa = tarefaInvalida ? 0 : data?.count;
  const contador =
    tarefa !== null
      ? nDaTarefa === undefined ? "" : `${plural(nDaTarefa, "execução", "execuções")} desta tarefa`
      : factory !== null
        ? data ? `${plural(data.count, "execução", "execuções")} desta factory` : ""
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
        <RecorteDaLista />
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
          // com filtro ligado, a culpa é dele; sem filtro, o recorte diz que não há nada dele ainda (sem botão de limpar)
          filtering ? (
            <Estado tipo="vazio" texto="Nenhuma execução neste filtro" acao={{ rotulo: "Limpar filtros", onClick: limpar }} />
          ) : tarefa !== null ? (
            vazioDaTarefa
          ) : factory !== null ? (
            <Estado tipo="vazio" texto="Nenhuma execução desta factory ainda." />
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
