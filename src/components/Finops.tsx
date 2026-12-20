"use client";
import { Capped } from "./Capped";
import { CappedRemoto } from "./CappedRemoto";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CostStateDiff, FinopsPagina, Metric } from "@/server/metrics";
import type { PeriodKey } from "@/lib/period";
import { dateTime, int, LABELS, signed, value } from "./format";
import { Estado } from "./Estado";
import { Num, type Source } from "./Provenance";

type Result = FinopsPagina;
/** `name` é o texto da linha quando a API o traz (agente); sem ele, o rótulo sai da chave. */
type Row = { key: string; name?: string; metric: Metric };
type Query = { period: PeriodKey; from?: string; to?: string; project?: string };
/** Uma carga inteira: a resposta de /api/finops, o pedido que a gerou e a hora. Sem `data`, a carga falhou. */
type Snapshot = { query: Query; data?: Result; at?: string };
const TIMEOUT_MS = 10_000;
// espera depois da última mudança de filtro, antes de pedir a busca de novo
const DEBOUNCE_MS = 300;
const usdTick = (v: number) => `US$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// tokens no formato compacto pt-BR: 500 mi, 1,5 bi
const compactTick = (v: number) => v.toLocaleString("pt-BR", { notation: "compact" });
const PERIODS = [["dia", "Dia"], ["semana", "Semana"], ["mes", "Mês"], ["6meses", "6 meses"]] as const;
const SERIES = [["input", "var(--chart-1)"], ["output", "var(--chart-8)"], ["cache_write", "var(--chart-2)"], ["cache_read", "var(--chart-5)"]] as const;
const NO_THROTTLE: [] = [];
const BILLING: Record<string, string> = { subscription: "Assinatura", api: "API", unknown: "Desconhecido" };

const bucketLabel = (key: string, year: boolean) => (key.includes("T") ? `${key.slice(11)}h` : `${key.slice(8, 10)}/${key.slice(5, 7)}${year ? `/${key.slice(0, 4)}` : ""}`);
/** Rótulo de cada projeto como o HTML o mostra: nunca "Todos" (a opção sem filtro) nem igual ao de outro. */
function projectLabels(projects: string[]) {
  const used = new Set(["Todos"]);
  return projects.map((p) => {
    const name = p.replace(/\s+/g, " ").trim() || "(sem nome)";
    let label = name === "Todos" ? "Todos (projeto)" : name;
    for (let n = 2; used.has(label); n++) label = `${name} (${n})`;
    used.add(label);
    return [p, label] as const;
  });
}

const chartNumber = (m: Metric, field: string) => {
  if (field === "usd") return m.nanoUsd === null ? null : m.nanoUsd / 1e9;
  const t = m.tokens;
  return field === "input" ? t.input : field === "output" ? t.output : field === "cache_read" ? t.cacheRead : t.cacheWriteShort === null && t.cacheWriteLong === null ? null : (t.cacheWriteShort ?? 0) + (t.cacheWriteLong ?? 0);
};

/**
 * Eixo de 0 a um topo redondo >= `max`: passo de 1, 2, 2,5 ou 5 × 10^n, com 4 a 6 ticks iguais.
 * Passo que não é centavo inteiro fica de fora: US$ mostra dois decimais e repetiria rótulos.
 */
function niceAxis(max: number, minTop: number): number[] {
  const top = Math.max(max, minTop);
  const e = Math.floor(Math.log10(top));
  const steps = [-2, -1, 0, 1].flatMap((d) => [1, 2, 2.5, 5].map((m) => m * 10 ** (e + d)));
  const centavos = (s: number) => Math.abs(s * 100 - Math.round(s * 100)) < 1e-9;
  const step = steps.find((s) => centavos(s) && Math.ceil(top / s) <= 5)!;
  return Array.from({ length: Math.ceil(top / step) + 1 }, (_, i) => i * step);
}

/** Balde ou total sem execução: o texto que o substitui; `null` quando houve chamada. */
const idleText = (m: Metric) => (m.calls === 0 ? "nenhuma execução · US$ 0,00" : null);

/** Uma linha de aviso com o ⚠ à frente; o ícone é decorativo, o texto já diz o aviso. */
const Aviso = ({ children }: { children: ReactNode }) => (
  <li>
    <span data-aviso-icone aria-hidden="true">⚠</span> {children}
  </li>
);

/** A diferença contra o cost-state: número por sentido e, a pedido, a fonte de cada execução. */
function CostState({ diff: { over, behind, above, rows, rowsTotal }, more }: { diff: Result["quality"]["costState"]; more: () => Promise<CostStateDiff[]> }) {
  const [open, setOpen] = useState(false);
  const table = (list: typeof rows) => (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {["Execução", "Projeto", "Modelo", "Diferença (US$)", "Diferença (tokens)", "Linha do cost-state", "Linha do transcript"].map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.id} data-testid="cost-state-row">
              <th scope="row">{r.id}</th>
              <td>{r.project}</td>
              <td>{r.models.join(", ")}</td>
              <td>{signed(r.usd)}</td>
              <td>{int(r.tokens)}</td>
              <td><code>{r.costState}</code></td>
              <td>{r.transcript === null ? "sem chamada local" : <code>{r.transcript}</code>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <Aviso>
      Há diferença para o cost-state do Claude Code.{" "}
      <span>
        {over.runs > 0 && (
          <span>
            O cost-state do Claude Code registra {signed(over.usd)} ({int(over.tokens)} tokens) a mais em {over.runs} {over.runs === 1 ? "execução" : "execuções"}, sem registro nos arquivos locais. O total acima conta só o que tem fonte.{" "}
          </span>
        )}
        {behind.runs > 0 && (
          <span>
            Em {behind.runs} {behind.runs === 1 ? "sessão ainda aberta" : "sessões ainda abertas"} o cost-state está atrasado ({signed(behind.usd)}).{" "}
          </span>
        )}
        {above.runs > 0 && (
          <span>
            Em {above.runs} {above.runs === 1 ? "execução encerrada" : "execuções encerradas"} o painel está acima do cost-state do Claude Code ({signed(above.usd)}).{" "}
          </span>
        )}
      </span>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        ver a fonte
      </button>
      {open && <CappedRemoto items={rows} total={rowsTotal} more={more} render={table} />}
    </Aviso>
  );
}

/** Uma linha por chave, um número por coluna, cada um com a fonte do seu recorte. */
function Rows({ head, rows, fields, label, source, remoto }: { head: string; rows: Row[]; fields: string[]; label: (k: string) => string; source: (k: string) => Source; remoto?: { total: number; more: () => Promise<Row[]> } }) {
  // a tabela de tokens (sem coluna de US$) conta o vazio em tokens
  const idle = (m: Metric) => (idleText(m) && !fields.includes("usd") ? "nenhuma execução · 0 tokens" : idleText(m));
  const table = (list: Row[]) => (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>{head}</th>
            {fields.map((f) => (
              <th key={f}>{LABELS[f]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.key}>
              <th scope="row">{label(r.name ?? r.key)}</th>
              {idle(r.metric) ? (
                <td colSpan={fields.length}>
                  <Num text={idle(r.metric)!} src={{ ...source(r.key), field: fields[0] }} field={fields[0]} />
                </td>
              ) : (
                fields.map((f) => (
                  <td key={f}>
                    <Num text={value(r.metric, f)} src={{ ...source(r.key), field: f }} field={f} />
                  </td>
                ))
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return remoto ? <CappedRemoto items={rows} total={remoto.total} more={remoto.more} render={table} /> : <Capped items={rows} render={table} />;
}

function Chart({ title, rows, series, label, onDay }: { title: string; rows: Row[]; series: (readonly [string, string])[]; label: (k: string) => string; onDay: (day: string) => void }) {
  const [off, setOff] = useState<string[]>([]);
  const on = series.filter(([f]) => !off.includes(f));
  const data = rows.map((r) => ({ key: r.key, label: label(r.key), metric: r.metric, ...Object.fromEntries(on.map(([f]) => [f, chartNumber(r.metric, f)])) }));
  const emUsd = series.some(([f]) => f === "usd");
  // o topo é o maior total empilhado das séries ligadas; sem tokens, o eixo vai a 1 mil
  const maxTotal = rows.reduce((m, r) => Math.max(m, on.reduce((sum, [f]) => sum + (chartNumber(r.metric, f) ?? 0), 0)), 0);
  const ticks = niceAxis(maxTotal, emUsd ? 0.04 : 1000);
  const topo = ticks[ticks.length - 1]!;
  const tooltip = ({ active, payload }: { active?: boolean; payload?: readonly { payload?: { key: string; label: string; metric: Metric } }[] }) => {
    const row = payload?.[0]?.payload;
    if (!active || !row) return null;
    // o eixo da hora mostra só "09h"; o tooltip leva o dia junto
    const when = row.key.includes("T") ? `${bucketLabel(row.key.slice(0, 10), false)} ${row.label}` : row.label;
    // sem chamada não é "sem dado": o dia tem uma linha só
    const idle = idleText(row.metric);
    if (idle) return <div className="chart-tip">{when} · {idle}</div>;
    // o total (só tokens tem 2 ou mais séries) soma todas, ocultas também; nulo nunca vira zero calado
    const known = series.map(([f]) => chartNumber(row.metric, f)).filter((n) => n !== null);
    const nulls = series.length - known.length;
    const total = known.length ? `${int(known.reduce((sum, n) => sum + n, 0))}${nulls ? ` parcial (${nulls} sem dado)` : ""}` : "sem dado";
    const missing = series.some(([f]) => f === "usd") ? row.metric.missing : 0;
    return (
      <div className="chart-tip">
        <strong>{when}</strong>
        <ul className="legend">
          {on.map(([f, color]) => (
            <li key={f}>
              <span style={{ background: color }} aria-hidden="true" /> {LABELS[f]}: {value(row.metric, f)}
            </li>
          ))}
          {series.length > 1 && (
            <li>
              {off.length ? "Total do dia (todas as séries)" : "Total"}: {total}
            </li>
          )}
          {missing > 0 && <li>{int(missing)} {missing === 1 ? "chamada" : "chamadas"} sem custo calculado</li>}
        </ul>
      </div>
    );
  };
  // o alvo é a faixa do dia: o estado que o Recharts entrega no clique é o mesmo do tooltip (divisa e bordas inclusive)
  // e, no toque, já está atualizado antes de o React redesenhar o balão
  const pick = ({ isTooltipActive, activeIndex }: { isTooltipActive: boolean; activeIndex?: unknown }) => {
    const row = isTooltipActive && activeIndex != null ? data[Number(activeIndex)] : undefined;
    if (row) onDay(row.key.slice(0, 10)); // baldes de hora trazem "T" na chave
  };
  // o Recharts põe um <title> vazio em cada SVG: sai, para não haver balão nativo junto do tooltip
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = () => box.current!.querySelectorAll("svg > title").forEach((t) => !t.textContent && t.remove());
    strip();
    const observer = new MutationObserver(strip);
    observer.observe(box.current!, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={box}>
      <h2>{title}</h2>
      <div role="group" aria-label="Séries">
        <ul className="legend">
          {series.map(([f, color]) => (
            <li key={f}>
              <button type="button" aria-pressed={!off.includes(f)} onClick={() => setOff(off.includes(f) ? off.filter((x) => x !== f) : [...off, f])}>
                <span style={{ background: color }} aria-hidden="true" /> {LABELS[f]}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {on.length === 0 ? (
        <p role="status">Nenhuma série ligada</p>
      ) : (
        <div style={{ cursor: "pointer" }}>
          <ResponsiveContainer width="100%" height={240}>
            {/* sem atraso de quadro no ponteiro: no clique, o tooltip já é o do ponto clicado */}
            <BarChart data={data} accessibilityLayer={false} throttledEvents={NO_THROTTLE} onClick={pick}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "var(--fg)", fontSize: 12 }} />
              <YAxis width={90} domain={[0, topo]} ticks={ticks} tickFormatter={emUsd ? usdTick : compactTick} tick={{ fill: "var(--fg)", fontSize: 12 }} />
              {/* sem filterNull={false} o dia sem dado perde o payload e o tooltip some */}
              <Tooltip content={tooltip} filterNull={false} isAnimationActive={false} />
              {on.map(([f, color]) => (
                <Bar key={f} dataKey={f} name={LABELS[f]} stackId="a" fill={color} isAnimationActive={false} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function Finops() {
  // cada objeto é um pedido: trocar o filtro ou pedir de novo cria outro, e só a resposta do atual aparece
  const [query, setQuery] = useState<Query>({ period: "mes" });
  const [range, setRange] = useState({ from: "", to: "" });
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  // a 1ª carga e o "Tentar de novo" saem na hora; mudança de filtro espera DEBOUNCE_MS
  const primeira = useRef(true);
  const agora = useRef(false);
  useEffect(() => {
    const espera = primeira.current || agora.current ? 0 : DEBOUNCE_MS;
    primeira.current = false;
    agora.current = false;
    const request = new AbortController();
    const limit = setTimeout(() => request.abort(), TIMEOUT_MS);
    let dropped = false;
    let pending: ReturnType<typeof setTimeout> | undefined;
    const get = async (url: string) => {
      const r = await fetch(url, { signal: request.signal });
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    };
    const busca = () =>
      get(`/api/finops?${new URLSearchParams(query)}`)
        .then((data) => {
          if (dropped) return;
          setSnapshot({ query, data, at: new Date().toISOString() });
        })
        .catch(() => {
          if (!dropped) setSnapshot({ query });
        })
        .finally(() => clearTimeout(limit));
    if (espera) pending = setTimeout(busca, espera);
    else busca();
    return () => {
      dropped = true;
      clearTimeout(pending);
      clearTimeout(limit);
      request.abort();
    };
  }, [query]);
  const current = snapshot?.query === query ? snapshot : null;
  const data = current?.data;
  const { period, project = "", ...dates } = query;
  const reload = () => {
    agora.current = true;
    setQuery({ ...query });
  };
  // o escolhido continua na lista mesmo que ela não o traga (ou não tenha chegado)
  const projects = [...new Set([...(snapshot?.data?.projects ?? []), project])].filter((p): p is string => !!p).sort();
  const apply = (next: PeriodKey, interval?: { from: string; to: string }) => setQuery({ period: next, ...interval, ...(project ? { project } : {}) });
  const custom = (next: { from: string; to: string }) => {
    setRange(next);
    if (next.from && next.to) apply("intervalo", next);
    else if (period === "intervalo") apply("mes");
  };
  // a fonte pede as datas que o instantâneo resolveu, nunca o período relativo (o dia pode virar com a tela aberta)
  const day = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const src = (extra: Source = {}) => ({
    ...query,
    period: "intervalo",
    from: day(Date.parse(String(data!.range.from))),
    to: day(Date.parse(String(data!.range.to)) - 1), // `range.to` é exclusivo
    ...extra,
  });
  // o resto de uma tabela longa: o mesmo recorte que a carga resolveu (`src()`), nunca o período relativo
  const resto = <T,>(more: "agent" | "costState") => {
    const params = new URLSearchParams(Object.entries({ ...src(), more }).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)]));
    return fetch(`/api/finops?${params}`)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<{ rows: T[] }>;
      })
      .then((j) => j.rows);
  };
  const since = data?.dataSince && Date.parse(data.dataSince) > Date.parse(String(data.range.from)) ? dateTime(data.dataSince).slice(0, 10) : null;
  // o ano entra quando as datas do recorte, ou o começo de uma semana dele, caem em anos diferentes
  const years = data ? new Set([src().from, src().to, ...data.buckets.map((b) => b.key)].map((d) => d.slice(0, 4))).size > 1 : false;
  const when = (k: string) => bucketLabel(k, years);
  const tables: [string, string, Row[], string, (k: string) => string][] = data
    ? [
        ["Por forma de cobrança", "Cobrança", data.byBilling, "billing", (k) => BILLING[k] ?? k],
        ["Por modelo", "Modelo", data.byModel, "model", (k) => k],
        ["Por agente", "Agente", data.byAgent, "agent", (k) => k],
        ["Por projeto", "Projeto", data.byProject, "project", (k) => k],
      ]
    : [];
  const q = data?.quality;
  // a carga traz 30 linhas do cost-state e o total; resposta antiga sem o total conta as linhas que vieram
  const costTotal = q ? (q.costState.rowsTotal ?? q.costState.rows.length) : 0;
  const aviso = !!q && (q.undatedCalls > 0 || q.unpricedCalls > 0 || q.callsWithoutTokens > 0 || q.ignoredLines > 0 || costTotal > 0);
  return (
    <main className="page">
      <h1>FinOps</h1>
      <p className="muted">Equivalente em API (estimativa): tokens × preço de tabela. É ≈, não é cobrança.</p>
      <section className="card filtros" data-testid="finops-filtros" aria-label="Filtros">
        <div role="group" aria-label="Período" className="periodos">
          {PERIODS.map(([key, label]) => (
            <button key={key} data-testid={`period-${key}`} aria-pressed={period === key} onClick={() => {
                // limpa De/Até: repetir as mesmas datas volta a valer como intervalo
                setRange({ from: "", to: "" });
                if (key !== period) apply(key); // o período já ativo não recarrega (S1)
              }}>
              {label}
            </button>
          ))}
        </div>
        <div className="campos">
          <label>
            De (dd/mm/aaaa) <input type="date" lang="pt-BR" data-testid="period-from" value={range.from} onChange={(e) => custom({ ...range, from: e.target.value })} />
          </label>
          <label>
            Até (dd/mm/aaaa) <input type="date" lang="pt-BR" data-testid="period-to" value={range.to} onChange={(e) => custom({ ...range, to: e.target.value })} />
          </label>
          <label>
            Projeto{" "}
            <select data-testid="finops-project" value={project} onChange={(e) => setQuery({ period, ...dates, ...(e.target.value ? { project: e.target.value } : {}) })}>
              <option value="">Todos</option>
              {projectLabels(projects).map(([p, label]) => (
                <option key={p} value={p}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>
      {!range.from !== !range.to && <p role="status">Intervalo não aplicado: falta a data {range.from ? "final (Até)" : "inicial (De)"}.</p>}
      {!current && <Estado tipo="carregando" />}
      {current && !data && <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", testid: "finops-retry", onClick: reload }} />}
      {data && (
        <>
          <p className="muted" data-testid="loaded-at">dados de {dateTime(current?.at ?? null)}</p>
          <p data-testid="period-label">{data.range.label}</p>
          {since && <p data-testid="data-since">dados desde {since}</p>}
          {/* os cinco indicadores em cartões: o título é o único rótulo; cada cartão tem a própria altura */}
          <section className="kpis" data-testid="finops-kpis" aria-label="Indicadores">
            <article className="card kpi" data-testid="kpi-custo">
              <h3>Equivalente em API</h3>
              <p className="big" data-testid="finops-total">
                <Num text={idleText(data.total) ?? value(data.total, "usd")} src={src({ field: "usd" })} />
              </p>
              <p className="muted">(estimativa)</p>
            </article>
            {/* sem execução, o custo já diz tudo: o cartão de tokens não aparece */}
            {!idleText(data.total) && (
              <article className="card kpi" data-testid="kpi-tokens">
                <h3>Tokens</h3>
                <p className="big" data-field="total">
                  <Num text={value(data.total, "total")} src={src({ field: "total" })} />
                </p>
              </article>
            )}
            <article className="card kpi" data-testid="kpi-chamadas">
              <h3>Chamadas</h3>
              <p className="big" data-field="calls">
                <Num text={value(data.total, "calls")} src={src({ field: "calls" })} />
              </p>
            </article>
            <article className="card kpi" data-testid="kpi-agentes">
              <h3>Agentes</h3>
              <p className="big" data-field="agents">
                <Num text={value(data.total, "agents")} src={src({ field: "agents" })} />
              </p>
            </article>
            <article className="card kpi" data-testid="kpi-parede">
              <h3>Tempo de parede</h3>
              <p className="big" data-field="duracao">
                <Num text={value(data.total, "duracao")} src={src({ field: "duracao" })} />
              </p>
              <p className="muted">Soma das execuções; as em paralelo contam cada uma.</p>
            </article>
          </section>
          {/* detalhe de tokens: uma linha de pares abaixo da grade, com os mesmos números do cartão de Tokens */}
          {!idleText(data.total) && (
            <dl className="tokens-detalhe" data-testid="finops-tokens-detalhe" aria-label="Tokens por tipo">
              {["input", "output", "cache_write", "cache_read"].map((f) => (
                <div key={f} data-field={f}>
                  <dt>{LABELS[f]}</dt>
                  <dd>
                    <Num text={value(data.total, f)} src={src({ field: f })} />
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {/* qualidade do dado: avisos sem número solto; as linhas ignoradas estão em /ingestao. Sem aviso, o cartão não existe */}
          {aviso && (
            <section className="card avisos" data-testid="finops-avisos">
              <h2>Qualidade do dado</h2>
              <ul className="quality" aria-label="Qualidade do dado">
                {data.quality.undatedCalls > 0 && <Aviso>Há chamadas sem instante registrado: ficam fora de qualquer período.</Aviso>}
                {data.quality.unpricedCalls > 0 && <Aviso>Há chamadas sem preço neste período: o equivalente é parcial.</Aviso>}
                {data.quality.callsWithoutTokens > 0 && (
                  <Aviso>
                    {int(data.quality.callsWithoutTokens)} {data.quality.callsWithoutTokens === 1 ? "chamada sem registro de tokens nos arquivos locais: não entra" : "chamadas sem registro de tokens nos arquivos locais: não entram"} no equivalente.
                  </Aviso>
                )}
                {data.quality.ignoredLines > 0 && (
                  <Aviso>
                    Há linhas ignoradas na leitura: ver <a href="/ingestao">Ingestão</a>.
                  </Aviso>
                )}
                {costTotal > 0 && <CostState diff={data.quality.costState} more={() => resto<CostStateDiff>("costState")} />}
              </ul>
            </section>
          )}
          <section className="card" data-testid="finops-grafico-usd">
            <Chart title="Equivalente em API (estimativa) por intervalo" rows={data.buckets} series={[["usd", "var(--chart-1)"]]} label={when} onDay={(d) => custom({ from: d, to: d })} />
            <Rows head="Quando" rows={data.buckets} fields={["usd"]} label={when} source={(k) => src({ bucket: k })} />
          </section>
          <section className="card" data-testid="finops-grafico-tokens">
            <Chart title="Tokens por intervalo" rows={data.buckets} series={[...SERIES]} label={when} onDay={(d) => custom({ from: d, to: d })} />
            <Rows head="Quando" rows={data.buckets} fields={["input", "output", "cache_write", "cache_read"]} label={when} source={(k) => src({ bucket: k })} />
          </section>
          {tables.map(([title, head, rows, param, label]) => (
            <section key={param} className="card" data-testid={`finops-tabela-${param}`}>
              <h2>{title}</h2>
              <Rows
                head={head}
                rows={rows}
                fields={["usd", "total"]}
                label={label}
                source={(k) => src({ [param]: k })}
                remoto={param === "agent" ? { total: data.byAgentTotal ?? data.byAgent.length, more: () => resto<Row>("agent") } : undefined}
              />
            </section>
          ))}
        </>
      )}
    </main>
  );
}
