"use client";
import type { Span } from "@/server/spans";
import { useJson } from "./data";
import { duration } from "./format";

const SHOWN = 30;

const item = (s: Span) => (
  <li key={s.id} data-testid="span" data-span-id={s.id} data-depth={s.depth} style={{ marginLeft: `${s.depth * 1.5}rem` }}>
    {s.kind}: {s.name} · {s.durationMs === null ? "duração não registrada" : duration(s.durationMs)} · {s.status ?? "status não registrado"}
  </li>
);

export function Spans({ run }: { run: string }) {
  const data = useJson<{ spans: Span[] }>(`/api/runs/${run}/spans`);
  if (!data) return null;
  const rest = data.spans.slice(SHOWN);
  return (
    <section>
      <h2>Passos</h2>
      <ul>{data.spans.slice(0, SHOWN).map(item)}</ul>
      {rest.length > 0 && (
        <details>
          <summary>Mais {rest.length} itens</summary>
          <ul>{rest.map(item)}</ul>
        </details>
      )}
    </section>
  );
}
