// Lista de traces (aba Traces): uma linha por sessão de agente, com filtros, ordem, página e totais do recorte.
// Contagens de eventos: uma consulta com GROUP BY run_id cada. Resumos (nome, modelo, estado, julgamento) de todas as sessões numa passada (runSummaries); por sessão só callDetails (tokens, custo, effort).
import { periodRange, type PeriodKey } from "../lib/period";
import { temperature } from "../lib/temperature";
import type { Db } from "./db";
import { callDetails, lastEffort, runSummaries, type Node } from "./metrics";
import type { Tokens } from "./types";

export const SORT_KEYS = ["inicio", "duracao", "tokens", "custo", "spans", "ferramentas", "erros", "nome"] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type Papel = "supervisor" | "worker" | "sub-worker" | "agente" | "juiz";

export interface TraceRow {
  id: number;
  name: string;
  papel: Papel;
  especialista: string | null;
  project: string;
  model: string | null;
  effort: string | null;
  temperature: string;
  startedAt: string | null;
  endedAt: string | null;
  durationMs: number | null;
  tokens: number | null;
  nanoUsd: number | null;
  spans: number;
  tools: number;
  errors: number;
  status: Node["status"];
}

export interface TraceStats {
  traces: number;
  spans: number;
  tokens: number | null;
  nanoUsd: number | null;
  durationMs: number;
  tools: number;
  errors: number;
}

export interface TracePage {
  total: number;
  count: number;
  rows: TraceRow[];
  stats: TraceStats;
}

export interface TraceFilter {
  /** lista separada por vírgula */
  papel?: string;
  projeto?: string;
  modelo?: string;
  estado?: string;
  periodo?: PeriodKey;
  erro?: boolean;
  /** texto, sem maiúsculas, em nome e projeto */
  q?: string;
  sort?: SortKey;
  dir?: "asc" | "desc";
  limit?: number;
  offset?: number;
}

const ms = (ts: string | null): number | null => {
  const t = ts ? Date.parse(ts) : NaN;
  return Number.isNaN(t) ? null : t;
};

/** Soma dos não nulos; null só quando nenhum é. */
const somaOuNull = (valores: (number | null)[]): number | null => {
  const dados = valores.filter((v): v is number => v !== null);
  return dados.length ? dados.reduce((a, b) => a + b, 0) : null;
};

/** Tokens de uma chamada: entrada, saída, escrita de cache (curta e longa) e leitura de cache; sem nenhum, null. */
const tokensDe = (t: Tokens) => somaOuNull([t.input, t.output, t.cacheWriteShort, t.cacheWriteLong, t.cacheRead]);

/** Fim − início; null sem os dois ou se o fim vier antes do início. */
const duracaoDe = (inicio: string | null, fim: string | null): number | null => {
  const a = ms(inicio);
  const b = ms(fim);
  return a !== null && b !== null && b - a >= 0 ? b - a : null;
};

/** Contagem por run_id. `sql` devolve `run_id` e `n`; uma consulta, nunca uma por sessão. */
function contagem(db: Db, sql: string): Map<number, number> {
  return new Map((db.raw.prepare(sql).all() as { run_id: number; n: number }[]).map((r): [number, number] => [r.run_id, r.n]));
}

/**
 * Papel pela posição no grafo inteiro, não na raiz: juiz é quem avalia (role judge ou alvo de evaluation/participated);
 * sub-worker é delegado de quem também foi delegado; worker, delegado da raiz; supervisor delega sem ser delegado.
 */
function papeisDoGrafo(db: Db, runs: { id: number; role: string | null }[]): Map<number, Papel> {
  const arestas = db.raw.prepare("SELECT from_id, to_id, kind FROM edge").all() as { from_id: number; to_id: number; kind: string }[];
  const juizes = new Set(runs.filter((r) => r.role === "judge").map((r) => r.id));
  for (const e of arestas) if (e.kind === "evaluation" || e.kind === "participated") juizes.add(e.to_id);
  const delegantes = new Map<number, number[]>();
  const comFilhos = new Set<number>(); // delegou a alguém que não é juiz
  for (const e of arestas) {
    if (e.kind !== "spawn") continue;
    delegantes.set(e.to_id, [...(delegantes.get(e.to_id) ?? []), e.from_id]);
    if (!juizes.has(e.to_id)) comFilhos.add(e.from_id);
  }
  const papel = (id: number): Papel => {
    if (juizes.has(id)) return "juiz";
    const pais = delegantes.get(id);
    if (!pais) return comFilhos.has(id) ? "supervisor" : "agente";
    return pais.some((p) => delegantes.has(p)) ? "sub-worker" : "worker";
  };
  return new Map(runs.map((r): [number, Papel] => [r.id, papel(r.id)]));
}

// chave de ordem por coluna; null vai ao fim
const CHAVES: Record<SortKey, (r: TraceRow) => number | string | null> = {
  inicio: (r) => ms(r.startedAt),
  duracao: (r) => r.durationMs,
  tokens: (r) => r.tokens,
  custo: (r) => r.nanoUsd,
  spans: (r) => r.spans,
  ferramentas: (r) => r.tools,
  erros: (r) => r.errors,
  nome: (r) => r.name,
};

/** Vazio vai ao fim em qualquer sentido; empate por id crescente. */
function ordem(a: TraceRow, b: TraceRow, chave: (r: TraceRow) => number | string | null, desc: boolean): number {
  const x = chave(a);
  const y = chave(b);
  if (x === null || y === null) return x === y ? a.id - b.id : x === null ? 1 : -1;
  const d = typeof x === "number" && typeof y === "number" ? x - y : String(x) < String(y) ? -1 : String(x) > String(y) ? 1 : 0;
  return d === 0 ? a.id - b.id : desc ? -d : d;
}

/** Totais do recorte inteiro (não da página). */
function totais(rows: TraceRow[]): TraceStats {
  return {
    traces: rows.length,
    spans: rows.reduce((a, r) => a + r.spans, 0),
    tokens: somaOuNull(rows.map((r) => r.tokens)),
    nanoUsd: somaOuNull(rows.map((r) => r.nanoUsd)),
    durationMs: rows.reduce((a, r) => a + (r.durationMs ?? 0), 0),
    tools: rows.reduce((a, r) => a + r.tools, 0),
    errors: rows.reduce((a, r) => a + r.errors, 0),
  };
}

export function listTraces(db: Db, f: TraceFilter = {}, now = new Date()): TracePage {
  // sintéticas (fabrica_role) ficam fora de tudo
  const runs = db.raw.prepare("SELECT id, role, started_at FROM run WHERE kind != 'fabrica_role' ORDER BY id").all() as { id: number; role: string | null; started_at: string | null }[];
  const papeis = papeisDoGrafo(db, runs);
  const periodo = f.periodo ? periodRange(f.periodo, now) : null;
  const papeisPedidos = f.papel ? new Set(f.papel.split(",").map((p) => p.trim())) : null;
  const texto = f.q?.toLowerCase();

  const ferramentas = contagem(db, "SELECT run_id, COUNT(*) AS n FROM event WHERE type = 'tool_call' GROUP BY run_id");
  const marcas = contagem(db, "SELECT run_id, COUNT(*) AS n FROM event WHERE type IN ('gate', 'context') GROUP BY run_id");
  const decisoes = contagem(db, "SELECT run_id, COUNT(*) AS n FROM decision GROUP BY run_id");
  // erro: o 1º tool_result com o mesmo ref (o mesmo critério de runSpans)
  const erros = contagem(
    db,
    `SELECT c.run_id, COUNT(*) AS n FROM event c
     WHERE c.type = 'tool_call' AND c.ref IS NOT NULL
       AND (SELECT r.error FROM event r WHERE r.run_id = c.run_id AND r.type = 'tool_result' AND r.ref = c.ref ORDER BY r.id LIMIT 1) = 1
     GROUP BY c.run_id`,
  );

  // resumo de todas as sessões numa passada; sem árvore por sessão (runTree refaz as varreduras da tabela inteira a cada chamada)
  const resumos = runSummaries(db);
  const todas = runs
    // papel e período são baratos: o custo por sessão (callDetails) só para quem passa
    .filter((r) => (!papeisPedidos || papeisPedidos.has(papeis.get(r.id)!)) && (!periodo || inside(ms(r.started_at), periodo)))
    .map((r) => {
      const node = resumos.get(r.id)!;
      const chamadas = callDetails(db, r.id);
      const spans = 1 + (ferramentas.get(r.id) ?? 0) + chamadas.length + (marcas.get(r.id) ?? 0) + (decisoes.get(r.id) ?? 0) + (node.judgment ? 1 : 0);
      const row: TraceRow = {
        id: r.id,
        name: node.name,
        papel: papeis.get(r.id)!,
        especialista: node.especialista,
        project: node.project,
        model: node.model,
        effort: lastEffort(chamadas),
        temperature: temperature(node.model, node.source === "codex" ? "codex" : undefined).text,
        startedAt: node.startedAt,
        endedAt: node.endedAt,
        durationMs: duracaoDe(node.startedAt, node.endedAt),
        tokens: somaOuNull(chamadas.map((c) => tokensDe(c.tokens))),
        nanoUsd: somaOuNull(chamadas.map((c) => c.nanoUsd)),
        spans,
        tools: ferramentas.get(r.id) ?? 0,
        errors: erros.get(r.id) ?? 0,
        status: node.status,
      };
      return { row, models: node.models };
    });

  const filtradas = todas
    .filter(({ row, models }) => (!f.projeto || row.project === f.projeto) && (!f.modelo || models.includes(f.modelo)) && (!f.estado || row.status === f.estado) && (!f.erro || row.errors > 0) && (!texto || row.name.toLowerCase().includes(texto) || row.project.toLowerCase().includes(texto)))
    .map(({ row }) => row);

  const chave = CHAVES[f.sort ?? "inicio"];
  const desc = (f.dir ?? "desc") === "desc";
  const ordenadas = filtradas.sort((a, b) => ordem(a, b, chave, desc));
  const offset = f.offset ?? 0;
  return { total: runs.length, count: filtradas.length, rows: ordenadas.slice(offset, offset + (f.limit ?? 30)), stats: totais(filtradas) };
}

/** Instante dentro do período: `to` é exclusivo; sem instante, fora. */
function inside(t: number | null, { from, to }: { from: Date; to: Date }): boolean {
  return t !== null && t >= from.getTime() && t < to.getTime();
}
