// Passos de uma execução: a raiz, cada agente alcançado e, sob cada um, suas chamadas de modelo e ferramentas.
import type { Papel } from "../lib/papel";
import { temperature } from "../lib/temperature";
import type { Db } from "./db";
import { callSpans, metricOfRuns, runTree, type Metric, type TokensPorTipo } from "./metrics";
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
  /** id do agente (só no passo de agente) e da linha em `usage` (só no de modelo): o que a fonte pede */
  run?: number;
  call?: number;
  /** só nos passos de agente e de modelo de execução alcançada só por handoff (fora da soma de `runTree.totalRuns`) */
  handoff?: true;
  /** só nas chamadas de modelo; a duração delas é inferida */
  tokens?: number | null;
  nanoUsd?: number | null;
  inferred?: true;
  /** agente e modelo: o modelo redigido (ou null) e o esforço (null quando a fonte não trouxe) */
  model?: string | null;
  effort?: string | null;
  /** só no agente: papel do nó (supervisor, worker, sub-worker, juiz...) */
  papel?: Papel;
  /** agente e modelo: texto de `temperature()` (nunca vazio); no julgamento, o número que a fonte gravou */
  temperature?: string | number | null;
  /** só nas chamadas de modelo: tokens por tipo, e arquivo:linha da chamada */
  tokensBy?: TokensPorTipo;
  fonte?: string;
  /** só nas ferramentas: nome redigido (ou null) e se o resultado pareado tem erro */
  tool?: string | null;
  error?: boolean;
  /** só no julgamento */
  verdict?: string | null;
}

const PURPOSE = new Map([
  ["compact", "compactação"],
  ["recap", "recap"],
  ["side_question", "side_question"],
]);

/** Nome do passo de modelo: o modelo e, na chamada do registro, a finalidade; tipo desconhecido vai cru e marcado. */
function modelName(c: { model: string | null; purpose: string | null }): string {
  const model = c.model ? redact(c.model) : "modelo não registrado";
  if (c.purpose === null) return model;
  const label = PURPOSE.get(c.purpose);
  return label ? `${model} · ${label}` : `${model} · ${redact(c.purpose)} · tipo não reconhecido`;
}

/** Texto da temperatura de um modelo; o provedor é "codex" quando a fonte da execução é o Codex. */
const tempText = (model: string | null, source: string) => temperature(model, source === "codex" ? "codex" : undefined).text;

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

  const out: Span[] = [];
  const counted = new Set(tree.totalRuns);
  const walk = (runId: number, depth: number) => {
    const run = byId.get(runId);
    if (!run) return;
    const hand = counted.has(runId) ? {} : { handoff: true as const };
    out.push({ id: `a${runId}`, depth, kind: "agente", name: run.name, startMs: epoch(run.startedAt), durationMs: between(run.startedAt, run.endedAt), status: null, run: runId, papel: run.papel, model: run.model ? redact(run.model) : null, effort: run.effort, temperature: tempText(run.model, run.source), ...hand });

    const first = new Map<string, any>();
    for (const r of results.all(runId) as any[]) if (!first.has(r.ref)) first.set(r.ref, r);
    const items: { at: string | null; add: () => void }[] = (calls.all(runId) as any[]).map((c) => {
      const result = c.ref === null ? undefined : first.get(c.ref);
      const status = result?.error ? "erro" : result && run.source === "claude-code" ? "ok" : null;
      const span: Span = { id: `f${c.id}`, depth: depth + 1, kind: "ferramenta", name: c.name ? redact(c.name) : "nome não registrado", startMs: epoch(c.ts), durationMs: between(c.ts, result?.ts), status, tool: c.name ? redact(c.name) : null, error: !!result?.error };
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
      const span: Span = { id: `m${c.id}`, depth: depth + 1, kind: "modelo", name: modelName(c), startMs: prev ?? null, durationMs, status: null, tokens: c.tokens, nanoUsd: c.nanoUsd, inferred: true, call: c.id, model: c.model ? redact(c.model) : null, effort: c.effort, temperature: tempText(c.model, run.source), tokensBy: c.tokensBy, fonte: c.fonte, ...hand };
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

/**
 * Passos de `root` e os totais deles. `total` e `runs` são as execuções que a lista mostra (todas as linhas de modelo);
 * `handoff` só existe com execuções recebidas por handoff: o subtotal é só delas. Sem handoff, `handoff` é null.
 */
export function passos(db: Db, root: number): { spans: Span[]; total: Metric; runs: number[]; handoff: { runs: number[]; total: Metric } | null } {
  const tree = runTree(db, root);
  const spans = runSpans(db, root, tree);
  const runs = spans.filter((s) => s.kind === "agente").map((s) => s.run!);
  const counted = new Set(tree.totalRuns);
  const hand = runs.filter((id) => !counted.has(id));
  return { spans, total: metricOfRuns(db, runs), runs, handoff: hand.length ? { runs: hand, total: metricOfRuns(db, hand) } : null };
}

export interface SpanDetail {
  input: { text: string; truncated: boolean } | null;
  output: { text: string; truncated: boolean } | null;
}

interface Event {
  ts: string | null;
  type: string;
  name: string | null;
  body: string | null;
  truncated: number;
}

/** Junta os corpos redigidos (tool_call como `nome corpo`); sem nenhum, o lado é null. */
function side(events: Event[]): SpanDetail["input"] {
  const used = events.filter((e) => e.body !== null || (e.type === "tool_call" && e.name));
  if (!used.length) return null;
  const text = used.map((e) => redact(e.type === "tool_call" ? [e.name, e.body].filter(Boolean).join(" ") : e.body!)).join("\n\n");
  return { text, truncated: used.some((e) => !!e.truncated) };
}

/** Entrada e saída redigidas de um passo (agente, modelo ou ferramenta) de um run da árvore de `root`; senão, undefined. */
export function spanDetail(db: Db, root: number, passo: string): SpanDetail | undefined {
  const [, kind, digits] = /^([afm])([1-9]\d{0,14})$/.exec(passo) ?? [];
  if (!kind) return undefined;
  const id = Number(digits);
  const call = kind === "f" ? (db.raw.prepare("SELECT run_id, ref, body, truncated FROM event WHERE id = ? AND type = 'tool_call'").get(id) as any) : undefined;
  const runId: number | undefined = kind === "a" ? id : kind === "f" ? call?.run_id : (db.raw.prepare("SELECT run_id FROM usage WHERE id = ?").get(id) as any)?.run_id;
  const run = runTree(db, root).nodes.find((n) => n.id === runId);
  if (!run) return undefined;

  if (kind === "f") {
    const result = call.ref === null ? undefined : (db.raw.prepare("SELECT body, truncated FROM event WHERE run_id = ? AND type = 'tool_result' AND ref = ? ORDER BY id LIMIT 1").get(run.id, call.ref) as any);
    // na ferramenta o nome já está no passo: só o corpo
    const part = (e: any) => (!e || e.body === null ? null : { text: redact(e.body), truncated: !!e.truncated });
    return { input: part(call), output: part(result) };
  }

  const events = db.raw.prepare("SELECT ts, type, name, body, truncated FROM event WHERE run_id = ? AND type IN ('message', 'tool_call', 'tool_result') ORDER BY julianday(ts) NULLS LAST, id").all(run.id) as unknown as Event[];
  const message = (e: Event, ...names: string[]) => e.type === "message" && names.includes(e.name ?? "");

  if (kind === "a") {
    const first = events.find((e) => message(e, "user"));
    const last = events.filter((e) => message(e, "assistant")).at(-1);
    return { input: side(first ? [first] : []), output: side(last ? [last] : []) };
  }

  const calls = callSpans(db, run.id);
  const mine = calls.find((c) => c.id === id);
  if (!mine) return undefined;
  const times = calls.map((c) => epoch(c.ts)).filter((t) => t !== null);
  const at = epoch(mine.ts);
  // só a ordem do Claude permite ligar eventos a chamadas, e só com instante único
  if (run.source !== "claude-code" || at === null || times.filter((t) => t === at).length > 1) return { input: null, output: null };
  const prev = Math.max(-Infinity, ...times.filter((t) => t < at));
  const next = Math.min(Infinity, ...times.filter((t) => t > at));
  const within = (from: number, to: number) => (e: Event) => {
    const t = epoch(e.ts);
    return t !== null && t >= from && t < to;
  };
  return {
    input: side(events.filter(within(prev, at)).filter((e) => e.type === "tool_result" || message(e, "user"))),
    output: side(events.filter(within(at, next)).filter((e) => e.type === "tool_call" || message(e, "assistant", "thinking"))),
  };
}
