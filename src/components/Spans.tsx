"use client";
import type { Metric } from "@/server/metrics";
import type { Span } from "@/server/spans";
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

const list = (spans: Span[]) => (
  <ul>
    {spans.map((s) => (
      <li key={s.id} data-testid="span" data-span-id={s.id} data-depth={s.depth} style={{ marginLeft: `${s.depth * 1.5}rem` }}>
        {text(s)}
      </li>
    ))}
  </ul>
);

export function Spans({ run }: { run: string }) {
  const data = useJson<{ spans: Span[]; total: Metric }>(`/api/runs/${run}/spans`);
  if (!data) return null;
  return (
    <section>
      <h2>Passos</h2>
      <p data-testid="spans-total">
        Total das chamadas: {tokens(data.total.tokens.total)} · {cost(data.total.nanoUsd, data.total.missing)}
      </p>
      <Capped items={data.spans} render={list} />
    </section>
  );
}
