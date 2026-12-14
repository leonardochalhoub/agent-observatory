"use client";
import type { Metric } from "@/server/metrics";
import type { Span, SpanDetail } from "@/server/spans";
import { useState } from "react";
import { Capped } from "./Capped";
import { useJson } from "./data";
import { duration, usd } from "./format";

const tokens = (n: number | null) => (n === null ? "tokens não registrados" : `${n.toLocaleString("pt-BR")} tokens`);
const cost = (nano: number | null, missing = 0) => (nano === null ? "custo não registrado" : usd(nano, missing));

function text(s: Span) {
  const time = s.durationMs === null ? "duração não registrada" : `${duration(s.durationMs)}${s.inferred ? " (inferida)" : ""}`;
  const tail = s.kind === "modelo" ? `${tokens(s.tokens ?? null)} · ${cost(s.nanoUsd ?? null)}` : (s.status ?? "status não registrado");
  return `${s.kind}: ${s.name} · ${time} · ${tail}`;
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

function ToolDetail({ run, passo }: { run: string; passo: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {" "}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        Detalhe
      </button>
      {open && <Detail run={run} passo={passo} />}
    </>
  );
}

const list = (run: string) => (spans: Span[]) => (
  <ul>
    {spans.map((s) => (
      <li key={s.id} data-testid="span" data-span-id={s.id} data-depth={s.depth} style={{ marginLeft: `${s.depth * 1.5}rem` }}>
        {text(s)}
        {s.kind === "ferramenta" && <ToolDetail run={run} passo={s.id} />}
      </li>
    ))}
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
  const data = useJson<{ spans: Span[]; total: Metric }>(`/api/runs/${run}/spans`);
  const [kind, setKind] = useState<Span["kind"] | "">("");
  const [errorsOnly, setErrorsOnly] = useState(false);
  if (!data) return null;
  const shown = filterSpans(data.spans, kind, errorsOnly);
  return (
    <section>
      <h2>Passos</h2>
      <p data-testid="spans-total">
        Total das chamadas: {tokens(data.total.tokens.total)} · {cost(data.total.nanoUsd, data.total.missing)}
      </p>
      <p>
        <label>
          Tipo de passo{" "}
          <select value={kind} onChange={(e) => setKind(e.target.value as Span["kind"] | "")}>
            <option value="">todos</option>
            <option value="agente">agente</option>
            <option value="ferramenta">ferramenta</option>
            <option value="modelo">modelo</option>
          </select>
        </label>{" "}
        <label>
          <input type="checkbox" checked={errorsOnly} onChange={(e) => setErrorsOnly(e.target.checked)} /> Só erros
        </label>
      </p>
      {shown.length ? <Capped items={shown} render={list(run)} /> : <p>Nenhum passo com este filtro.</p>}
    </section>
  );
}
