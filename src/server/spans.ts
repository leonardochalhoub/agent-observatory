// Passos de uma execução: a raiz, cada agente alcançado e, sob cada um, suas chamadas de modelo e ferramentas.
import type { Db } from "./db";
import { callSpans, runTree } from "./metrics";
import { redact } from "./redact";

export interface Span {
  id: string;
  depth: number;
  kind: "agente" | "ferramenta" | "modelo" | "julgamento" | "gate" | "contexto" | "decisão";
  name: string;
  /** início em ms da época; no modelo, inferido como a duração */
  startMs: number | null;
  durationMs: number | null;
  status: "ok" | "erro" | null;
  /** só nas chamadas de modelo; a duração delas é inferida */
  tokens?: number | null;
  nanoUsd?: number | null;
  inferred?: true;
  /** só nas chamadas de modelo */
  effort?: string | null;
  /** só no julgamento */
  verdict?: string | null;
  temperature?: number | null;
}

/** Só com os dois instantes e fim não antes do início. */
function between(a: string | null, b: string | null | undefined): number | null {
  const ms = a && b ? Date.parse(b) - Date.parse(a) : NaN;
  return ms >= 0 ? ms : null;
}

function epoch(ts: string | null): number | null {
  const ms = ts ? Date.parse(ts) : NaN;
  return Number.isNaN(ms) ? null : ms;
}

/** Maior instante estritamente anterior a `at`, em lista crescente; `at` NaN não tem. */
function lastBefore(sorted: number[], at: number): number | undefined {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid]! < at) lo = mid + 1;
    else hi = mid;
  }
  return sorted[lo - 1];
}

export function runSpans(db: Db, root: number, tree = runTree(db, root)): Span[] {
  const { nodes, edges } = tree;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  // pai = primeira aresta que chega, na ordem de descoberta: cada agente uma vez, sem ciclo
  const seen = new Set([root]);
  const children = new Map<number, number[]>();
  for (const e of edges) {
    if (seen.has(e.to)) continue;
    seen.add(e.to);
    children.set(e.from, [...(children.get(e.from) ?? []), e.to]);
  }
  const calls = db.raw.prepare("SELECT id, ts, name, ref FROM event WHERE run_id = ? AND type = 'tool_call' ORDER BY id");
  const results = db.raw.prepare("SELECT ts, ref, error FROM event WHERE run_id = ? AND type = 'tool_result' AND ref IS NOT NULL ORDER BY id");

  // a fonte só registra o instante da chamada: a duração é o tempo desde o evento anterior do mesmo run
  const stamps = db.raw.prepare("SELECT ts FROM event WHERE run_id = ? AND ts IS NOT NULL");
  const marks = db.raw.prepare("SELECT id, ts, type, name FROM event WHERE run_id = ? AND type IN ('gate', 'context') ORDER BY id");
  const decisions = db.raw.prepare("SELECT id, ts, who, what FROM decision WHERE run_id = ? ORDER BY id");

  // banco antigo aberto somente leitura não tem a coluna
  const hasEffort = db.raw.prepare("SELECT 1 FROM pragma_table_info('usage') WHERE name = 'effort'").get();
  const effortOf = hasEffort ? db.raw.prepare("SELECT effort FROM usage WHERE id = ?") : null;

  const out: Span[] = [];
  const walk = (runId: number, depth: number) => {
    const run = byId.get(runId);
    if (!run) return;
    out.push({ id: `a${runId}`, depth, kind: "agente", name: run.name, startMs: epoch(run.startedAt), durationMs: between(run.startedAt, run.endedAt), status: null });

    const first = new Map<string, any>();
    for (const r of results.all(runId) as any[]) if (!first.has(r.ref)) first.set(r.ref, r);
    const items: { at: string | null; add: () => void }[] = (calls.all(runId) as any[]).map((c) => {
      const result = c.ref === null ? undefined : first.get(c.ref);
      const status = result?.error ? "erro" : result && run.source === "claude-code" ? "ok" : null;
      const span: Span = { id: `f${c.id}`, depth: depth + 1, kind: "ferramenta", name: c.name ? redact(c.name) : "nome não registrado", startMs: epoch(c.ts), durationMs: between(c.ts, result?.ts), status };
      return { at: c.ts, add: () => void out.push(span) };
    });
    const times = (stamps.all(runId) as any[])
      .map((e) => Date.parse(e.ts))
      .filter((t) => !Number.isNaN(t))
      .sort((a, b) => a - b);
    for (const c of callSpans(db, runId)) {
      const at = c.ts ? Date.parse(c.ts) : NaN;
      const prev = lastBefore(times, at);
      const durationMs = prev === undefined ? null : at - prev;
      const span: Span = { id: `m${c.id}`, depth: depth + 1, kind: "modelo", name: c.model ? redact(c.model) : "modelo não registrado", startMs: prev ?? null, durationMs, status: null, tokens: c.tokens, nanoUsd: c.nanoUsd, inferred: true, effort: null };
      const effort = (effortOf?.get(c.id) as { effort: string | null } | undefined)?.effort;
      if (effort) span.effort = redact(effort);
      items.push({ at: c.ts, add: () => void out.push(span) });
    }
    const point = (id: string, kind: Span["kind"], ts: string | null, name: string) => {
      const span: Span = { id, depth: depth + 1, kind, name, startMs: epoch(ts), durationMs: null, status: null };
      items.push({ at: ts, add: () => void out.push(span) });
    };
    for (const e of marks.all(runId) as any[]) {
      const name = e.name ? redact(e.name) : "nome não registrado";
      if (e.type === "gate") point(`e${e.id}`, "gate", e.ts, `gate ${name}`);
      else point(`e${e.id}`, "contexto", e.ts, name);
    }
    for (const d of decisions.all(runId) as any[]) point(`d${d.id}`, "decisão", d.ts, redact(`${d.who}: ${d.what}`));
    const j = run.judgment; // já redigido em runTree
    if (j) {
      const span: Span = { id: `j${runId}`, depth: depth + 1, kind: "julgamento", name: j.judgeType || "tipo não registrado", startMs: null, durationMs: null, status: null, verdict: j.verdict, temperature: j.judgeTemperature };
      items.push({ at: null, add: () => void out.push(span) });
    }
    for (const id of children.get(runId) ?? []) items.push({ at: byId.get(id)?.startedAt ?? null, add: () => walk(id, depth + 1) });

    const time = (at: string | null) => (at ? Date.parse(at) : Number.MAX_SAFE_INTEGER); // sem instante vai ao fim
    for (const item of items.sort((a, b) => time(a.at) - time(b.at))) item.add();
  };
  walk(root, 0);
  return out;
}

export interface SpanDetail {
  input: { text: string; truncated: boolean } | null;
  output: { text: string; truncated: boolean } | null;
}

/** Entrada e saída redigidas de um passo de ferramenta de um run da árvore de `root`; senão, undefined. */
export function spanDetail(db: Db, root: number, passo: string): SpanDetail | undefined {
  const id = /^f([1-9]\d{0,14})$/.exec(passo)?.[1];
  if (!id) return undefined;
  const call = db.raw.prepare("SELECT run_id, ref, body, truncated FROM event WHERE id = ? AND type = 'tool_call'").get(Number(id)) as any;
  if (!call || !runTree(db, root).nodes.some((n) => n.id === call.run_id)) return undefined;
  const result = call.ref === null ? undefined : (db.raw.prepare("SELECT body, truncated FROM event WHERE run_id = ? AND type = 'tool_result' AND ref = ? ORDER BY id LIMIT 1").get(call.run_id, call.ref) as any);
  const part = (e: any) => (!e || e.body === null ? null : { text: redact(e.body), truncated: !!e.truncated });
  return { input: part(call), output: part(result) };
}
