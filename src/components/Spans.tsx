"use client";
import type { Metric } from "@/server/metrics";
import type { Span, SpanDetail } from "@/server/spans";
import { type ReactNode, useState } from "react";
import { type Temperature, temperature } from "@/lib/temperature";
import { Capped } from "./Capped";
import { useJson } from "./data";
import { duration, usd } from "./format";
import { Num, type Source } from "./Provenance";

const INDENT = 1.5; // rem por nível
// sem valor, texto simples: não há fonte a abrir
const tokens = (n: number | null, src: Source) =>
  n === null ? (
    "tokens não registrados"
  ) : (
    <>
      <Num text={n.toLocaleString("pt-BR")} src={src} field="total" /> tokens
    </>
  );

/** Chamadas de modelo que são a única do seu agente: o custo delas já está no cartão (`spans` em pré-ordem). */
function onlyCalls(spans: Span[]) {
  const path: Span[] = []; // caminho da raiz até o passo atual
  const calls = new Map<Span | undefined, Span[]>();
  for (const s of spans) {
    path.length = s.depth;
    if (s.kind === "modelo") {
      const agent = path.findLast((p) => p.kind === "agente");
      if (calls.has(agent)) calls.get(agent)!.push(s);
      else calls.set(agent, [s]);
    }
    path.push(s);
  }
  return new Set([...calls.values()].flatMap((c) => (c.length === 1 ? c : [])));
}

function text(s: Span, onCard: boolean): ReactNode {
  // veredito e temperatura do julgamento ficam no cartão do juiz
  if (s.kind === "julgamento" || s.kind === "gate" || s.kind === "contexto" || s.kind === "decisão") return `${s.kind}: ${s.name}`;
  const time =
    s.durationMs === null ? (
      "duração não registrada"
    ) : (
      <>
        <Num text={duration(s.durationMs)} src={s.kind === "agente" ? { field: "duracao", runs: s.run } : { field: "duracao", step: s.id }} field="duracao" />
        {s.inferred && " (inferida)"}
      </>
    );
  // sem preço, o passo diz "equivalente não registrado" mesmo quando é a única chamada do agente (o cartão não tem o número)
  const nano = s.nanoUsd ?? null;
  const tail =
    s.kind === "modelo" ? (
      <>
        {tokens(s.tokens ?? null, { field: "total", call: s.call })}
        {nano === null ? (
          " · equivalente não registrado"
        ) : onCard ? null : (
          <>
            {" · "}
            <Num text={usd(nano, 0)} src={{ field: "usd", call: s.call }} field="usd" />
          </>
        )}
      </>
    ) : (
      (s.status ?? "status não registrado")
    );
  return (
    <>
      {`${s.kind}: ${s.name} · `}
      {time}
      {" · "}
      {tail}
      {s.handoff && " · handoff"}
    </>
  );
}

/** Posição em % de cada passo na janela de todos os que têm início e duração. */
export function timeBars(spans: Span[]) {
  let min = Infinity;
  let max = -Infinity;
  for (const s of spans) {
    if (s.startMs === null || s.durationMs === null) continue;
    min = Math.min(min, s.startMs);
    max = Math.max(max, s.startMs + s.durationMs);
  }
  const total = max - min;
  const pct = (ms: number) => (total > 0 ? (ms / total) * 100 : 0);
  return (s: Span) => (s.startMs === null || s.durationMs === null ? null : { left: pct(s.startMs - min), width: pct(s.durationMs) });
}

function Track({ span, bar }: { span: Span; bar: { left: number; width: number } }) {
  const color = span.status === "erro" ? "var(--bad)" : "var(--accent)";
  return (
    // margem negativa desfaz o recuo do li: o mesmo eixo em todos os níveis
    <div data-testid="span-track" aria-hidden="true" style={{ position: "relative", height: 8, margin: `2px 0 4px -${span.depth * INDENT}rem`, background: "var(--panel)" }}>
      <div
        data-testid="span-bar"
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: `min(${bar.left}%, calc(100% - 2px))`,
          width: `${bar.width}%`,
          minWidth: 2,
          // inferida é listrada; erro muda a cor
          background: span.inferred ? `repeating-linear-gradient(135deg, ${color} 0 3px, transparent 3px 5px)` : color,
        }}
      />
    </div>
  );
}

function Detail({ run, passo }: { run: string; passo: string }) {
  const data = useJson<SpanDetail>(`/api/runs/${run}/spans/${passo}`);
  if (!data) return null;
  const parts = [["Entrada", "span-input", data.input], ["Saída", "span-output", data.output]] as const;
  return parts.map(([title, testId, part]) => (
    <div key={testId}>
      <h3>
        {title}
        {part?.truncated && " (cortada)"}
      </h3>
      {part ? (
        // tabIndex: a rolagem também pelo teclado
        <pre data-testid={testId} tabIndex={0} role="region" aria-label={title} style={{ maxHeight: "15rem", overflow: "auto" }}>
          {part.text}
        </pre>
      ) : (
        <p data-testid={testId}>não registrada</p>
      )}
    </div>
  ));
}

function ToolDetail({ run, passo, children, temp }: { run: string; passo: string; children: ReactNode; temp?: Temperature }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {" "}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        Detalhe
      </button>
      {children}
      {open && temp && (
        <>
          <p>temperatura: {temp.text}</p>
          {temp.source && <p className="muted">fonte da temperatura: {temp.source}</p>}
        </>
      )}
      {open && <Detail run={run} passo={passo} />}
    </>
  );
}

const list = (run: string, barOf: ReturnType<typeof timeBars>, onCard: Set<Span>) => (spans: Span[]) => (
  <ul>
    {spans.map((s) => {
      const bar = barOf(s);
      const track = bar && <Track span={s} bar={bar} />;
      return (
        <li key={s.id} data-testid="span" data-span-id={s.id} data-depth={s.depth} data-handoff={s.handoff ? "true" : undefined} style={{ marginLeft: `${s.depth * INDENT}rem` }}>
          {text(s, onCard.has(s))}
          {s.kind === "agente" || s.kind === "modelo" || s.kind === "ferramenta" ? (
            <ToolDetail run={run} passo={s.id} temp={s.kind === "modelo" ? temperature(s.name) : undefined}>
              {track}
            </ToolDetail>
          ) : (
            track
          )}
        </li>
      );
    })}
  </ul>
);

/** Passos que casam com o filtro, mais os ancestrais deles (`spans` em pré-ordem). */
export function filterSpans(spans: Span[], kind: Span["kind"] | "", errorsOnly: boolean): Span[] {
  const path: Span[] = []; // caminho da raiz até o passo atual
  const keep = new Set<Span>();
  for (const s of spans) {
    path.length = s.depth;
    path.push(s);
    if ((!kind || s.kind === kind) && (!errorsOnly || s.status === "erro")) for (const p of path) keep.add(p);
  }
  return spans.filter((s) => keep.has(s));
}

export function Spans({ run }: { run: string }) {
  const data = useJson<{ spans: Span[]; total: Metric; runs: number[]; handoff: { runs: number[]; total: Metric } | null }>(`/api/runs/${run}/spans`);
  const [kind, setKind] = useState<Span["kind"] | "">("");
  const [errorsOnly, setErrorsOnly] = useState(false);
  if (!data) return null;
  const shown = filterSpans(data.spans, kind, errorsOnly);
  return (
    <section>
      <h2>Passos</h2>
      {/* sem custo (o grafo já mostra); com uma chamada, repetiria o passo dela */}
      {data.spans.filter((s) => s.kind === "modelo").length > 1 && <p data-testid="spans-total">Total das chamadas: {tokens(data.total.tokens.total, { field: "total", runs: data.runs.join(",") })}</p>}
      {data.handoff && <p data-testid="spans-handoff">Subtotal das chamadas recebidas por handoff: {tokens(data.handoff.total.tokens.total, { field: "total", runs: data.handoff.runs.join(",") })}</p>}
      <p>
        <label>
          Tipo de passo{" "}
          <select value={kind} onChange={(e) => setKind(e.target.value as Span["kind"] | "")}>
            <option value="">todos</option>
            <option value="agente">agente</option>
            <option value="ferramenta">ferramenta</option>
            <option value="modelo">modelo</option>
            <option value="julgamento">julgamento</option>
            <option value="gate">gate</option>
            <option value="contexto">contexto</option>
            <option value="decisão">decisão</option>
          </select>
        </label>{" "}
        <label>
          <input type="checkbox" checked={errorsOnly} onChange={(e) => setErrorsOnly(e.target.checked)} /> Só erros
        </label>
      </p>
      {shown.length ? <Capped items={shown} render={list(run, timeBars(data.spans), onlyCalls(data.spans))} /> : <p>Nenhum passo com este filtro.</p>}
    </section>
  );
}
