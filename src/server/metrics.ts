// Única fonte de números: cartão, painel, topo, FinOps e reconciliação somam aqui.
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { despachada, openable } from "../components/openable";
import type { CodigoEstado, EstadoAgente } from "../lib/estado";
import { aberturaDe, papelDaPosicao, semEspecialistaTexto, TEXTO_ABERTURA, TEXTO_FONTE, type Abertura, type Catalogo, type Fonte, type Papel } from "../lib/papel";
import { porCusto } from "../lib/barras";
import { nomeDaFabrica, ordena, SEM_FABRICA, type Gasto, type Operacao } from "../lib/operacoes";
import { bucketKey, formatDateTime, periodRange, type Bucket, type PeriodKey } from "../lib/period";
import { orcaParadoDesde } from "../lib/fontes";
import { comHora } from "../lib/titulo";
import { fatosDaSessao, provasDasSessoes, type SessaoAgentes } from "./agentes";
import { agoraDaSessao, lerPassos, type Agora } from "./agora";
import { duracaoUnida, papeisDasArvores, resumoDaMedida, tempoDoGrupo, trechosDe, type Comparacao, type Medida, type SessaoDoPapel, type TempoDoGrupo, type Trecho } from "./contas-tarefas";
import type { Db } from "./db";
import { descendentesPorSpawn, estadosDe, folhasEmTeste } from "./estados";
import { donasDe, factoryDaTarefa, SEM_FACTORY, SEM_NOME } from "./factories";
import { injected, labelOf, repoOf } from "./label";
import { loadPrices, priceCall, type PriceTable } from "./pricing";
import { papeisDaArvore, papeisDoGrafo, type RunDoGrafo } from "./papeis";
import { redact } from "./redact";
import { execucoesDaTarefa, tarefasDoOrca, type Tarefa } from "./tarefas";
import { comecosDe, lerFatos, linhasDaCoorte, recorteDaCoorte } from "./tempo-coorte";
import { relogioPorTarefa } from "./relogio";
import { medidas } from "../lib/medidas";
import type { Periodo } from "./dashboard";
import type { Billing, Provider, Source, Tokens } from "./types";

export interface Metric {
  tokens: Tokens & { total: number | null };
  nanoUsd: number | null;
  missing: number;
  calls: number;
  startedAt: string | null;
  endedAt: string | null;
  durationMs: number | null;
  agents: number;
}
export interface RunSummary {
  id: number;
  externalId: string;
  source: Source;
  kind: "main" | "subagent" | "bot" | "fabrica_role";
  name: string;
  role: string | null;
  project: string;
  cwd: string | null;
  branch: string | null;
  taskId: string | null;
  model: string | null;
  models: string[];
  status: "running" | "done" | "failed" | "idle" | "sem-sinal" | "unknown";
  statusInferred: boolean;
  billing: Billing;
  startedAt: string | null;
  endedAt: string | null;
  originRemoved: boolean;
  /** worker ou juiz: aparece no grafo de quem chamou, não na lista */
  child: boolean;
  /** só na execução de juiz com linha no ledger; campo ausente = null ("não registrado") */
  judgment: Judgment | null;
  /** especialista por fonte estruturada (src/lib/papel.ts); null = não declarado */
  especialista: string | null;
  catalogo: Catalogo | null;
  /** sessão de despacho que ainda não disse a especialidade: "abrindo", e depois de 2 min o aviso; null nas demais */
  abertura: Abertura | null;
}
export interface Judgment {
  verdict: string | null;
  passes: number | null;
  judgeType: string | null;
  judgeTemperature: number | null;
}
/** O que só a lista mostra; os selos contam os mesmos nós de `runTree`. */
export type ListedRun = RunSummary & { label: string; repo: string; workers: number; judges: number; over200k: number; nanoUsd: number | null; missing: number; runIds: number[]; solto?: string; parte?: { id: number; root: number; label: string; semSupervisor: boolean } };
export type Node = RunSummary & { fatosAgente?: Omit<SessaoAgentes, "tarefas">; papel: Papel; /** o que a sessão é quando não há especialista (nunca "não declarado") */ semEspecialista: string; /** título curto do despacho Orca desta sessão, pelo `--dispatch-id` do pedido; null sem despacho */ titulo?: string | null; own: Metric; subtree: Metric; subtreeRuns: number[]; hasChildren: boolean; maxContext: number | null; effort: string | null; /** estado verdadeiro (F18a): o mesmo que a arquitetura da tarefa mostra para o supervisor */ estado: EstadoAgente };
export interface Edge {
  from: number;
  to: number;
  kind: "spawn" | "handoff" | "participated";
  evidence: string;
  inferred: boolean;
  originRemoved?: boolean;
}
export interface EventRow {
  id: number;
  ts: string | null;
  type: string;
  name: string | null;
  body: string;
  truncated: boolean;
  sourcePath: string;
  line: number;
}
export interface Decision {
  id: number;
  who: string;
  what: string;
  why: string | null;
  evidenceRef: string;
  at: string | null;
  taskId: string | null;
}

export interface Call {
  id: number;
  runId: number;
  ts: string | null;
  model: string | null;
  purpose: string | null;
  tokens: Tokens;
  nanoUsd: number | null;
  /** arquivo e linha da linha de uso na fonte */
  fonte: string;
  /** registro model-calls sem usage: não há o que precificar, e não é "sem preço" */
  noTokens: boolean;
  /** effort lido da fonte nesta chamada; null = a fonte não trouxe (nunca presumido) */
  effort: string | null;
}

const CATEGORIES = ["input", "output", "cacheWriteShort", "cacheWriteLong", "cacheRead"] as const;

export const prices = (): PriceTable => loadPrices(process.env.OBS_PRICES || "config/prices.json");
export const clock = () => (process.env.OBS_NOW ? Date.parse(process.env.OBS_NOW) : Date.now());

function rows(db: Db, sql: string, ...args: (string | number)[]): any[] {
  return db.raw.prepare(sql).all(...args) as any[];
}

/** Chamadas com o equivalente calculado; `where` é SQL fixo, valores sempre em `args`. */
export function calls(db: Db, where = "1", ...args: (string | number)[]): Call[] {
  const table = prices();
  return rows(db, `SELECT id, run_id, ts, provider, model, purpose, input, output, cache_write_short, cache_write_long, cache_read, reasoning, speed, geo, effort, src_path, src_line FROM usage WHERE ${where}`, ...args).map((r) => {
    const tokens: Tokens = {
      input: r.input,
      output: r.output,
      cacheWriteShort: r.cache_write_short,
      cacheWriteLong: r.cache_write_long,
      cacheRead: r.cache_read,
      reasoning: r.reasoning,
    };
    const price = priceCall(table, { provider: r.provider as Provider, model: r.model ?? "", at: new Date(r.ts ?? NaN), tokens, speed: r.speed, geo: r.geo });
    return { id: r.id, runId: r.run_id, ts: r.ts, model: r.model, purpose: r.purpose ?? null, tokens, nanoUsd: price.nanoUsd, fonte: `${r.src_path}:${r.src_line}`, noTokens: r.purpose != null && CATEGORIES.every((k) => tokens[k] === null), effort: r.effort || null };
  });
}

/** Modelos com chamadas e sem preço na data da última delas, do que mais aparece ao que menos aparece. Uma consulta agregada: o preço é conferido por modelo, não por chamada. */
export function semPrecoCadastrado(db: Db): { modelo: string; chamadas: number }[] {
  const table = prices();
  const um: Tokens = { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, reasoning: null };
  const grupos = rows(db, "SELECT provider, model, count(*) AS n, max(ts) AS ts FROM usage WHERE input IS NOT NULL AND output IS NOT NULL GROUP BY provider, model ORDER BY n DESC") as { provider: Provider; model: string | null; n: number; ts: string | null }[];
  return grupos
    .filter((g) => priceCall(table, { provider: g.provider, model: g.model ?? "", at: new Date(g.ts ?? NaN), tokens: um, speed: null, geo: null }).nanoUsd === null)
    .map((g) => ({ modelo: g.model ?? "sem modelo", chamadas: Number(g.n) }));
}

/** Chamadas de um run, uma por linha de uso, com os tokens de cada categoria, o equivalente e a fonte; na ordem da tabela, sem ordenar por hora. */
export function callDetails(db: Db, runId: number): Call[] {
  return calls(db, "run_id = ?", runId);
}

/** Tokens de cada tipo; escrita de cache é a curta mais a longa, e null só quando as duas são null. */
export interface TokensPorTipo {
  input: number | null;
  output: number | null;
  cacheWrite: number | null;
  cacheRead: number | null;
}
const tokensPorTipo = (t: Tokens): TokensPorTipo => ({
  input: t.input,
  output: t.output,
  cacheWrite: t.cacheWriteShort === null && t.cacheWriteLong === null ? null : (t.cacheWriteShort ?? 0) + (t.cacheWriteLong ?? 0),
  cacheRead: t.cacheRead,
});

/** Cada chamada de um run, com o id da linha, o total de tokens, o equivalente, a finalidade (só no registro model-calls), o effort, a fonte e os tokens por tipo. */
export function callSpans(db: Db, runId: number): { id: number; ts: string | null; model: string | null; purpose: string | null; tokens: number | null; nanoUsd: number | null; effort: string | null; fonte: string; tokensBy: TokensPorTipo }[] {
  return calls(db, "run_id = ?", runId).map((c) => ({ id: c.id, ts: c.ts, model: c.model, purpose: c.purpose, tokens: metric([c]).tokens.total, nanoUsd: c.nanoUsd, effort: c.effort, fonte: c.fonte, tokensBy: tokensPorTipo(c.tokens) }));
}

type Span = { startedAt: string | null; endedAt: string | null };

/**
 * Soma. Ausente continua null. Com `spans`, início, fim e duração são os das execuções que têm chamadas;
 * sem ele (recortes do FinOps e por modelo), os das próprias chamadas, e a duração é a soma por execução.
 */
export function metric(list: Call[], spans?: Map<number, Span>): Metric {
  const sum: Record<string, number | null> = { input: null, output: null, cacheWriteShort: null, cacheWriteLong: null, cacheRead: null, reasoning: null, total: null };
  const add = (key: string, v: number | null) => {
    if (v !== null) sum[key] = (sum[key] ?? 0) + v;
  };
  let nanoUsd: number | null = null;
  let missing = 0;
  const own = new Map<number, [string, string]>();
  const agents = new Set<number>();
  for (const c of list) {
    agents.add(c.runId);
    for (const k of CATEGORIES) {
      add(k, c.tokens[k]);
      add("total", c.tokens[k]);
    }
    add("reasoning", c.tokens.reasoning);
    if (c.nanoUsd === null) missing += c.noTokens ? 0 : 1;
    else nanoUsd = (nanoUsd ?? 0) + c.nanoUsd;
    if (!spans && c.ts) {
      const at = own.get(c.runId);
      if (!at) own.set(c.runId, [c.ts, c.ts]);
      else {
        if (c.ts < at[0]) at[0] = c.ts;
        if (c.ts > at[1]) at[1] = c.ts;
      }
    }
  }
  let startedAt: string | null = null;
  let endedAt: string | null = null;
  const stretch = (a: string | null, b: string | null) => {
    if (a && (!startedAt || a < startedAt)) startedAt = a;
    if (b && (!endedAt || b > endedAt)) endedAt = b;
  };
  if (spans) for (const id of agents) stretch(spans.get(id)?.startedAt ?? null, spans.get(id)?.endedAt ?? null);
  else for (const [a, b] of own.values()) stretch(a, b);
  const durationMs = spans
    ? startedAt && endedAt
      ? Date.parse(endedAt) - Date.parse(startedAt)
      : null
    : own.size
      ? [...own.values()].reduce((t, [a, b]) => t + Date.parse(b) - Date.parse(a), 0)
      : null;
  return { tokens: sum as unknown as Metric["tokens"], nanoUsd, missing, calls: list.length, startedAt, endedAt, durationMs, agents: agents.size };
}

export function group<K, T = Call>(list: T[], key: (c: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const c of list) {
    const k = key(c);
    const g = map.get(k);
    if (g) g.push(c);
    else map.set(k, [c]);
  }
  return map;
}

export function judgments(db: Db, runId?: number): Map<number, Judgment> {
  // somente leitura num banco ainda não migrado: sem a tabela, o julgamento é "não registrado"
  if (!rows(db, "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'judgment'").length) return new Map();
  const [onde, args]: [string, number[]] = runId === undefined ? ["1", []] : ["run_id = ?", [runId]];
  return new Map(
    rows(db, `SELECT * FROM judgment WHERE ${onde}`, ...args).map((j) => [
      j.run_id as number,
      { verdict: j.verdict && redact(j.verdict), passes: j.passes, judgeType: j.judge_type && redact(j.judge_type), judgeTemperature: j.judge_temperature },
    ]),
  );
}

const spawnedIds = (db: Db) => new Set<number>(rows(db, "SELECT to_id FROM edge WHERE kind = 'spawn'").map((e) => e.to_id));

/** O que o estado do detalhe (`estado.ts`) vira na lista; código fora daqui deixa a linha como "idle". */
const STATUS_DO_ESTADO: Partial<Record<CodigoEstado, RunSummary["status"]>> = { andamento: "running", "sem-sinal": "sem-sinal", concluido: "done", falhou: "failed" };

/** As linhas que sairiam "idle" recebem o estado do detalhe, numa chamada só de `estadosDe` para todas; muda as próprias linhas. */
function comEstado(db: Db, linhas: RunSummary[]): void {
  const paradas = linhas.filter((l) => l.status === "idle");
  const ids = paradas.map((l) => l.id);
  if (!ids.length) return;
  const estados = estadosDe(db, ids, { agora: clock(), papel: new Map(), descendentes: descendentesPorSpawn(db, ids) });
  for (const l of paradas) l.status = STATUS_DO_ESTADO[estados.get(l.id)!.codigo] ?? l.status;
}

function summary(r: any, models: Map<string | null, { length: number }>, judged: Map<number, Judgment>, spawned: Set<number>): RunSummary {
  const used = [...models.entries()].filter((e): e is [string, { length: number }] => !!e[0]).sort((a, b) => b[1].length - a[1].length);
  const live = r.mtime && Math.abs(clock() - Number(r.mtime)) < 60_000;
  const [status, statusInferred]: [RunSummary["status"], boolean] = r.outcome
    ? [r.outcome, !!r.inferred]
    : live && r.source !== "fabrica"
      ? ["running", true]
      : [r.ended_at && r.source !== "fabrica" ? "idle" : "unknown", true]; // linha do ledger já está encerrada
  return {
    id: r.id,
    externalId: r.external_id,
    source: r.source,
    kind: r.kind,
    name: redact(r.name ?? r.title ?? r.role ?? r.external_id),
    role: r.role && redact(r.role),
    project: redact(r.project),
    cwd: r.cwd && redact(r.cwd),
    branch: r.branch && redact(r.branch),
    taskId: r.task_id,
    model: used[0]?.[0] ?? null,
    models: used.map(([m]) => m),
    status,
    statusInferred,
    billing: r.billing,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    originRemoved: !!r.origin_removed,
    child: spawned.has(r.id) || r.role === "judge",
    judgment: judged.get(r.id) ?? null,
    especialista: r.especialista ?? null,
    catalogo: r.catalogo ?? null,
    abertura: aberturaDe(semDeclaracao(r.fontes), r.started_at ?? null, clock()),
  };
}

/** A marca de `fontes` de quem é supervisor sem especialidade declarada (gravada por `deriveAgentes`); só a forma exata, sem ler o JSON. */
const semDeclaracao = (fontes: unknown) => typeof fontes === "string" && fontes.includes('"semDeclaracao":true');

/** Mensagens do usuário por execução, na ordem do instante; a 1ª é o pedido (no Codex, a 1ª que não é só contexto injetado). */
const USER_MESSAGES = (onde: string, varre: boolean) => `SELECT e.run_id, e.body, r.source FROM event e${varre ? " NOT INDEXED" : ""} JOIN run r ON r.id = e.run_id
  WHERE e.type = 'message' AND e.name = 'user'${onde} ORDER BY ${varre ? "+" : ""}e.run_id, julianday(e.ts), e.id`;
/** A partir de tantas execuções, ler a tabela \`event\` em sequência custa menos que saltar por \`event_run\` (a frio, 4x menos com 12 mil). */
export const VARRE_A_PARTIR_DE = 2_000;
/** Execuções com alguma chamada de contexto acima de 200k (mesma soma de `maxContext`), entre as que `onde` escolhe. */
const BIG_CONTEXT = (onde: string) => `SELECT DISTINCT run_id FROM usage
  WHERE ${onde} AND input + coalesce(cache_read, 0) + coalesce(cache_write_short, 0) + coalesce(cache_write_long, 0) > 200000`;

const spansOf = (runs: any[]) => new Map<number, Span>(runs.map((r) => [r.id, { startedAt: r.started_at, endedAt: r.ended_at }]));

/** Uma página da lista: as `limit` execuções abríveis mais recentes que passam em `q` e `workers`, com o total que passa (`count`) e o de abríveis (`all`). */
/** `trecho`: só as execuções que começaram em [from, to) (a lista de um período). */
export interface Pagina { limit: number; q?: string; workers?: boolean; id?: number; trecho?: { from: Date; to: Date }; porFactory?: { dona: Map<number, string>; declaradas: { id: string }[] } }
export interface GrupoDeSoltos { key: string; repo: string; dia: string; startedAt: string | null; motivos: { motivo: string; n: number }[]; runs: ListedRun[] }
// `antigos`: soltos de antes do registro de nascimento (vão para o fim da lista); `grupos`: os demais soltos (alarme, no topo)
export interface PaginaDeExecucoes { runs: ListedRun[]; count: number; all: number; grupos?: GrupoDeSoltos[]; antigos?: GrupoDeSoltos[]; /** execuções de `count` por factory, quando a página pede */ porFactory?: Record<string, number> }
// mesmo texto do motivo padrão de `soltosDe` (derive.ts): o que não tem motivo do registro e nasceu antes dele
const ANTES_DO_REGISTRO = "lançado por script, antes do registro de nascimento";

export function listRuns(db: Db, f: { project?: string; tarefa?: number; dentro?: Set<number>; page: Pagina }): PaginaDeExecucoes;
export function listRuns(db: Db, f?: { project?: string; tarefa?: number; dentro?: Set<number> }): ListedRun[];
/** Execuções da lista: recorte, página, grupos de soltos e, para quem sairia "idle", o estado do detalhe. */
export function listRuns(db: Db, f: { project?: string; tarefa?: number; dentro?: Set<number>; page?: Pagina } = {}): ListedRun[] | PaginaDeExecucoes {
  // recorte: `dentro` são as sessões dele (o filtro Tarefa põe as da tarefa); sessão fora do recorte não passa
  const dentro = f.dentro ?? (f.tarefa === undefined ? undefined : new Set(execucoesDaTarefa(db, f.tarefa)));
  const passa = (id: number) => dentro === undefined || dentro.has(id);
  if (f.page?.id !== undefined) return runPorId(db, f.project, f.page.id, f.page, passa);
  const nome = f.project ? redact(f.project) : undefined;
  const runs = rows(db, "SELECT * FROM run ORDER BY started_at DESC, id");
  const models = new Map<number, Map<string | null, { length: number }>>();
  for (const r of rows(db, "SELECT run_id, model, count(*) AS n FROM usage GROUP BY run_id, model")) {
    const m = models.get(r.run_id) ?? new Map();
    models.set(r.run_id, m.set(r.model, { length: r.n }));
  }
  const judged = judgments(db);
  const spawned = spawnedIds(db);
  const next = group(rows(db, "SELECT from_id, to_id FROM edge"), (e: any) => e.from_id as number);
  const judgeIds = new Set<number>(rows(db, "SELECT id FROM run WHERE role = 'judge'").map((r) => r.id));
  const big = new Set<number>(rows(db, BIG_CONTEXT("1")).map((r) => r.run_id));
  const first = primeiroPedido(db);
  const fabrica = dadosDaFabrica(db);
  // parte barata, para todas: alcance pelas arestas, nomes e contagens; o custo fica para as que vão na lista
  const base = runs.map((r) => {
    const reach = new Set<number>([r.id]);
    for (const from of reach) for (const e of next.get(from) ?? []) reach.add(e.to_id);
    const nodes = [...reach];
    const { label, repo } = nomeDaExecucao(r, first.get(r.id) ?? null, fabrica);
    const row: RunSummary & Pick<ListedRun, "label" | "repo" | "workers" | "judges"> = {
      ...summary(r, models.get(r.id) ?? new Map(), judged, spawned),
      label,
      repo,
      // a raiz (primeiro nó) não é worker dela mesma
      workers: nodes.slice(1).filter((id) => !judgeIds.has(id)).length,
      judges: nodes.filter((id) => judgeIds.has(id)).length,
    };
    return { nodes, row };
  });
  if (!f.page) {
    // uma leitura da tabela de preços e das chamadas para a lista toda; cada custo soma as chamadas do próprio alcance
    // com filtro, a linha sintética da Fábrica fica de fora (a lista não a mostra)
    const porRun = group(calls(db), (c) => c.runId);
    const listadas = base.filter((b) => passa(b.row.id) && (nome === undefined || (b.row.kind !== "fabrica_role" && doProjeto(nome, b.row))));
    comEstado(db, listadas.map((b) => b.row));
    return listadas.map((b) => completa(b, porRun, big));
  }
  const { limit, q = "", workers, trecho } = f.page;
  const busca = fold(q.trim());
  // mesma ordem da lista: o instante, mais recente primeiro; sem data vai para o fim
  const at = (b: (typeof base)[number]) => Date.parse(b.row.startedAt ?? "") || 0;
  // com recorte, as execuções dele (B-2); sem, as que a lista abre
  const execucoes = dentro === undefined ? undefined : execucoesDe(db, dentro);
  // a linha sintética da Fábrica (fabrica_role) não é raiz da lista: o supervisor real é que aparece; por id ela segue abrindo
  const todas = base.filter((b) => (execucoes ? execucoes.has(b.row.id) : openable(b.row)) && b.row.kind !== "fabrica_role" && doProjeto(nome, b.row) && (trecho === undefined || noTrecho(b.row.startedAt, trecho))).sort((a, b) => at(b) - at(a));
  // executores soltos (meta `soltos`: {id da execução: motivo}) saem das linhas e vão para grupos por projeto e dia
  const soltos = soltosDoBanco(db);
  const abriveis = todas.filter((b) => !(b.row.id in soltos));
  const passam = abriveis.filter(({ row }) => casa(row, workers, busca));
  const escolhidas = passam.slice(0, limit);
  // mesma janela de tempo da página: sem mais linhas a mostrar, os grupos vão até o fim
  const corte = passam.length > limit && escolhidas.length ? at(escolhidas[escolhidas.length - 1]!) : -Infinity;
  const nosGrupos = todas.filter((b) => b.row.id in soltos && at(b) >= corte && casa(b.row, workers, busca));
  // só as chamadas das execuções desta página; o custo de cada uma soma o próprio alcance
  const [where, args] = inRuns([...new Set([...escolhidas, ...nosGrupos].flatMap((b) => b.nodes))]);
  const porRun = group(calls(db, where, ...args), (c) => c.runId);
  comEstado(db, [...escolhidas, ...nosGrupos].map((b) => b.row));
  const grupos = new Map<string, GrupoDeSoltos>();
  const antigos = new Map<string, GrupoDeSoltos>();
  for (const b of nosGrupos) {
    const dia = (b.row.startedAt ?? "").slice(0, 10);
    const key = `${b.row.repo}|${dia}`;
    const motivo = soltos[b.row.id]!;
    const mapa = motivo === ANTES_DO_REGISTRO ? antigos : grupos;
    const g = mapa.get(key) ?? { key, repo: b.row.repo, dia, startedAt: b.row.startedAt, motivos: [], runs: [] };
    const m = g.motivos.find((x) => x.motivo === motivo);
    if (m) m.n++;
    else g.motivos.push({ motivo, n: 1 });
    g.runs.push({ ...completa(b, porRun, big), solto: motivo });
    mapa.set(key, g);
  }
  const pedido = f.page.porFactory;
  // as linhas que passam nos cortes da lista, sem a escolha de abrir (B-2): cada uma conta na factory dela, como `factory=` a mostra
  const porFactory =
    pedido &&
    porFactoriaDaLista(
      db,
      base.filter((b) => passa(b.row.id) && b.row.kind !== "fabrica_role" && doProjeto(nome, b.row) && (trecho === undefined || noTrecho(b.row.startedAt, trecho)) && !(b.row.id in soltos) && casa(b.row, workers, busca)),
      base,
      pedido,
    );
  return { runs: escolhidas.map((b) => completa(b, porRun, big)), count: passam.length, all: abriveis.length, grupos: [...grupos.values()], antigos: [...antigos.values()], ...(porFactory && { porFactory }) };
}

/** Linha antes do custo: o alcance (a execução e o que ela alcança, em ordem) e os campos da lista. */
type Base = { nodes: number[]; row: RunSummary & Pick<ListedRun, "label" | "repo" | "workers" | "judges"> };

// custo da execução + tudo que ela chamou; null sem chamada (mesma regra de metricOfRuns)
function completa({ nodes, row }: Base, porRun: Map<number, Call[]>, grandes: Set<number>): ListedRun {
  const { nanoUsd, missing } = metric(nodes.flatMap((id) => porRun.get(id) ?? []));
  return { ...row, over200k: nodes.filter((id) => grandes.has(id)).length, nanoUsd, missing, runIds: nodes };
}

/**
 * `porFactory` da lista (B-1 a B-3): cada linha candidata conta na factory dela (`dona`) se o filtro `factory=` dela a mostraria,
 * pela mesma regra de `execucoesDe`: chamada por spawn de uma sessão da mesma factory, ou juiz, não abre como linha. Uma leitura
 * das arestas `spawn`; `todas` acha as sintéticas da Fábrica, que não chamam ninguém na conta. Sem dona, a linha não conta.
 */
function porFactoriaDaLista(db: Db, candidatas: Base[], todas: Base[], pedido: { dona: Map<number, string>; declaradas: { id: string }[] }): Record<string, number> {
  const sinteticas = new Set(todas.filter((b) => b.row.kind === "fabrica_role").map((b) => b.row.id));
  const pais = new Map<number, number[]>();
  for (const e of db.raw.prepare("SELECT from_id, to_id FROM edge WHERE kind = 'spawn'").all() as { from_id: number; to_id: number }[]) {
    if (!sinteticas.has(e.from_id)) pais.set(e.to_id, [...(pais.get(e.to_id) ?? []), e.from_id]);
  }
  const donas: string[] = [];
  for (const { row } of candidatas) {
    const f = pedido.dona.get(row.id);
    if (f === undefined) continue;
    const filhaDaMesma = (pais.get(row.id) ?? []).some((p) => pedido.dona.get(p) === f);
    if (openable({ child: filhaDaMesma || row.role === "judge", kind: row.kind, source: row.source, role: row.role })) donas.push(f);
  }
  return contaPorFactory(pedido.declaradas, donas);
}

/** Filtros da página sobre uma linha: só com workers, e a busca (já sem caixa e acento) em rótulo, nome cru, repo, branch e tarefa. */
const casa = (row: RunSummary & Pick<ListedRun, "label" | "repo" | "workers">, workers: boolean | undefined, busca: string) =>
  (!workers || row.workers > 0) && (!busca || [row.label, row.name, row.repo, row.branch, row.taskId].some((v) => v && fold(v).includes(busca)));

/** A execução e o que ela alcança pelas arestas, na ordem em que a tabela `edge` as dá (rowid); um SELECT por nó. */
export function alcance(db: Db, id: number): number[] {
  const nodes = [id];
  const seen = new Set(nodes);
  for (const from of nodes)
    for (const e of rows(db, "SELECT to_id FROM edge WHERE from_id = ? ORDER BY rowid", from))
      if (!seen.has(e.to_id)) {
        seen.add(e.to_id);
        nodes.push(e.to_id);
      }
  return nodes;
}

/** Sessões do banco com o que a regra de abrir precisa; uma leitura da tabela `run`. */
interface SessaoDoBanco { id: number; kind: RunSummary["kind"]; role: string | null; source: Source; startedAt: string | null }
const sessoesDoBanco = (db: Db): SessaoDoBanco[] => db.raw.prepare("SELECT id, kind, role, source, started_at AS startedAt FROM run").all() as unknown as SessaoDoBanco[];
/** Se o instante (ISO) cai em [from, to); sem instante, não cai. */
const noTrecho = (iso: string | null, { from, to }: { from: Date; to: Date }): boolean => {
  const ms = iso === null ? NaN : Date.parse(iso);
  return ms >= from.getTime() && ms < to.getTime();
};

/** Execuções que o registro diz soltas (meta `soltos`: id → motivo). */
const soltosDoBanco = (db: Db): Record<string, string> => JSON.parse((rows(db, "SELECT value FROM meta WHERE key = 'soltos'")[0]?.value as string | undefined) ?? "{}");

/**
 * Execuções de um recorte (B-2): as sessões dele que a lista abre e que ninguém do mesmo recorte chamou (spawn). Quem chamou
 * de fora não conta: o supervisor chamado pela conversa de um bot aparece na tarefa, com os workers e juízes dele.
 */
export function execucoesDe(db: Db, sessoes: Set<number>): Set<number> {
  const chamadas = new Set(
    (db.raw.prepare("SELECT from_id, to_id FROM edge WHERE kind = 'spawn'").all() as { from_id: number; to_id: number }[])
      .filter((e) => sessoes.has(e.from_id))
      .map((e) => e.to_id),
  );
  return new Set(
    sessoesDoBanco(db)
      .filter((r) => sessoes.has(r.id) && r.kind !== "fabrica_role" && openable({ child: chamadas.has(r.id) || r.role === "judge", kind: r.kind, source: r.source, role: r.role }))
      .map((r) => r.id),
  );
}

/** Os números das duas listas de um recorte, pelas mesmas regras delas: execuções sem os soltos; traces sem a linha sintética da Fábrica. `trecho`: só as que começaram nele. */
export function contaListas(db: Db, sessoes: Set<number>, trecho?: { from: Date; to: Date }): { execucoes: number; traces: number } {
  const soltos = soltosDoBanco(db);
  const linhas = sessoesDoBanco(db).filter((r) => sessoes.has(r.id) && (trecho === undefined || noTrecho(r.startedAt, trecho)));
  const dentro = new Set(linhas.map((r) => r.id));
  return {
    execucoes: [...execucoesDe(db, sessoes)].filter((id) => dentro.has(id) && !(id in soltos)).length,
    traces: linhas.filter((r) => r.kind !== "fabrica_role").length,
  };
}

/** `?id=N`: só a execução N, o alcance dela e o que a linha usa; a mesma saída de `listRuns` com página, sem ler a base inteira. */
function runPorId(db: Db, project: string | undefined, id: number, { q = "", workers }: Pagina, passa: (id: number) => boolean): PaginaDeExecucoes {
  const nome = project ? redact(project) : undefined;
  // `all`: as listáveis do filtro, pela mesma regra da lista (`openable` sem fabrica_role; filho = alvo de spawn ou juiz)
  const all = nome === undefined ? (rows(db, `SELECT count(*) AS n FROM run WHERE ${LISTAVEIS}`)[0].n as number) : contaDoProjeto(db, nome);
  const r = rows(db, "SELECT * FROM run WHERE id = ?", id)[0];
  if (!r) return { runs: [], count: 0, all };
  const models = new Map<string | null, { length: number }>(
    rows(db, "SELECT model, count(*) AS n FROM usage WHERE run_id = ? GROUP BY model", id).map((m): [string | null, { length: number }] => [m.model, { length: m.n }]),
  );
  const spawned = new Set<number>(rows(db, "SELECT to_id FROM edge WHERE kind = 'spawn' AND to_id = ?", id).map((e) => e.to_id));
  const nodes = alcance(db, id);
  const juizes = new Set<number>(rows(db, `SELECT id FROM run WHERE role = 'judge' AND id IN (${marks(nodes)})`, ...nodes).map((j) => j.id));
  const fabrica = dadosDaFabrica(db);
  const { label, repo } = nomeDaExecucao(r, primeiroPedido(db, id).get(id) ?? null, fabrica);
  const row = {
    ...summary(r, models, judgments(db, id), spawned),
    label,
    repo,
    // a raiz (primeiro nó) não é worker dela mesma
    workers: nodes.slice(1).filter((n) => !juizes.has(n)).length,
    judges: nodes.filter((n) => juizes.has(n)).length,
  };
  const parte = despachada(row) ? coordenadora(db, id, fabrica) : undefined;
  if (!(openable(row) || parte) || !doProjeto(nome, row) || !casa(row, workers, fold(q.trim())) || !passa(id)) return { runs: [], count: 0, all };
  const [where, args] = inRuns(nodes);
  const porRun = group(calls(db, where, ...args), (c) => c.runId);
  const grandes = new Set<number>(rows(db, BIG_CONTEXT(where), ...args).map((g) => g.run_id));
  comEstado(db, [row]);
  return { runs: [{ ...completa({ nodes, row }, porRun, grandes), ...(parte && { parte }) }], count: 1, all };
}

/**
 * Coordenadora de uma execução despachada: 1ª aresta spawn que chega nela; sem spawn (juiz), a 1ª `participated` em qualquer sentido; `root` sobe só os spawns, sem repetir nó.
 * `semSupervisor`: a execução é worker da Orca, não chamou ninguém, e quem a chamou não tem papel gravado (bot ou conversa comum).
 */
function coordenadora(db: Db, id: number, fabrica: Fabrica): { id: number; root: number; label: string; semSupervisor: boolean } | undefined {
  const pai = (n: number) => rows(db, "SELECT from_id FROM edge WHERE kind = 'spawn' AND to_id = ? ORDER BY rowid LIMIT 1", n)[0]?.from_id as number | undefined;
  // o juiz participou do supervisor sem spawn: a aresta vale nos dois sentidos
  const participante = (): number | undefined => {
    const e = rows(db, "SELECT from_id, to_id FROM edge WHERE kind = 'participated' AND from_id != to_id AND (from_id = ? OR to_id = ?) ORDER BY rowid LIMIT 1", id, id)[0];
    return e ? (e.from_id === id ? e.to_id : e.from_id) : undefined;
  };
  const imediata = pai(id) ?? participante();
  if (imediata === undefined) return undefined;
  const vistos = new Set<number>([id]);
  let root = imediata;
  for (let p: number | undefined = imediata; p !== undefined && !vistos.has(p); p = pai(p)) {
    vistos.add(p);
    root = p;
  }
  const r = rows(db, "SELECT * FROM run WHERE id = ?", imediata)[0];
  if (!r) return undefined;
  // título curto, nunca a 1ª mensagem: bot sem nome/título usa o nome do bot (role); senão o nome ou o título de reserva
  const doDespacho = tituloDoDespachado(primeiroPedido(db, imediata).get(imediata) ?? null, fabrica);
  const label = doDespacho ?? (r.kind === "bot" && !r.name && !r.title && r.role ? redact(r.role) : nomeDaExecucao(r, null, fabrica).label);
  const eu = rows(db, "SELECT papel FROM run WHERE id = ?", id)[0];
  const chamou = rows(db, "SELECT 1 AS ok FROM edge WHERE kind = 'spawn' AND from_id = ? LIMIT 1", id).length > 0;
  return { id: imediata, root, label, semSupervisor: eu?.papel === "worker" && !chamou && !r.papel };
}

/** Sem acento nem caixa: a mesma comparação da busca da lista. */
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Total das execuções da lista (todas as chamadas, com ou sem instante). */
export function totalMetric(db: Db, project?: string): Metric {
  const [where, args]: [string, number[]] = project ? inRuns(runsOfProject(db, project)) : ["1", []];
  return metric(calls(db, where, ...args), spansOf(rows(db, "SELECT id, started_at, ended_at FROM run")));
}

const marks = (ids: number[]) => ids.map(() => "?").join(",");
/** Cláusula `run_id` para ids inteiros, como parâmetros; lista vazia não casa nada. */
const inRuns = (ids: number[]): [string, number[]] => (ids.length ? [`run_id IN (${marks(ids)})`, ids] : ["0", []]);

/** Projeto curto de uma execução: a mesma regra da lista de Execuções (cópia temporária junta as worktrees). */
const projetoCurto = (r: { cwd: string | null; project: string }) => repoOf(r.cwd && redact(r.cwd), redact(r.project));

/** Execuções listáveis: a mesma regra do `all` (sem o juiz nem o filho de spawn). */
const LISTAVEIS = "kind IN ('main', 'bot') AND role IS NOT 'judge' AND id NOT IN (SELECT to_id FROM edge WHERE kind = 'spawn')";

/** Quantas execuções listáveis passam no filtro por projeto (nome cru ou repositório resolvido). */
function contaDoProjeto(db: Db, nome: string): number {
  const pedidos = primeiroPedido(db);
  const fabrica = dadosDaFabrica(db);
  return rows(db, `SELECT id, project, cwd, name, title FROM run WHERE ${LISTAVEIS}`).filter((r) => doProjeto(nome, { project: redact(r.project), repo: repoDaExecucao(r, pedidos.get(r.id) ?? null, fabrica) })).length;
}

/** Execuções de um projeto, pelo nome cru ou pelo repositório resolvido (o da lista e do FinOps). Devolve só ids: nada do texto da URL vai para a SQL. */
function runsOfProject(db: Db, project: string): number[] {
  const nome = redact(project);
  const pedidos = primeiroPedido(db);
  const fabrica = dadosDaFabrica(db);
  return rows(db, "SELECT id, project, cwd, name, title FROM run")
    .filter((r) => doProjeto(nome, { project: r.project, repo: repoDaExecucao(r, pedidos.get(r.id) ?? null, fabrica) }))
    .map((r) => r.id as number);
}

/** 1º pedido do usuário de cada execução (no Codex, a 1ª que não é só contexto injetado); com `runId`, só o da execução. */
export function primeiroPedido(db: Db, runId?: number): Map<number, string> {
  return runId === undefined ? primeirosEm(db, "", [], true) : primeirosEm(db, " AND e.run_id = ?", [runId]);
}

/** O mesmo 1º pedido de `primeiroPedido`, para um conjunto de execuções, numa consulta só. */
export function primeirosPedidos(db: Db, ids: number[]): Map<number, string> {
  return ids.length ? primeirosEm(db, ` AND e.run_id IN (${marks(ids)})`, ids, ids.length >= VARRE_A_PARTIR_DE) : new Map<number, string>();
}

function primeirosEm(db: Db, onde: string, args: (string | number)[], varre = false): Map<number, string> {
  const first = new Map<number, string>();
  for (const m of db.raw.prepare(USER_MESSAGES(onde, varre)).iterate(...args) as Iterable<any>)
    if (!first.has(m.run_id) && !(m.source === "codex" && injected(m.body))) first.set(m.run_id, m.body);
  return first;
}

/** Linhas de papel da fábrica, lidas uma vez por chamada: o título do medidor de cada folha (`titulo` do runs.jsonl) e o repositório dela (`project`). */
interface Fabrica {
  titulos: Map<string, string>;
  projetos: Map<string, string>;
  /** `ref` e `latest` dos despachos do Orca → título do despacho (fonte 0 do nome) */
  despachos: Map<string, string>;
}
export function dadosDaFabrica(db: Db): Fabrica {
  const papeis = rows(db, "SELECT task_id, title, project FROM run WHERE kind = 'fabrica_role' AND task_id IS NOT NULL");
  return {
    titulos: new Map(papeis.filter((r) => r.title !== null).map((r): [string, string] => [r.task_id, r.title])),
    projetos: new Map(papeis.map((r): [string, string] => [r.task_id, r.project])),
    despachos: titulosDosDespachos(db),
  };
}

/**
 * Itens do Orca (`meta.orca`, só o formato que o adapter grava): o título do despacho é o do link ou, vazio, o do item.
 * A linha "Papel: …" do pedido é instrução, não nome: não vale, e o título do item é o que fica.
 */
export const tituloDoDespacho = (item: { title: string }, despacho: { title: string }): string =>
  despacho.title && !/^Papel\b/.test(despacho.title) ? despacho.title : item.title;

function titulosDosDespachos(db: Db): Map<string, string> {
  const titulos = new Map<string, string>();
  const estado = rows(db, "SELECT value FROM meta WHERE key = 'orca'")[0]?.value as string | undefined;
  const itens = (estado ? (JSON.parse(estado) as { items?: { title: string; dispatches: { ref: string; latest: string | null; title: string }[] }[] }).items : undefined) ?? [];
  for (const item of itens)
    for (const d of item.dispatches) {
      const titulo = tituloDoDespacho(item, d);
      for (const ref of [d.ref, d.latest]) if (ref && titulo) titulos.set(ref, titulo);
    }
  return titulos;
}

/** `--dispatch-id` do preâmbulo do Orca (o mesmo recorte de `derive.ts`: só antes de `=== TASK ===`); sem ele, undefined. */
export function idDoDespacho(pedido: string): string | undefined {
  const preambulo = pedido.split("=== TASK ===")[0]!.trimStart();
  return /^(You are working inside Orca|Please carry out this task from my Orca coordinator)/.test(preambulo) ? preambulo.match(/--dispatch-id (ctx_[0-9a-f]+)/)?.[1] : undefined;
}

/** Fonte 0 do nome: a execução despachada (supervisor ou worker) se chama pelo título do despacho, antes de nome e título gravados. */
function tituloDoDespachado(pedido: string | null, fabrica: Fabrica): string | null {
  const id = pedido === null ? undefined : idDoDespacho(pedido);
  return (id && fabrica.despachos.get(id)) || null;
}

// id de Task-Spec e ciclo (-c2, -d): mesmos padrões de label.ts, que não é tocado aqui
const ID_DE_FOLHA = /T-\d{8}-[a-z0-9]+(?:-[a-z0-9]+)*/;
const CICLO_DE_FOLHA = /-(c\d+|d)$/;

/** Repositório da folha: o 1º id conhecido do nome, do título ou do pedido (o id sem ciclo também conta). */
function projetoDaFolha(textos: (string | null)[], projetos: Map<string, string>): string | undefined {
  for (const texto of textos) {
    const id = texto ? ID_DE_FOLHA.exec(texto)?.[0] : undefined;
    const projeto = id && (projetos.get(id) ?? projetos.get(id.replace(CICLO_DE_FOLHA, "")));
    if (projeto) return projeto;
  }
  return undefined;
}

/**
 * Nome da lista de Execuções e projeto curto de uma execução: uma só regra, usada pela lista. O repositório do cartão
 * de uma pasta temporária sem pai vira o da folha da fábrica, se ela for conhecida; `projetoCurto` (FinOps) não muda.
 */
function nomeDaExecucao(r: any, pedido: string | null, fabrica: Fabrica): { label: string; repo: string } {
  const label = tituloDoDespachado(pedido, fabrica) ?? labelOf({ name: r.name, title: r.title, source: r.source, startedAt: r.started_at }, pedido, projetoCurto(r), { titulos: fabrica.titulos, role: r.role });
  return { label, repo: repoDaExecucao(r, pedido, fabrica) };
}

/** Repositório resolvido de uma execução: o da pasta, ou o da folha conhecida quando a pasta é temporária. O filtro e o FinOps usam este. */
function repoDaExecucao(r: any, pedido: string | null, fabrica: Fabrica): string {
  const repo = projetoCurto(r);
  return (repo === "cópia temporária" && projetoDaFolha([r.name, r.title, pedido], fabrica.projetos)) || repo;
}

/** Filtro por projeto: o nome cru da pasta ou o repositório resolvido (`undefined`: sem filtro). */
const doProjeto = (nome: string | undefined, r: { project: string; repo: string }) => nome === undefined || r.project === nome || r.repo === nome;

/** Nome de cada agente (external_id) em "Por agente": o da execução de menor id; nomes repetidos ganham a hora. */
function nomesDeAgente(runs: Map<number, any>, ids: Iterable<number>, pedidos: Map<number, string>, fabrica: Fabrica): Map<string, string> {
  const porAgente = new Map<string, any>();
  for (const id of [...ids].sort((a, b) => a - b)) {
    const r = runs.get(id)!;
    if (!porAgente.has(r.external_id)) porAgente.set(r.external_id, r);
  }
  const nomes = comHora([...porAgente.values()].map((r) => ({ id: r.id as number, texto: nomeDaExecucao(r, pedidos.get(r.id) ?? null, fabrica).label, inicio: r.started_at as string | null })));
  return new Map<string, string>([...porAgente].map(([externalId, r]) => [externalId, nomes.get(r.id)!]));
}

/** Filhos iguais e sem filhos, a partir deste tanto, podem ser mostrados recolhidos. */
const GROUP_AT = 5;
export interface Group { id: string; parent: number; role: string; members: number[]; metric: Metric }

// contexto de uma chamada: tudo o que entrou no modelo; sem a entrada não dá para saber
function maxContext(list: Call[]): number | null {
  const sizes = list.flatMap(({ tokens: t }) => (t.input === null ? [] : [t.input + (t.cacheRead ?? 0) + (t.cacheWriteShort ?? 0) + (t.cacheWriteLong ?? 0)]));
  return sizes.length ? sizes.reduce((a, b) => Math.max(a, b)) : null;
}

/** Effort da última chamada que o traz (ordem da hora; sem hora vai para o fim; empate fica na ordem da tabela). Sem nenhum, null. */
export function lastEffort(list: Call[]): string | null {
  const instante = (c: Call) => (c.ts === null || Number.isNaN(Date.parse(c.ts)) ? Infinity : Date.parse(c.ts));
  const com = list
    .filter((c) => c.effort !== null)
    .sort((a, b) => (instante(a) < instante(b) ? -1 : instante(a) > instante(b) ? 1 : 0));
  return com.length ? com[com.length - 1]!.effort : null;
}

const SHELLS = new Set(["Bash", "shell", "exec", "exec_command"]);
/** A mesma pausa de `contas-tarefas`: par menor que ela já é trabalho pelos instantes, e o comando nem precisa ser lido. */
const PAR_LONGO_MS = 600_000;
/** O que só navega ou olha em volta de uma espera. Fora destas listas, a chamada conta como trabalho. */
const OLHA = /^(cd|echo|printf|date|tail|head|cat|grep|ls|wc|free|uptime|awk|cut|sort|uniq|tr|pgrep|ps|pwd|stat|df|seq|test|\[|true|false|:|break|continue|exit|for|done|fi|set|export|unset)$/;
const SO_LE = /^(git (-C \S+ )?(status|log|diff|show|rev-parse)|gh (pr|run) (view|list|checks)|orca orchestration (check|inbox)|sed (?!.*(\s-i|--in-place)))( |$)/;
const ESPERA = /^((sleep|wait)( |$)|gh .*--watch\b|gh run watch\b|orca orchestration (ask\b|check\b.*--wait\b))/;

/** Tarefa 413: o comando de terminal só espera? Exige uma espera e nada além de navegar e ler; forma não reconhecida, `false`. */
export function soEspera(comando: string): boolean {
  if (comando.includes("<<") || comando.includes("`")) return false;
  const limpo = comando
    .replace(/\\\n/g, " ")
    .replace(/'[^']*'|"(?:\\.|\$(?!\()|[^"\\$])*"/g, "q") // o texto entre aspas sai; com `$(…)` dentro, fica
    .replace(/(^|\s)#[^\n]*/g, "$1")
    .replace(/\d*>&\d|&?\d*>>?\s*\/dev\/null/g, " ");
  if (limpo.includes(">")) return false; // escreveu em arquivo
  let espera = false;
  for (const parte of limpo.split(/\$\(|[;\n|&()]/)) {
    const palavras = parte.trim().split(/\s+/);
    while (/^(if|then|elif|else|while|until|do|!|\{|\}|time|\w+=\S*)$/.test(palavras[0] ?? "")) palavras.shift();
    if (palavras[0] === "timeout") {
      palavras.shift();
      while (/^[-\d]/.test(palavras[0] ?? "")) palavras.shift();
    }
    const resto = palavras.join(" ");
    if (!resto) continue;
    if (ESPERA.test(resto)) espera = true;
    else if (!OLHA.test(palavras[0]!) && !SO_LE.test(resto)) return false;
  }
  return espera;
}

/** O corpo de uma chamada de terminal é JSON com `command` (ou `cmd`); outra forma conta como trabalho. */
function chamadaSoEspera(corpo: unknown): boolean {
  try {
    const { command, cmd } = JSON.parse(String(corpo)) as { command?: unknown; cmd?: unknown };
    const comando = command ?? cmd;
    return typeof comando === "string" && soEspera(comando);
  } catch {
    return false;
  }
}

/**
 * Trechos de trabalho das execuções `ids`: os instantes de cada uma (usage e event) pelo `trechosDe`, mais cada
 * chamada–resultado (mesmo `ref` na mesma execução), que conta mesmo quando passa do limite de pausa. Sem registro, `[]`.
 * O par de `AskUserQuestion` não se forma: ali se espera a pessoa. O desconto é aqui, por execução, para não apagar o
 * trabalho de quem corria em paralelo; a espera acima do limite de pausa sai como pausa em `tempoDoGrupo`.
 * Também não se forma o par do comando que só espera (`soEspera`).
 */
export function trechosDasExecucoes(db: Db, ids: number[]): Trecho[] {
  if (!ids.length) return [];
  const porRun = new Map<number, number[]>();
  const anota = (id: number, ts: string | null) => {
    const t = Date.parse(ts ?? "");
    if (!Number.isFinite(t)) return;
    const lista = porRun.get(id);
    if (lista) lista.push(t);
    else porRun.set(id, [t]);
  };
  for (const u of rows(db, `SELECT run_id, ts FROM usage WHERE run_id IN (${marks(ids)})`, ...ids)) anota(u.run_id, u.ts);
  const chamadas = new Map<string, { t: number; id: number; name: string | null }>();
  const corpo = db.raw.prepare("SELECT body FROM event WHERE id = ?");
  const pares: Trecho[] = [];
  for (const e of rows(db, `SELECT id, run_id, ts, type, name, ref FROM event WHERE run_id IN (${marks(ids)}) ORDER BY id`, ...ids)) {
    anota(e.run_id, e.ts);
    const t = Date.parse(e.ts ?? "");
    if (e.ref === null || !Number.isFinite(t)) continue;
    const chave = `${e.run_id}|${e.ref}`;
    if (e.type === "tool_call") {
      if (e.name !== "AskUserQuestion" && !chamadas.has(chave)) chamadas.set(chave, { t, id: e.id, name: e.name });
    } else if (e.type === "tool_result") {
      const ini = chamadas.get(chave);
      if (ini !== undefined && t >= ini.t) {
        const esperou = t - ini.t > PAR_LONGO_MS && SHELLS.has(ini.name ?? "") && chamadaSoEspera((corpo.get(ini.id) as { body: unknown }).body);
        if (!esperou) pares.push([ini.t, t]);
        chamadas.delete(chave);
      }
    }
  }
  return [...[...porRun.values()].flatMap((instantes) => trechosDe(instantes)), ...pares];
}

/** Início e fim de cada execução de `ids` (ms), para o agente-horas: uma ativa, sem fim, vai até `agora`. Sem início, não entra. */
export function vidasDasExecucoes(db: Db, ids: number[], agora: number): Trecho[] {
  if (!ids.length) return [];
  return rows(db, `SELECT started_at, ended_at FROM run WHERE id IN (${marks(ids)})`, ...ids).flatMap((r): Trecho[] => {
    const [a, b] = [Date.parse(r.started_at ?? ""), r.ended_at ? Date.parse(r.ended_at) : agora];
    return Number.isFinite(a) && Number.isFinite(b) && b >= a ? [[a, b]] : [];
  });
}

/** Janelas em que o dono foi perguntado (`AskUserQuestion`, do tool_call ao tool_result do mesmo ref) nas execuções `ids`. */
export function perguntasDasExecucoes(db: Db, ids: number[]): Trecho[] {
  if (!ids.length) return [];
  return rows(db, `SELECT tc.ts AS de, tr.ts AS ate FROM event tc JOIN event tr ON tr.run_id = tc.run_id AND tr.ref = tc.ref AND tr.type = 'tool_result' WHERE tc.type = 'tool_call' AND tc.name = 'AskUserQuestion' AND tc.ref IS NOT NULL AND tc.run_id IN (${marks(ids)})`, ...ids).flatMap((l): Trecho[] => {
    const [a, b] = [Date.parse(l.de ?? ""), Date.parse(l.ate ?? "")];
    return Number.isFinite(a) && Number.isFinite(b) && b >= a ? [[a, b]] : [];
  });
}

/** A árvore de uma execução: nós com métricas e estado, arestas e grupos; quem sairia "idle" diz o mesmo estado que a lista. */
export function runTree(db: Db, rootRunId: number, filtroTempo?: FiltroComparacaoTempo): { root: number; nodes: Node[]; edges: Edge[]; groups: Group[]; total: Metric; totalRuns: number[]; judges: Metric; agora: Agora[] | null; tempo: TempoDoGrupo; tarefaComparacao: number | null } {
  const outgoing = db.raw.prepare("SELECT from_id, to_id, kind, evidence, inferred, origin_removed FROM edge WHERE from_id = ? ORDER BY to_id, kind");
  const edges: Edge[] = [];
  const ids = new Set([rootRunId]);
  // um Set é percorrido enquanto cresce e não repete: ciclo não trava
  for (const id of ids)
    for (const e of outgoing.all(id) as any[]) {
      edges.push({ from: e.from_id, to: e.to_id, kind: e.kind, evidence: redact(e.evidence), inferred: !!e.inferred, originRemoved: !!e.origin_removed });
      ids.add(e.to_id);
    }
  const all = [...ids];
  const runs = rows(db, `SELECT * FROM run WHERE id IN (${marks(all)})`, ...all);
  const byRun = group(calls(db, `run_id IN (${marks(all)})`, ...all), (c) => c.runId);
  const spans = spansOf(runs);
  // juiz avalia, não é filho: fica fora de filhos, subtree e grupos, mas continua no total
  const judges = new Set<number>(runs.filter((r) => r.role === "judge").map((r) => r.id));
  const children = group(edges.filter((e) => e.kind === "spawn" && !judges.has(e.to)) as any[], (e: any) => e.from as number) as unknown as Map<number, Edge[]>;
  const reach = (id: number, extra: Iterable<number> = []) => {
    const set = new Set([id, ...extra]);
    for (const from of set) for (const e of children.get(from) ?? []) set.add(e.to);
    return [...set];
  };
  const sum = (list: number[]) => metric(list.flatMap((x) => byRun.get(x) ?? []), spans);
  const judged = judgments(db);
  const spawned = spawnedIds(db);
  // papel pela posição: quem delegou a cada um, e quem avalia
  const parents = group(edges.filter((e) => e.kind === "spawn" && !judges.has(e.to)), (e) => e.to);
  const evaluators = new Set(edges.filter((e) => (e.kind as string) === "evaluation").map((e) => e.to));
  const papelOf = (r: any) => {
    const from = parents.get(r.id);
    return papelDaPosicao({
      juiz: judges.has(r.id) || r.role === "juiz" || evaluators.has(r.id),
      executor: r.kind === "fabrica_role" && r.role === "executor",
      raiz: r.id === rootRunId,
      // supervisor também sem workers: a ingestão grava `run.papel`
      comFilhos: children.has(r.id) || r.papel === "supervisor",
      pai: from ? (from.some((e) => e.from === rootRunId) ? "raiz" : "outro") : null,
      // a Orca entregou o pedido: a raiz sem filhos é worker, não agente
      entregue: r.papel === "worker",
    });
  };
  // o título do despacho sai do 1º pedido de cada execução (uma consulta para a árvore); nome e especialidade seguem como vieram
  const pedidos = primeirosPedidos(db, all);
  const fabrica = dadosDaFabrica(db);
  const provas = provasDasSessoes(db);
  const papeisGlobais = papeisDaArvore(db, all, runs as RunDoGrafo[], edges);
  const janelaAgentes = filtroTempo && periodRange(filtroTempo.periodo, new Date(clock()), filtroTempo.intervalo);
  const inicioAgentes = janelaAgentes && janelaAgentes.from.toISOString();
  const fimAgentes = janelaAgentes && janelaAgentes.to.toISOString();
  const factoryAgentes = filtroTempo?.factory;
  const donasAgentes = factoryAgentes ? donasDe(db).dona : null;
  const base = runs.map((r) => {
    const own = byRun.get(r.id) ?? [];
    const subtreeRuns = reach(r.id);
    const papel = papelOf(r);
    const resumo = summary(r, group(own, (c) => c.model), judged, spawned);
    // a sessão que ainda não disse a especialidade diz o que está fazendo (B-3 e B-4); sem isso, o que ela é
    const semEspecialista = resumo.abertura ? TEXTO_ABERTURA[resumo.abertura] : semEspecialistaTexto({
      supervisor: papel === "supervisor",
      executor: /cvg-wt-/.test(r.cwd ?? ""),
      temPai: parents.has(r.id) || !!r.aberto_por,
      entregue: r.papel === "worker",
    });
    const chamadasAgente = inicioAgentes && fimAgentes
      ? own.filter((c) => c.ts !== null && c.ts >= inicioAgentes && c.ts < fimAgentes)
      : own;
    const fatosAgente = !factoryAgentes || (donasAgentes?.get(r.id) ?? SEM_FACTORY) === factoryAgentes
      ? fatosDaSessao(r, pedidos.get(r.id) ?? null, provas, papeisGlobais.get(r.id) ?? null, chamadasAgente)
      : undefined;
    return { ...resumo, fatosAgente, papel, semEspecialista, titulo: tituloDoDespachado(pedidos.get(r.id) ?? null, fabrica), own: metric(own, spans), subtree: sum(subtreeRuns), subtreeRuns, hasChildren: children.has(r.id), maxContext: maxContext(own), effort: lastEffort(own) };
  });
  // a pasta do registro é lida uma vez: os passos vivos dão o "Em teste" do executor e o passo da raiz (F62 B-10 e B-11)
  const { passos } = lerPassos();
  const raiz = runs.find((r) => r.id === rootRunId);
  const agora = raiz && passos.length > 0 ? agoraDaSessao(db, passos, raiz.external_id) : null;
  // estado verdadeiro de cada execução numa passada: o papel e os descendentes já estão calculados acima
  const estados = estadosDe(db, base.map((n) => n.id), {
    agora: clock(),
    papel: new Map(base.map((n): [number, Papel] => [n.id, n.papel])),
    descendentes: new Map(base.map((n): [number, number[]] => [n.id, n.subtreeRuns])),
    folhasEmTeste: folhasEmTeste(passos),
  });
  // o nó diz o mesmo estado que a lista: quem sairia "idle" segue o `estado` do detalhe
  const nodes: Node[] = base.map((n) => {
    const estado = estados.get(n.id)!;
    return { ...n, status: n.status === "idle" ? (STATUS_DO_ESTADO[estado.codigo] ?? n.status) : n.status, estado };
  });
  // membro sem chamada e sem linha nenhuma não teria fonte: fica fora do grupo, como nó próprio
  const provable = (id: number) => byRun.has(id) || runs.some((r) => r.id === id && (r.start_path ?? r.src_path) != null);
  const groups: Group[] = [...children].flatMap(([parent, list]) => {
    const members = list.map((e) => e.to).filter((id) => provable(id) && !edges.some((x) => x.from === id) && edges.filter((x) => x.to === id).length === 1);
    // só workers do mesmo papel se juntam (Decision 8)
    const roles = group(members.map((id) => nodes.find((n) => n.id === id)!).filter((n) => n.role !== null), (n) => n.role!);
    return [...roles].flatMap(([role, same]) => {
      const ids = same.map((n) => n.id);
      return ids.length >= GROUP_AT ? [{ id: `g${parent}:${role}`, parent, role, members: ids, metric: metric(ids.flatMap((id) => byRun.get(id) ?? []), spans) }] : [];
    });
  });
  // o total e a fonte dele usam as mesmas execuções: handoff fica de fora dos dois
  const totalRuns = reach(rootRunId, judges);
  // o tempo da árvore: do 1º trabalho das execuções do total até o fim delas (uma ativa vai até agora); sem trabalho, nulo
  const doTotal = new Set(totalRuns);
  const noTotal = base.filter((n) => doTotal.has(n.id));
  const finais = noTotal.flatMap((n) => (n.endedAt ? [Date.parse(n.endedAt)] : [])).filter(Number.isFinite);
  const fim = noTotal.some((n) => n.status === "running") ? clock() : finais.length ? Math.max(...finais) : null;
  const tempo = tempoDoGrupo(trechosDasExecucoes(db, totalRuns), { inicio: null, fim }, vidasDasExecucoes(db, totalRuns, clock()), perguntasDasExecucoes(db, totalRuns));
  const tarefas = tarefasDoOrca(db);
  const referencia = tarefas.find((t) => t.execucoes.some((id) => totalRuns.includes(id)));
  return { root: rootRunId, nodes, edges, groups, total: sum(totalRuns), totalRuns, judges: metric([...judges].flatMap((x) => byRun.get(x) ?? []), spans), agora, tempo, tarefaComparacao: referencia?.numero ?? null };
}

export type FiltroComparacaoTempo = { periodo: Periodo | "intervalo"; factory: string | null; intervalo?: { from: string; to: string } };

type CoorteEmCache = { expira: number; membros: Set<number>; comparacao: Comparacao | null };
const cacheComparacao = new WeakMap<Db, { versao: string; coortes: Map<string, CoorteEmCache> }>();

/** Mesma seleção e medidas do Desempenho, compartilhadas pelas tarefas do mesmo recorte. */
export function comparacaoTempo(db: Db, numero: number, filtro: FiltroComparacaoTempo = { periodo: "6meses", factory: null }): Comparacao | null {
  // data_version vê commits de outras conexões. total_changes cobre escritas nesta conexão.
  const versao = JSON.stringify([
    db.raw.prepare("PRAGMA data_version").get(),
    db.raw.prepare("SELECT total_changes()").get(),
  ]);
  let cache = cacheComparacao.get(db);
  if (cache?.versao !== versao) {
    cache = { versao, coortes: new Map() };
    cacheComparacao.set(db, cache);
  }
  const { peloProjeto: dona, tarefas: todas } = donasDe(db);
  const referencia = todas.find((t) => t.numero === numero);
  if (!referencia) return null;
  const factory = factoryDaTarefa(referencia, dona);
  const factoryFiltro = filtro.factory ?? (factory === SEM_FACTORY ? null : factory);
  const agora = new Date(clock());
  const janela = periodRange(filtro.periodo, agora, filtro.intervalo);
  const janelaVisivel = periodRange("6meses", agora);
  const chave = JSON.stringify([filtro.periodo, filtro.intervalo?.from, filtro.intervalo?.to, factoryFiltro, janela.from, janela.to, janelaVisivel.from]);
  const anterior = cache.coortes.get(chave);
  if (anterior && anterior.expira > Date.now()) {
    return anterior.membros.has(numero) ? anterior.comparacao : null;
  }

  const relogios = relogioPorTarefa(db, agora.getTime(), comecosDe(lerFatos().fatos));
  const linhas = linhasDaCoorte(recorteDaCoorte(todas, factoryFiltro, (t) => factoryDaTarefa(t, dona)), relogios, janela, agora);
  const membros = new Set(linhas.map((l) => l.numero));
  const comparacao = medeComparacao(db, linhas, filtro, factoryFiltro, marcasDasExecucoes(db));
  cache.coortes.delete(chave);
  cache.coortes.set(chave, { membros, comparacao, expira: Date.now() + 60_000 });
  if (cache.coortes.size > 64) cache.coortes.delete(cache.coortes.keys().next().value!);
  return membros.has(numero) ? comparacao : null;
}

export interface ComparacoesDeTempo {
  /** a comparação de cada grupo do recorte padrão: o id da factory, ou `""` para todas (tarefa sem factory) */
  grupos: Record<string, Comparacao | null>;
  /** o grupo de cada tarefa que está na coorte dele; fora daqui, a tarefa não tem comparação */
  tarefas: Record<string, string>;
}

/** A comparação do recorte padrão (6 meses, factory da tarefa) de todas as tarefas numa conta só; o número de cada uma é o de `comparacaoTempo`. */
export function comparacoesDeTempo(db: Db): ComparacoesDeTempo {
  const filtro: FiltroComparacaoTempo = { periodo: "6meses", factory: null };
  const { peloProjeto: dona, tarefas: todas } = donasDe(db);
  const agora = new Date(clock());
  const janela = periodRange("6meses", agora);
  const relogios = relogioPorTarefa(db, agora.getTime(), comecosDe(lerFatos().fatos));
  const marcas = marcasDasExecucoes(db);
  const membros = new Map<string, Set<number>>();
  const saida: ComparacoesDeTempo = { grupos: {}, tarefas: {} };
  for (const tarefa of todas) {
    const factory = factoryDaTarefa(tarefa, dona);
    const grupo = factory === SEM_FACTORY ? "" : factory;
    let dele = membros.get(grupo);
    if (!dele) {
      const linhas = linhasDaCoorte(recorteDaCoorte(todas, grupo || null, (t) => factoryDaTarefa(t, dona)), relogios, janela, agora);
      membros.set(grupo, (dele = new Set(linhas.map((l) => l.numero))));
      saida.grupos[grupo] = medeComparacao(db, linhas, filtro, grupo || null, marcas);
    }
    if (dele.has(tarefa.numero)) saida.tarefas[tarefa.numero] = grupo;
  }
  return saida;
}

/** A comparação de uma tarefa dentro da conta geral; `null` se ela não está na coorte do grupo. */
export function comparacaoDaTarefa(geral: ComparacoesDeTempo, numero: number): Comparacao | null {
  const grupo = geral.tarefas[numero];
  return grupo === undefined ? null : (geral.grupos[grupo] ?? null);
}

type Par = { trabalhoMs: number; esperaMs: number };
/** Tarefa encerrada já medida: a marca dos registros dela e o par; na memória de quem conta, por banco. */
const paresGuardados = new WeakMap<Db, Map<number, { marca: string; par: Par | null }>>();

/** Por execução: se já acabou e a marca dela (começo, fim, último registro e quantos são), que muda quando um registro entra ou sai. */
function marcasDasExecucoes(db: Db): Map<number, { acabou: boolean; marca: string }> {
  const registros = new Map<number, string>();
  for (const tabela of ["event", "usage"])
    for (const r of rows(db, `SELECT run_id, max(id) AS ultimo, count(*) AS n FROM ${tabela} GROUP BY run_id`))
      registros.set(r.run_id, `${registros.get(r.run_id) ?? ""}|${tabela}:${r.ultimo}:${r.n}`);
  return new Map(rows(db, "SELECT id, started_at, ended_at FROM run").map((r) => [r.id, { acabou: r.ended_at !== null, marca: `${r.id}|${r.started_at}|${r.ended_at}${registros.get(r.id) ?? ""}` }]));
}

/** Trabalho e espera de uma tarefa. Com todas as execuções acabadas o par fica guardado, e só é refeito se a marca mudar. */
function parDaTarefa(db: Db, tarefa: Tarefa, marcas: Map<number, { acabou: boolean; marca: string }>): Par | null {
  const ids = tarefa.execucoes;
  if (!ids.length) return null;
  const encerrada = ids.every((id) => marcas.get(id)?.acabou);
  const marca = ids.map((id) => marcas.get(id)?.marca).join(";");
  let guardados = paresGuardados.get(db);
  if (!guardados) paresGuardados.set(db, (guardados = new Map()));
  const guardado = guardados.get(tarefa.numero);
  if (encerrada && guardado?.marca === marca) return guardado.par;
  const par = medePar(db, ids);
  if (encerrada) guardados.set(tarefa.numero, { marca, par });
  return par;
}

/** Lê os registros das execuções e mede o trabalho e a espera; sem um dos dois, `null`. */
function medePar(db: Db, runsDaTarefa: number[]): Par | null {
  const fins = rows(db, `SELECT ended_at FROM run WHERE id IN (${marks(runsDaTarefa)})`, ...runsDaTarefa);
  const fim = fins.some((r) => r.ended_at === null) ? clock() : Math.max(...fins.map((r) => Date.parse(r.ended_at ?? "")).filter(Number.isFinite));
  if (!Number.isFinite(fim)) return null;
  const tempo = tempoDoGrupo(trechosDasExecucoes(db, runsDaTarefa), { inicio: null, fim }, vidasDasExecucoes(db, runsDaTarefa, clock()), perguntasDasExecucoes(db, runsDaTarefa));
  return tempo.trabalhoMs !== null && tempo.trabalhoMs > 0 && tempo.esperaMs !== null ? { trabalhoMs: tempo.trabalhoMs, esperaMs: tempo.esperaMs } : null;
}

/** Trabalho e espera das tarefas do grupo, com mediana, maior, p90 e p99; `null` com menos de 8 casos. */
function medeComparacao(db: Db, linhas: Tarefa[], filtro: FiltroComparacaoTempo, factoryFiltro: string | null, marcas: Map<number, { acabou: boolean; marca: string }>): Comparacao | null {
  const pares = linhas.flatMap((tarefa) => parDaTarefa(db, tarefa, marcas) ?? []);
  if (pares.length < 8) return null;
  const trabalho = medidas(pares.map((p) => p.trabalhoMs));
  const espera = medidas(pares.map((p) => p.esperaMs));
  if (!trabalho || !espera) return null;
  const url = new URLSearchParams({ periodo: filtro.periodo });
  if (filtro.periodo === "intervalo" && filtro.intervalo) { url.set("from", filtro.intervalo.from); url.set("to", filtro.intervalo.to); }
  if (factoryFiltro) url.set("factory", factoryFiltro);
  return { casos: pares.length, mediana: { trabalhoMs: trabalho.mediana, esperaMs: espera.mediana }, maior: { trabalhoMs: trabalho.maior, esperaMs: espera.maior }, p90: trabalho.p90 === null || espera.p90 === null ? null : { trabalhoMs: trabalho.p90, esperaMs: espera.p90 }, p99: trabalho.p99 === null || espera.p99 === null ? null : { trabalhoMs: trabalho.p99, esperaMs: espera.p99 }, href: `/desempenho?${url.toString()}` };
}

/**
 * Resumo de todas as execuções numa passada: modelos (na ordem da tabela, como runTree), julgamentos e arestas
 * lidos uma vez cada. Mesmos campos de runTree().nodes, sem montar a árvore de cada uma.
 */
export function runSummaries(db: Db): Map<number, RunSummary> {
  const models = new Map<number, Map<string | null, { length: number }>>();
  for (const u of rows(db, "SELECT run_id, model FROM usage ORDER BY id")) {
    const m = models.get(u.run_id) ?? new Map<string | null, { length: number }>();
    m.set(u.model, { length: (m.get(u.model)?.length ?? 0) + 1 });
    models.set(u.run_id, m);
  }
  const judged = judgments(db);
  const spawned = spawnedIds(db);
  const resumos = new Map(rows(db, "SELECT * FROM run ORDER BY id").map((r): [number, RunSummary] => [r.id, summary(r, models.get(r.id) ?? new Map(), judged, spawned)]));
  comEstado(db, [...resumos.values()]);
  return resumos;
}

/**
 * `runSummaries` só para as execuções pedidas: as linhas delas, os modelos que as usam (uma consulta só nas linhas de uso delas),
 * e julgamentos e arestas lidos uma vez cada. Mesmos campos do resumo.
 */
export function resumoDasExecucoes(db: Db, ids: number[]): Map<number, RunSummary> {
  if (!ids.length) return new Map();
  const models = new Map<number, Map<string | null, { length: number }>>();
  for (const u of rows(db, `SELECT run_id, model FROM usage WHERE run_id IN (${marks(ids)}) ORDER BY id`, ...ids)) {
    const m = models.get(u.run_id) ?? new Map<string | null, { length: number }>();
    m.set(u.model, { length: (m.get(u.model)?.length ?? 0) + 1 });
    models.set(u.run_id, m);
  }
  const judged = judgments(db);
  const spawned = spawnedIds(db);
  const resumos = new Map(rows(db, `SELECT * FROM run WHERE id IN (${marks(ids)}) ORDER BY id`, ...ids).map((r): [number, RunSummary] => [r.id, summary(r, models.get(r.id) ?? new Map(), judged, spawned)]));
  comEstado(db, [...resumos.values()]);
  return resumos;
}

/** Métrica da soma das chamadas destas execuções (mesma regra de null: sem dado é null, nunca zero). */
export function metricOfRuns(db: Db, ids: number[]): Metric {
  if (!ids.length) return metric([]);
  return metric(calls(db, `run_id IN (${marks(ids)})`, ...ids), spansOf(rows(db, `SELECT id, started_at, ended_at FROM run WHERE id IN (${marks(ids)})`, ...ids)));
}

export function runDetail(db: Db, runId: number): { run: RunSummary; events: EventRow[]; decisions: Decision[]; byModel: { model: string; metric: Metric }[] } {
  const [r] = rows(db, "SELECT * FROM run WHERE id = ?", runId);
  if (!r) throw new RangeError("execução inexistente");
  const own = calls(db, "run_id = ?", runId);
  const models = group(own, (c) => c.model);
  // redige de novo na saída: regra nova vale para o que já está no banco
  const events = rows(db, "SELECT * FROM event WHERE run_id = ? ORDER BY ts, id", runId).map((e) => ({
    id: e.id,
    ts: e.ts,
    type: e.type,
    name: e.name && redact(e.name),
    body: redact(e.body),
    truncated: !!e.truncated,
    sourcePath: redact(e.src_path),
    line: Math.abs(e.src_line),
  }));
  const decisions = rows(db, "SELECT * FROM decision WHERE run_id = ? ORDER BY ts, id", runId).map((d) => ({
    id: d.id,
    who: redact(d.who),
    what: d.what,
    why: d.why && redact(d.why),
    evidenceRef: redact(d.evidence_ref),
    at: d.ts,
    taskId: d.task_id,
  }));
  const byModel = [...models].map(([model, list]) => ({ model: model ?? "sem modelo", metric: metric(list) }));
  return { run: summary(r, models, judgments(db), spawnedIds(db)), events, decisions, byModel };
}

/** Chamadas de cada execução de `ids`, numa consulta só: os ids vão num parâmetro só (`json_each`). Sem id, vazio. */
export function callsByRun(db: Db, ids: number[]): Map<number, Call[]> {
  if (!ids.length) return new Map<number, Call[]>();
  return group(calls(db, "run_id IN (SELECT value FROM json_each(?))", JSON.stringify(ids)), (c) => c.runId);
}

/** Chamadas por execução com cost-state (dona): as dela e as dos filhos (`claude-code`, `parent_ext` = o external_id dela), por id. Uma consulta de `usage`. */
function chamadasPorDono(db: Db): Map<number, Call[]> {
  const donos = rows(db, "SELECT DISTINCT r.id, r.external_id FROM cost_state c JOIN run r ON r.id = c.run_id WHERE c.cost_usd IS NOT NULL");
  const ownIds = new Set<number>(donos.map((d) => d.id));
  const porExt = group(donos, (d) => d.external_id as string);
  const paiDo = new Map<number, string>(rows(db, "SELECT id, parent_ext FROM run WHERE source = 'claude-code' AND parent_ext IN (SELECT r.external_id FROM cost_state c JOIN run r ON r.id = c.run_id WHERE c.cost_usd IS NOT NULL)").map((f) => [f.id, f.parent_ext]));
  const where = "run_id IN (SELECT run_id FROM cost_state WHERE cost_usd IS NOT NULL) OR run_id IN (SELECT id FROM run WHERE source = 'claude-code' AND parent_ext IN (SELECT r.external_id FROM cost_state c JOIN run r ON r.id = c.run_id WHERE c.cost_usd IS NOT NULL))";
  const porDono = new Map<number, Call[]>();
  // por id: a lista de cada dona sai na ordem do id; uma chamada entra uma vez em cada dona (a própria e a do pai)
  for (const c of calls(db, where).sort((a, b) => a.id - b.id)) {
    const donas = new Set<number>(ownIds.has(c.runId) ? [c.runId] : []);
    const pai = paiDo.get(c.runId);
    if (pai !== undefined) for (const d of porExt.get(pai) ?? []) donas.add(d.id);
    for (const d of donas) {
      const list = porDono.get(d);
      if (list) list.push(c);
      else porDono.set(d, [c]);
    }
  }
  return porDono;
}

/**
 * cost-state (gravado pelo Claude Code) contra a soma da sessão com os subagentes. US$.
 * `missing` > 0: a soma do app é parcial. Nenhuma chamada com preço: app e diff null, nunca 0.
 */
export function costStateChecks(db: Db, porDono: Map<number, Call[]> = chamadasPorDono(db)): { runId: number; externalId: string; app: number | null; reference: number; diff: number | null; missing: number }[] {
  const nano = (usd: number) => Math.round(usd * 1e9);
  return rows(db, "SELECT r.id, r.external_id, sum(c.cost_usd) AS usd FROM cost_state c JOIN run r ON r.id = c.run_id WHERE c.cost_usd IS NOT NULL GROUP BY r.id ORDER BY r.external_id").map((r) => {
    const { nanoUsd: app, missing } = metric(porDono.get(r.id) ?? []);
    const reference = nano(r.usd);
    return { runId: r.id, externalId: r.external_id, app: app === null ? null : app / 1e9, reference: reference / 1e9, diff: app === null ? null : Math.abs(app - reference) / 1e9, missing };
  });
}

export interface CostStateDiff {
  id: string;
  project: string;
  models: string[];
  usd: number;
  tokens: number;
  live: boolean;
  costState: string;
  /** `null`: execução só no cost-state, sem chamada local */
  transcript: string | null;
}

/**
 * Diferença por execução, sinal cost-state menos painel. Execuções do recorte com painel não-nulo,
 * mais as sem NENHUMA chamada (painel 0), datadas por fim, início ou mtime do arquivo.
 * Cada consulta de cost-state é uma só para todas as execuções (não uma por execução).
 */
function costStateDiff(db: Db, inRange: Set<number>, range: { from: Date; to: Date }, porDono: Map<number, Call[]>, project: string | undefined, daFactory: (id: number) => boolean) {
  const found: (CostStateDiff & { nano: number })[] = [];
  const doProjeto = project ? new Set(runsOfProject(db, project)) : null;
  const runs = new Map<number, any>(rows(db, "SELECT * FROM run WHERE id IN (SELECT run_id FROM cost_state WHERE cost_usd IS NOT NULL)").map((r) => [r.id as number, r]));
  const tokens = new Map<number, number>(rows(db, "SELECT run_id, sum(coalesce(input, 0) + coalesce(output, 0) + coalesce(cache_write, 0) + coalesce(cache_read, 0)) AS tokens FROM cost_state WHERE cost_usd IS NOT NULL GROUP BY run_id").map((r) => [r.run_id as number, r.tokens as number]));
  // a menor linha de cada execução: a primeira da ordem, como `LIMIT 1` daria
  const menor = new Map<number, any>();
  for (const r of rows(db, "SELECT run_id, src_path, src_line FROM cost_state WHERE cost_usd IS NOT NULL ORDER BY src_path, abs(src_line)")) if (!menor.has(r.run_id)) menor.set(r.run_id, r);
  const modelos = group(rows(db, "SELECT DISTINCT run_id, model FROM cost_state WHERE cost_usd IS NOT NULL ORDER BY model"), (m) => m.run_id as number);
  // a primeira chamada da execução: sem instante antes, menor instante, empate pelo id (a ordem de `ORDER BY ts, id`)
  const antes = (a: Call, b: Call) => (a.ts === b.ts ? a.id < b.id : a.ts === null || (b.ts !== null && a.ts < b.ts));
  const origemDe = db.raw.prepare("SELECT origins FROM usage WHERE id = ?");
  for (const c of costStateChecks(db, porDono)) {
    const list = porDono.get(c.runId) ?? [];
    const row = runs.get(c.runId);
    if (list.length) {
      if (c.app === null || !inRange.has(c.runId)) continue;
    } else {
      const at = Date.parse(row.ended_at ?? row.started_at ?? "") || Number(row.mtime ?? NaN);
      if (!(at >= range.from.getTime() && at < range.to.getTime()) || (doProjeto && !doProjeto.has(c.runId)) || !daFactory(c.runId)) continue;
    }
    const nano = Math.round(c.reference * 1e9) - Math.round((c.app ?? 0) * 1e9);
    if (!nano) continue;
    const run = summary(row, group(list, (x) => x.model), new Map(), new Set());
    const cost = menor.get(c.runId);
    let first: Call | undefined;
    for (const x of list) if (!first || antes(x, first)) first = x;
    const origin = first && (Object.values(JSON.parse((origemDe.get(first.id) as any).origins)) as [string, number][])[0]!;
    found.push({
      id: redact(c.externalId),
      project: run.project,
      models: list.length ? run.models : (modelos.get(c.runId) ?? []).map((m) => redact(m.model)),
      nano,
      usd: nano / 1e9,
      tokens: Number(tokens.get(c.runId)) - (metric(list).tokens.total ?? 0),
      live: run.status === "running",
      costState: `${redact(cost.src_path)}:${Math.abs(cost.src_line)}`,
      transcript: origin ? `${redact(origin[0])}:${Math.abs(origin[1])}` : null,
    });
  }
  // os dois sentidos nunca se somam: cada total é de um lado só
  const over = found.filter((r) => r.nano > 0);
  const behind = found.filter((r) => r.nano < 0 && r.live);
  const above = found.filter((r) => r.nano < 0 && !r.live);
  const usd = (list: typeof found) => list.reduce((s, r) => s + r.nano, 0) / 1e9;
  return {
    over: { runs: over.length, usd: usd(over), tokens: over.reduce((s, r) => s + r.tokens, 0) },
    behind: { runs: behind.length, usd: usd(behind) },
    above: { runs: above.length, usd: usd(above) },
    rows: found.sort((a, b) => Math.abs(b.nano) - Math.abs(a.nano)).map(({ nano: _, ...r }): CostStateDiff => r),
  };
}

// tempo de parede (Decision 12): a execução cortada no período, e não a distância entre as chamadas dele.
// Entram as que têm alguma chamada, em qualquer data: quem atravessa a meia-noite conta dos dois lados.
function clippedRuns(db: Db, runs: Map<number, any>, range: { from: Date; to: Date }, scope: string, args: (string | number)[]) {
  const clipped = new Map<number, [number, number]>();
  for (const { run_id } of rows(db, `SELECT DISTINCT run_id FROM usage WHERE ${scope}`, ...args)) {
    const r = runs.get(run_id)!;
    if (!r.started_at || !r.ended_at) continue;
    const [a, b] = [Math.max(Date.parse(r.started_at), range.from.getTime()), Math.min(Date.parse(r.ended_at), range.to.getTime())];
    if (a < b || (a === b && a < range.to.getTime() && r.started_at === r.ended_at)) clipped.set(run_id, [a, b]);
  }
  return clipped;
}

/**
 * Uma entrada por execução com chamada em [from, to).
 * Os registros da Factory têm marcadores e duração de parede, sem intervalos de trabalho por execução.
 */
export function execucoesDoPeriodo(db: Db, range: { from: Date; to: Date }): Map<number, Call[]> {
  const noPeriodo = calls(db, `ts >= ? AND ts < ? AND run_id NOT IN (
    SELECT id FROM run WHERE source = 'fabrica' AND kind = 'fabrica_role'
  )`, range.from.toISOString(), range.to.toISOString());
  return group(noPeriodo, (c) => c.runId);
}

export interface ResumoDoPeriodo {
  metric: Metric;
  modelosSemPreco: string[];
}

/** A soma de um conjunto de chamadas, com o tempo de parede dos trechos (`clippedRuns`) dele. */
function resumo(list: Call[], trechos: [number, number][]): ResumoDoPeriodo {
  let durationMs: number | null = null;
  for (const [a, b] of trechos) durationMs = (durationMs ?? 0) + b - a;
  const semPreco = new Set(list.filter((c) => c.nanoUsd === null && !c.noTokens).map((c) => c.model ?? "sem modelo"));
  return { metric: { ...metric(list), durationMs }, modelosSemPreco: [...semPreco].sort() };
}

/** Um valor para cada factory declarada e para "sem factory": quem não tem dado aparece assim mesmo. */
function porEntrada<T>(declaradas: { id: string }[], valor: (id: string) => T): Record<string, T> {
  return Object.fromEntries([...declaradas.map((d) => d.id), SEM_FABRICA].map((id): [string, T] => [id, valor(id)]));
}

/** As entradas de "por factory", todas sem dado: contagens em zero; custo e tempo `null`. */
export function entradasDasFactories(declaradas: { id: string }[]): Record<string, ResumoDoPeriodo> {
  return porEntrada(declaradas, () => resumo([], []));
}

/** Quantos itens há em cada factory; `donas` traz a factory de cada item (sem ela, "sem factory"). */
export function contaPorFactory(declaradas: { id: string }[], donas: (string | null | undefined)[]): Record<string, number> {
  const conta = porEntrada(declaradas, () => 0);
  for (const dona of donas) {
    const chave = dona ?? SEM_FABRICA;
    conta[chave] = (conta[chave] ?? 0) + 1;
  }
  return conta;
}

/**
 * As somas de um trecho com as contas do FinOps (calls, metric e clippedRuns), sem as quebras: o total e cada factory, da
 * mesma leitura. `dona` diz a factory de cada execução. `to` é exclusivo.
 */
export function resumoPorFactory(db: Db, range: { from: Date; to: Date }, dona: Map<number, string>, declaradas: { id: string }[]): { total: ResumoDoPeriodo; porFactory: Record<string, ResumoDoPeriodo> } {
  const list = [...execucoesDoPeriodo(db, range).values()].flat();
  const runs = new Map(rows(db, "SELECT * FROM run").map((r) => [r.id as number, r]));
  const clipped = [...clippedRuns(db, runs, range, "1", [])];
  const factoryDe = (id: number) => dona.get(id) ?? SEM_FACTORY;
  const chamadas = group(list, (c) => factoryDe(c.runId));
  const trechos = group(clipped, ([id]) => factoryDe(id));
  const porFactory = entradasDasFactories(declaradas);
  for (const id of new Set([...chamadas.keys(), ...trechos.keys()]))
    porFactory[id] = resumo(chamadas.get(id) ?? [], (trechos.get(id) ?? []).map(([, trecho]) => trecho));
  return { total: resumo(list, clipped.map(([, trecho]) => trecho)), porFactory };
}

/**
 * Uma linha por execução com chamada no período (`list` já é só o período e o projeto): o gasto dela dentro dele, da mais
 * recente para a mais antiga. A soma das linhas é o total, porque cada chamada entra numa só. Por modelo só com dois ou mais.
 */
function operacoesDoPeriodo(
  list: Call[],
  runs: Map<number, any>,
  repos: Map<number, string>,
  pedidos: Map<number, string>,
  fabrica: Fabrica,
  papeis: Map<number, Papel>,
  fabricaDaExecucao: (id: number) => string,
): Operacao[] {
  const gasto = (chamadas: Call[]): Gasto => {
    const m = metric(chamadas);
    return { tokens: m.tokens.total, nanoUsd: m.nanoUsd, missing: m.missing, calls: m.calls };
  };
  const lista = [...group(list, (c) => c.runId)].map(([id, chamadas]): Operacao => {
    const r = runs.get(id)!;
    const modelos = group(chamadas, (c) => c.model ?? "sem modelo");
    return {
      ...gasto(chamadas),
      id,
      agente: r.external_id,
      titulo: nomeDaExecucao(r, pedidos.get(id) ?? null, fabrica).label,
      quando: chamadas.reduce((a, c) => (c.ts! < a ? c.ts! : a), chamadas[0]!.ts!),
      projeto: repos.get(id)!,
      papel: papeis.get(id)!,
      factory: fabricaDaExecucao(id),
      modelos: [...modelos.keys()].sort(),
      cobranca: r.billing,
      ...(modelos.size > 1 && { porModelo: Object.fromEntries([...modelos].map(([m, g]) => [m, gasto(g)])) }),
    };
  });
  return ordena(lista, "recentes");
}

/**
 * As fontes dos preços: uma por empresa da tabela, com o endereço da linha mais nova e a menor e a maior data conferida
 * (AAAA-MM-DD). Tudo sai da tabela, nada fica no código; empresa sem linha não aparece.
 */
export function fontesDePreco(tabela: PriceTable): { empresa: string; url: string; de: string; ate: string }[] {
  return [...group(tabela.rows, (r) => r.provider)]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([empresa, linhas]) => {
      const datas = linhas.map((r) => r.checked_at).sort();
      const maisNova = linhas.reduce((a, b) => (b.checked_at > a.checked_at ? b : a));
      return { empresa, url: maisNova.source_url, de: datas[0]!, ate: datas.at(-1)! };
    });
}

/**
 * `factoriaDe` diz a factory de cada execução (o `factoryDasExecucoes` da rota, com os repositórios já lidos); sem ele, tudo
 * é "sem factory". `nomesDasFactories` (id → nome do `factories.yaml`, sem "Factory ") é o que a tela mostra; sem ele, o nome é nulo.
 */
export function finops(
  db: Db,
  q: { period: PeriodKey; from?: string; to?: string; project?: string; /** corta tudo, menos `byFactory` e a lista do seletor de projeto */ factory?: string; now: Date },
  factoriaDe?: (repos: Map<number, string>) => Map<number, string>,
  nomesDasFactories?: Map<string, string>,
) {
  const custom = q.from && q.to ? { from: q.from, to: q.to } : undefined;
  const range = periodRange(q.period, q.now, custom);
  const [scope, args]: [string, number[]] = q.project ? inRuns(runsOfProject(db, q.project)) : ["1", []];
  const runs = new Map(rows(db, "SELECT * FROM run").map((r) => [r.id as number, r]));
  const pedidos = primeiroPedido(db);
  const fabrica = dadosDaFabrica(db);
  // o repositório resolvido de cada execução: o grupo "Por projeto" e o filtro dizem o mesmo que a lista
  const repos = new Map([...runs].map(([id, r]): [number, string] => [id, repoDaExecucao(r, pedidos.get(id) ?? null, fabrica)]));
  // a factory de cada execução, lida uma vez com os repositórios acima: a soma de "Por factory" é o total
  const fabricaDe = factoriaDe?.(repos) ?? new Map<number, string>();
  const fabricaDaExecucao = (id: number): string => fabricaDe.get(id) ?? SEM_FABRICA;
  const daFactory = (id: number) => q.factory === undefined || fabricaDaExecucao(id) === q.factory;
  // as chamadas do período e do projeto, de todas as factories: "Por factory" sai delas; o resto, só das da escolhida
  const todas = calls(db, `ts >= ? AND ts < ? AND ${scope}`, range.from.toISOString(), range.to.toISOString(), ...args);
  const list = todas.filter((c) => daFactory(c.runId));
  const clipped = new Map([...clippedRuns(db, runs, range, scope, args)].filter(([id]) => daFactory(id)));
  const wall = (ids: Iterable<number>) => {
    let total: number | null = null;
    for (const id of ids) {
      const span = clipped.get(id);
      if (span) total = (total ?? 0) + span[1] - span[0];
    }
    return total;
  };
  const bucket: Bucket = range.bucket;
  /** Uma linha por chave. `spent`: tempo por chave, que também cria linha sem chamada no período. */
  const breakdown = (key: (c: Call) => string, spent: Map<string, number | null>, chamadas: Call[] = list) => {
    const groups = group(chamadas, key);
    for (const [k, ms] of spent) if (ms !== null && !groups.has(k)) groups.set(k, []);
    return [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([k, g]) => ({ key: k, metric: { ...metric(g), durationMs: spent.get(k) ?? null } }));
  };
  const byRun = (key: (r: any) => string, ids: Iterable<number>) =>
    new Map([...group([...ids], (id) => key(runs.get(id)))].map(([k, g]) => [k, wall(g)]));
  const perBucket = new Map<string, number>();
  for (const [a, b] of clipped.values())
    // o fuso tem hora cheia: cortar na hora UTC corta também nos limites de hora, dia e semana
    for (let t = a; t < b; ) {
      const next = Math.min(b, (Math.floor(t / 3_600_000) + 1) * 3_600_000);
      const k = bucketKey(new Date(t), bucket);
      perBucket.set(k, (perBucket.get(k) ?? 0) + next - t);
      t = next;
    }
  const inRange = new Set(list.map((c) => c.runId));
  const nomes = nomesDeAgente(runs, inRange, pedidos, fabrica);
  // a 1ª data e as chamadas sem data. Sem factory, as consultas de sempre; com ela, por execução e só as dela
  let since: string | null = null;
  let undated = 0;
  if (q.factory === undefined) {
    since = rows(db, `SELECT min(ts) AS since FROM usage WHERE ${scope}`, ...args)[0].since;
    undated = Number(rows(db, `SELECT count(*) AS n FROM usage WHERE ts IS NULL AND ${scope}`, ...args)[0].n);
  } else {
    for (const r of rows(db, `SELECT run_id, min(ts) AS since, count(*) - count(ts) AS semData FROM usage WHERE ${scope} GROUP BY run_id`, ...args)) {
      if (!daFactory(r.run_id)) continue;
      if (r.since !== null && (since === null || r.since < since)) since = r.since;
      undated += Number(r.semData);
    }
  }
  const [ignored] = rows(db, "SELECT count(*) AS n FROM ingest_issue WHERE ignored = 1");
  const costState = costStateDiff(db, inRange, range, chamadasPorDono(db), q.project, daFactory);
  const papeis = papeisDoGrafo(db, [...runs.values()].map((r) => ({ id: r.id, role: r.role, papel: r.papel })));
  return {
    range,
    operacoes: operacoesDoPeriodo(list, runs, repos, pedidos, fabrica, papeis, fabricaDaExecucao),
    // o filtro Projeto não encolhe a si mesmo: a lista vem de todas as execuções
    projects: [...new Set(repos.values())].filter(Boolean).sort(),
    total: { ...metric(list), durationMs: wall(clipped.keys()) },
    buckets: breakdown((c) => bucketKey(new Date(c.ts!), bucket), perBucket),
    // o tempo de uma execução não se divide entre os modelos que ela usou
    byModel: breakdown((c) => c.model ?? "sem modelo", new Map()),
    // do mais caro ao mais barato: a 1ª carga corta as 30 primeiras, e são as mais caras
    byAgent: porCusto(breakdown((c) => runs.get(c.runId)!.external_id, byRun((r) => r.external_id, inRange)).map((x) => ({ ...x, name: nomes.get(x.key)! }))),
    // uma linha por factory com gasto no período, do mais caro ao mais barato (as mesmas chamadas que o total soma)
    byFactory: porCusto(breakdown((c) => fabricaDaExecucao(c.runId), new Map(), todas).map((x) => ({ ...x, nome: nomeDaFabrica(x.key, nomesDasFactories) }))),
    fontes: fontesDePreco(prices()),
    byProject: breakdown((c) => repos.get(c.runId)!, byRun((r) => repos.get(r.id)!, clipped.keys())),
    byBilling: breakdown((c) => runs.get(c.runId)!.billing, byRun((r) => r.billing, clipped.keys())),
    quality: {
      unpricedCalls: list.filter((c) => c.nanoUsd === null && !c.noTokens).length,
      callsWithoutTokens: list.filter((c) => c.noTokens).length,
      undatedCalls: undated,
      ignoredLines: Number(ignored.n),
      costStateDiffs: costState.rows.length,
      costState,
    },
    dataSince: since,
  };
}

/**
 * Repositório de cada execução (id → nome): o mesmo `repoDaExecucao` da lista de Execuções e do FinOps. Com `ids`, só dessas
 * execuções (a lista Agentes); sem `ids`, todas. A abertura (1º pedido) só é lida para a pasta temporária, o único caso em
 * que o repositório depende dela; a mensagem sai inteira, porque o vínculo da folha pode estar no fim.
 */
export function repositorios(db: Db, ids?: number[]): Map<number, string> {
  if (ids?.length === 0) return new Map<number, string>();
  const execucoes = ids ? rows(db, `SELECT id, project, cwd, name, title FROM run WHERE id IN (${marks(ids)})`, ...ids) : rows(db, "SELECT id, project, cwd, name, title FROM run");
  const temporarias = execucoes.filter((r) => projetoCurto(r) === "cópia temporária").map((r) => r.id as number);
  const pedidos = primeirosPedidos(db, temporarias);
  const fabrica = dadosDaFabrica(db);
  return new Map(execucoes.map((r): [number, string] => [r.id as number, repoDaExecucao(r, pedidos.get(r.id) ?? null, fabrica)]));
}

/** Nome de cada execução pedida (id → nome): o mesmo `nomeDaExecucao` da lista de Execuções, numa consulta só. `pedidos` reaproveita a abertura já lida. */
export function nomesDasExecucoes(db: Db, ids: number[], pedidos: Map<number, string> = primeirosPedidos(db, ids)): Map<number, string> {
  if (ids.length === 0) return new Map<number, string>();
  const fabrica = dadosDaFabrica(db);
  return new Map(rows(db, `SELECT * FROM run WHERE id IN (${marks(ids)})`, ...ids).map((r): [number, string] => [r.id as number, nomeDaExecucao(r, pedidos.get(r.id) ?? null, fabrica).label]));
}

/** Métricas das chamadas de [from, to) por grupo; `grupoDe` diz o grupo de cada execução. As mesmas `calls` e `metric` do FinOps, lidas uma vez. */
export function metricasPorGrupo(db: Db, { from, to }: { from: Date; to: Date }, grupoDe: (runId: number) => string): Map<string, Metric> {
  const list = calls(db, "ts >= ? AND ts < ?", from.toISOString(), to.toISOString());
  return new Map([...group(list, (c) => grupoDe(c.runId))].map(([k, g]): [string, Metric] => [k, metric(g)]));
}

/** Linhas à vista na primeira carga do FinOps; o resto vem sob demanda (`more`). */
export const A_VISTA = 30;

/** Fotos da lista de operações: as últimas cargas, no globalThis (cada rota é empacotada à parte). */
const FOTOS_GUARDADAS = 8;
type Fotos = Map<string, Operacao[]>;
const fotos = (): Fotos => {
  const store = globalThis as typeof globalThis & { fotosDoFinops?: Fotos };
  return (store.fotosDoFinops ??= new Map());
};

/** A lista de operações de uma carga da primeira página, pelo identificador da foto; `undefined` se ela já saiu da memória. */
export function daFoto(id: string): Operacao[] | undefined {
  return fotos().get(id);
}

/** A primeira carga do FinOps: o cálculo inteiro, com só as 30 primeiras das duas tabelas longas e os totais de cada uma. A lista de operações sai dela e vira uma foto. */
export function paginaFinops(r: ReturnType<typeof finops>) {
  const { operacoes, ...resto } = r;
  const cs = r.quality.costState;
  const m = fotos();
  const foto = randomUUID();
  m.set(foto, operacoes);
  // Map guarda a ordem de inserção: sai a mais antiga
  for (const velha of m.keys()) {
    if (m.size <= FOTOS_GUARDADAS) break;
    m.delete(velha);
  }
  return {
    ...resto,
    foto,
    byAgent: r.byAgent.slice(0, A_VISTA),
    byAgentTotal: r.byAgent.length,
    quality: { ...r.quality, costState: { ...cs, rows: cs.rows.slice(0, A_VISTA), rowsTotal: cs.rows.length } },
  };
}
export type FinopsPagina = ReturnType<typeof paginaFinops>;

export const MEDIDAS = ["tempo", "custo", "top10", "sem-registro", "abertas", "supervisor", "worker", "sub-worker"] as const;
export type MedidaDoBloco = (typeof MEDIDAS)[number];
export interface LinhaDoBloco {
  tarefa: number | null;
  titulo: string;
  factory: string;
  minutos: number | null;
  nanoUsd: number | null;
  estado: string | null;
  idadeDias: number | null;
  execucao: number | null;
  /** alguma chamada sem preço: o custo soma só o que tem preço */
  parcial: boolean;
}
/** `project` não entra: o bloco só recorta por período e factory. */
export interface ConsultaDoBloco {
  period: PeriodKey;
  from?: string;
  to?: string;
  factory?: string;
  now: Date;
}

const ABERTAS_DO_BLOCO = new Set<string | null>(["planned", "waiting", "in_progress", "needs_you"]);
const somaOuNull = (xs: number[]): number | null => (xs.length ? xs.reduce((s, x) => s + x, 0) : null);
const semPrecoEm = (list: Call[]) => list.some((c) => c.nanoUsd === null && !c.noTokens);
const precos = (list: Call[]) => list.flatMap((c) => (c.nanoUsd === null ? [] : [c.nanoUsd]));
/** Maior primeiro; no empate, o número de tarefa (ou a execução) menor. */
const doMaior = (valor: (l: LinhaDoBloco) => number) => (a: LinhaDoBloco, b: LinhaDoBloco) =>
  valor(b) - valor(a) || (a.tarefa ?? Infinity) - (b.tarefa ?? Infinity) || (a.execucao ?? 0) - (b.execucao ?? 0);

/** Dias desde `criada` (ms) até `agora`; sem data, `null`. */
function idadeEm(criada: number, agora: Date): number | null {
  return Number.isNaN(criada) ? null : Math.floor((agora.getTime() - criada) / 86_400_000);
}

/**
 * Tarefa de cada execução: cada execução de tarefa vale uma vez, na do despacho mais novo (sem hora perde; empate, número maior).
 * É a conta que a aba Tokenomics e o bloco "O que entra e o que sai" usam.
 */
export function tarefaVencedora(tarefas: Tarefa[]): Map<number, Tarefa> {
  const vencedora = new Map<number, { ms: number; tarefa: Tarefa }>();
  for (const t of tarefas)
    for (const d of t.despachos) {
      const ms = Date.parse(d.inicio ?? "") || -Infinity;
      for (const id of d.execucoes) {
        const atual = vencedora.get(id);
        if (!atual || ms > atual.ms || (ms === atual.ms && t.numero > atual.tarefa.numero)) vencedora.set(id, { ms, tarefa: t });
      }
    }
  return new Map([...vencedora].map(([id, v]) => [id, v.tarefa]));
}

/** Leituras comuns ao bloco e às listas dele: cada número é contado sobre as mesmas linhas que a lista abre. */
function dadosDoBloco(db: Db, q: ConsultaDoBloco) {
  const range = periodRange(q.period, q.now, q.from && q.to ? { from: q.from, to: q.to } : undefined);
  const { peloProjeto, dona, declaradas, tarefas } = donasDe(db);
  const factoriaDaExecucao = (id: number) => dona.get(id) ?? SEM_FACTORY;
  const concluida = (t: Tarefa) => {
    const fim = Date.parse(t.terminadaEm ?? t.atualizadaEm ?? "");
    return t.estado === "done" && fim >= range.from.getTime() && fim < range.to.getTime();
  };

  // cada execução de tarefa entra na soma uma vez: a do despacho mais novo
  const vencedora = tarefaVencedora(tarefas);

  const sessoes = new Map(rows(db, "SELECT id, kind, role, papel, name, title, ended_at FROM run").map((r) => [r.id as number, r as SessaoDoPapel & { name: string | null; title: string | null }]));
  const deTarefa = JSON.stringify([...vencedora.keys()]);
  const chamadas = callsByRun(db, [...vencedora.keys()]);
  // as de tarefa (qualquer data) e as que podem terminar no período: `ended_at` é o maior instante da execução
  const comUso = rows(
    db,
    `SELECT id FROM run WHERE kind != 'fabrica_role' AND (id IN (SELECT value FROM json_each(?)) OR ended_at IS NULL OR ended_at >= ?)
       AND EXISTS (SELECT 1 FROM usage WHERE run_id = run.id)`,
    deTarefa,
    range.from.toISOString(),
  ).map((r) => r.id as number);
  const lidos = JSON.stringify(comUso);
  const instantes = new Map<number, number[]>();
  for (const r of rows(
    db,
    `SELECT run_id, ts FROM usage WHERE run_id IN (SELECT value FROM json_each(?)) AND ts IS NOT NULL
     UNION ALL SELECT run_id, ts FROM event WHERE run_id IN (SELECT value FROM json_each(?)) AND ts IS NOT NULL`,
    lidos,
    lidos,
  )) {
    const ms = Date.parse(r.ts);
    if (Number.isNaN(ms)) continue;
    const lista = instantes.get(r.run_id);
    if (lista) lista.push(ms);
    else instantes.set(r.run_id, [ms]);
  }
  const trechos = new Map<number, Trecho[]>([...instantes].map(([id, list]) => [id, trechosDe(list)]));
  const minutosDe = (ids: number[]): number | null => {
    const ms = duracaoUnida(ids.flatMap((id) => trechos.get(id) ?? []));
    return ms > 0 ? ms / 60_000 : null;
  };

  const porTarefa = tarefas.map((t) => {
    const dela = t.execucoes.flatMap((id) => chamadas.get(id) ?? []);
    const criada = Date.parse(t.criadaEm ?? "");
    const linha: LinhaDoBloco = {
      tarefa: t.numero,
      titulo: redact(t.titulo),
      factory: factoryDaTarefa(t, peloProjeto),
      minutos: minutosDe(t.execucoes),
      nanoUsd: somaOuNull(precos(dela)),
      estado: t.estado,
      idadeDias: idadeEm(criada, q.now),
      execucao: null,
      parcial: semPrecoEm(dela),
    };
    return { linha, concluida: concluida(t), aberta: ABERTAS_DO_BLOCO.has(t.estado), criada };
  });

  // papéis: só execuções que terminam (último registro) no período e têm algum trabalho medido
  const terminam = new Set(
    [...trechos].filter(([, lista]) => lista.at(-1)![1] >= range.from.getTime() && lista.at(-1)![1] < range.to.getTime()).map(([id]) => id),
  );
  const arestas = rows(db, "SELECT from_id AS de, to_id AS para, kind FROM edge ORDER BY to_id, kind") as { de: number; para: number; kind: string }[];
  const supervisores = tarefas.flatMap((t) => t.despachos.flatMap((d) => d.execucoes.slice(0, 1)));
  const papeis = papeisDasArvores(supervisores, sessoes, arestas, terminam);
  const porExecucao = [...terminam].flatMap((id) => {
    const minutos = minutosDe([id]);
    if (minutos === null) return [];
    const t = vencedora.get(id);
    const s = sessoes.get(id)!;
    const linha: LinhaDoBloco = {
      tarefa: t?.numero ?? null,
      titulo: redact((t ? t.titulo : (s.title ?? s.name)) || "sem título"),
      factory: factoriaDaExecucao(id),
      minutos,
      nanoUsd: null,
      estado: t?.estado ?? null,
      idadeDias: null,
      execucao: id,
      parcial: semPrecoEm(chamadas.get(id) ?? []),
    };
    return [{ linha, papel: papeis.get(id) }];
  });

  // as chamadas com preço do período, cada uma numa parcela só: de tarefa (concluída ou não) ou fora de tarefa
  const factoriaDaTarefaDe = new Map(porTarefa.map((t) => [t.linha.tarefa!, t.linha.factory]));
  const doPeriodo = calls(db, "ts >= ? AND ts < ?", range.from.toISOString(), range.to.toISOString()).flatMap((c) => {
    if (c.nanoUsd === null) return [];
    const t = vencedora.get(c.runId);
    const total = factoriaDaExecucao(c.runId);
    return [{ nano: c.nanoUsd, total, factory: t ? factoriaDaTarefaDe.get(t.numero)! : total, parte: !t ? "fora" : concluida(t) ? "concluidas" : "outras" }];
  });

  return { range, declaradas, porTarefa, porExecucao, doPeriodo };
}
type DadosDoBloco = ReturnType<typeof dadosDoBloco>;

/** As linhas de um número, já na ordem da tela; `factory` undefined é Todas. */
function linhasDoBloco(d: DadosDoBloco, medida: MedidaDoBloco, factory: string | undefined): LinhaDoBloco[] {
  const daqui = (l: LinhaDoBloco) => factory === undefined || l.factory === factory;
  if (medida === "supervisor" || medida === "worker" || medida === "sub-worker")
    return d.porExecucao.filter((e) => e.papel === medida && daqui(e.linha)).map((e) => e.linha).sort(doMaior((l) => l.minutos!));
  const tarefas = d.porTarefa.filter((t) => daqui(t.linha));
  if (medida === "abertas")
    return tarefas.filter((t) => t.aberta).map((t) => t.linha).sort((a, b) => (b.idadeDias ?? -1) - (a.idadeDias ?? -1) || a.tarefa! - b.tarefa!);
  const concluidas = tarefas.filter((t) => t.concluida).map((t) => t.linha);
  // cada lista traz só o número dela
  const soTempo = (l: LinhaDoBloco): LinhaDoBloco => ({ ...l, nanoUsd: null, idadeDias: null });
  const soCusto = (l: LinhaDoBloco): LinhaDoBloco => ({ ...l, minutos: null, idadeDias: null });
  if (medida === "tempo") return concluidas.filter((l) => l.minutos !== null).map(soTempo).sort(doMaior((l) => l.minutos!));
  if (medida === "sem-registro") return concluidas.filter((l) => l.minutos === null).map(soTempo).sort((a, b) => b.tarefa! - a.tarefa!);
  const custo = concluidas.filter((l) => l.nanoUsd !== null).map(soCusto).sort(doMaior((l) => l.nanoUsd!));
  return medida === "top10" ? custo.slice(0, 10) : custo;
}

function recorteDoBloco(d: DadosDoBloco, factory: string | undefined, nomes: Map<string, string>) {
  const linhas = (m: MedidaDoBloco) => linhasDoBloco(d, m, factory);
  const minutos = (m: MedidaDoBloco): Medida => resumoDaMedida(linhas(m).map((l) => l.minutos!));
  const custos = linhas("custo").map((l) => l.nanoUsd!);
  const custo = resumoDaMedida(custos);
  // dinheiro em inteiro: a interpolação e a média podem cair entre dois nanodólares
  const inteiro = (v: number | null) => (v === null ? null : Math.round(v));
  const nano = somaOuNull(linhas("top10").map((l) => l.nanoUsd!));
  const totalDosCustos = somaOuNull(custos);
  const abertas = linhas("abertas");

  const nesta = d.doPeriodo.filter((c) => factory === undefined || c.factory === factory);
  const parcela = (...partes: string[]) => somaOuNull(nesta.filter((c) => partes.includes(c.parte)).map((c) => c.nano));
  const tarefasNano = parcela("concluidas", "outras");
  const foraNano = parcela("fora");
  const totalNano = somaOuNull(d.doPeriodo.filter((c) => factory === undefined || c.total === factory).map((c) => c.nano));

  return {
    factory: factory ?? null,
    nome: factory === undefined ? null : (nomes.get(factory) ?? factory),
    tempo: minutos("tempo"),
    custo: { ...custo, tipico: inteiro(custo.tipico), p90: inteiro(custo.p90), media: inteiro(custo.media) },
    top10: { fracao: nano === null || !totalDosCustos ? null : nano / totalDosCustos, nano, totalNano: totalDosCustos },
    papeis: { supervisor: minutos("supervisor"), worker: minutos("worker"), "sub-worker": minutos("sub-worker") },
    semRegistro: linhas("sem-registro").length,
    abertas: { n: abertas.length, maisAntigaDias: abertas[0]?.idadeDias ?? null },
    soma: {
      tarefasNano,
      concluidasNano: parcela("concluidas"),
      outrasNano: parcela("outras"),
      foraNano,
      totalNano,
      diferencaNano: tarefasNano === null && foraNano === null && totalNano === null ? null : (tarefasNano ?? 0) + (foraNano ?? 0) - (totalNano ?? 0),
    },
  };
}

/**
 * Cartões guardados por banco: o último cartão de cada período (até 4, o mais antigo sai). A chave é o `range` do período;
 * a factory não entra, porque o cartão já traz todas. Por banco, para o teste (um banco por objeto) não ver o guardado de outro.
 */
const PERIODOS_GUARDADOS = 4;
const CARTOES = new WeakMap<Db, Map<string, DadosDoBloco>>();
const chaveDoPeriodo = (range: { from: Date; to: Date }) => `${range.from.getTime()}-${range.to.getTime()}`;

function guardaCartao(db: Db, d: DadosDoBloco): void {
  let cartoes = CARTOES.get(db);
  if (!cartoes) CARTOES.set(db, (cartoes = new Map()));
  const chave = chaveDoPeriodo(d.range);
  cartoes.delete(chave);
  cartoes.set(chave, d);
  if (cartoes.size > PERIODOS_GUARDADOS) cartoes.delete(cartoes.keys().next().value!);
}

/** O bloco `tarefas` de /api/finops: quanto leva e quanto custa cada tarefa, por factory e por período. */
export function blocoDasTarefas(db: Db, q: ConsultaDoBloco) {
  const d = dadosDoBloco(db, q);
  guardaCartao(db, d);
  const nomes = new Map<string, string>([...d.declaradas.map((f): [string, string] => [f.id, f.nome.replace(/^Factory /, "")]), [SEM_FACTORY, SEM_NOME]]);
  return {
    periodo: { de: bucketKey(d.range.from, "day"), ate: bucketKey(new Date(d.range.to.getTime() - 1), "day") },
    atual: recorteDoBloco(d, q.factory, nomes),
    porFactory: [...nomes.keys()].map((id) => recorteDoBloco(d, id, nomes)),
  };
}
export type BlocoTarefas = ReturnType<typeof blocoDasTarefas>;

/** A lista que um número do bloco abre; medida que não existe, `null`. */
export function listaDoBloco(db: Db, q: ConsultaDoBloco, medida: string): { medida: MedidaDoBloco; linhas: LinhaDoBloco[] } | null {
  const conhecida = MEDIDAS.find((m) => m === medida);
  return conhecida ? { medida: conhecida, linhas: linhasDoBloco(dadosDoBloco(db, q), conhecida, q.factory) } : null;
}

/**
 * A lista que um número do bloco abre, pelo cartão guardado do mesmo período (sem ler o banco). Sem cartão, é a conta de sempre
 * e não guarda. A idade das abertas sai da hora do pedido (`q.now`), não da do cartão.
 */
export function listaGuardada(db: Db, q: ConsultaDoBloco, medida: string): { medida: MedidaDoBloco; linhas: LinhaDoBloco[] } | null {
  const conhecida = MEDIDAS.find((m) => m === medida);
  if (!conhecida) return null;
  const range = periodRange(q.period, q.now, q.from && q.to ? { from: q.from, to: q.to } : undefined);
  const guardado = CARTOES.get(db)?.get(chaveDoPeriodo(range));
  if (!guardado) return listaDoBloco(db, q, medida);
  const d = { ...guardado, porTarefa: guardado.porTarefa.map((t) => ({ ...t, linha: { ...t.linha, idadeDias: idadeEm(t.criada, q.now) } })) };
  return { medida: conhecida, linhas: linhasDoBloco(d, conhecida, q.factory) };
}

export interface Provenance {
  sourcePath: string;
  line: number;
  rule: string;
  readAt: string;
  originRemoved: boolean;
}

const RULES = {
  usage: "Chamada contada uma vez (message.id no Claude, response_id no Codex), maior valor por categoria",
  start: "Menor timestamp da execução",
  end: "Maior timestamp da execução",
  decision: "Decisão registrada pela fonte",
  event: "Registro da fonte",
};

export function provenance(db: Db, q: { runId?: number; callId?: string }): Provenance[] {
  const items: { path: string; line: number; rule: string; readAt: string }[] = [];
  const take = (sql: string, rule: string, arg: string | number) => {
    for (const r of rows(db, sql, arg)) items.push({ path: r.src_path, line: r.src_line, rule, readAt: r.read_at });
  };
  /** Cada linha que sustenta algum valor atual da chamada. */
  const usage = (where: string, arg: string | number) => {
    for (const u of rows(db, `SELECT origins FROM usage WHERE ${where} ORDER BY ts, id`, arg)) {
      const lines = new Map(Object.values(JSON.parse(u.origins) as Record<string, [string, number, string]>).map((o) => [`${o[0]}:${o[1]}`, o]));
      for (const [path, line, readAt] of lines.values()) items.push({ path, line, rule: RULES.usage, readAt });
    }
  };
  if (q.callId !== undefined) usage("message_id = ?", redact(q.callId));
  else if (q.runId !== undefined) {
    usage("run_id = ?", q.runId);
    take("SELECT src_path, src_line, read_at FROM decision WHERE run_id = ? ORDER BY ts, id", RULES.decision, q.runId);
    take("SELECT start_path AS src_path, start_line AS src_line, start_read_at AS read_at FROM run WHERE id = ? AND start_path IS NOT NULL", RULES.start, q.runId);
    take("SELECT end_path AS src_path, end_line AS src_line, end_read_at AS read_at FROM run WHERE id = ? AND end_path IS NOT NULL", RULES.end, q.runId);
    if (!items.length) take("SELECT src_path, src_line, read_at FROM event WHERE run_id = ? ORDER BY id", RULES.event, q.runId);
  }
  // linha negativa: o arquivo foi reescrito sem ela
  const removed = removedCheck(db);
  return items.map((i) => ({ sourcePath: redact(i.path), line: Math.abs(i.line), rule: i.rule, readAt: i.readAt, originRemoved: i.line < 0 || removed(i.path) }));
}

/** A linha "Regra:" de cada métrica (DESIGN, Decision 9). */
export const FIELD_RULES: Record<string, string> = {
  usd: "Equivalente em API (estimativa): tokens × preço vigente na data da chamada, somando entrada, saída, escrita de cache e leitura de cache",
  contexto: "Maior contexto de uma chamada: entrada, escrita e leitura de cache",
  input: "Tokens de entrada, cada chamada uma vez",
  output: "Tokens de saída, cada chamada uma vez",
  cache_write: "Tokens de escrita de cache (5 min e 1 h), cada chamada uma vez",
  cache_write_short: "Tokens de escrita de cache de 5 min, cada chamada uma vez",
  cache_write_long: "Tokens de escrita de cache de 1 h, cada chamada uma vez",
  cache_read: "Tokens de leitura de cache, cada chamada uma vez",
  reasoning: "Tokens de raciocínio, já incluídos na saída, cada chamada uma vez",
  total: "Soma das quatro categorias: entrada, saída, escrita de cache e leitura de cache",
  calls: "Contagem de chamadas distintas",
  agents: "Contagem de execuções distintas com chamadas",
  inicio: "Menor timestamp da execução",
  fim: "Maior timestamp da execução",
  duracao: "Fim − início (tempo de parede, inclui esperas)",
  trabalho: "Horas de agente: o trabalho de cada agente. Pausa de até 10 min conta; pergunta e espera de você ficam de fora.",
  instante: "Timestamp do registro",
  "trabalho-resumo": "União dos trechos de trabalho das execuções da árvore",
  "espera-resumo": "Tempo decorrido menos trabalho",
  "agente-horas-resumo": "Soma das vidas dos agentes da árvore, sem unir sobreposições",
  tarefas: "Cartões da coluna Concluída com término no período",
  aceite: "Primeira tentativa de cada folha no período, aceita ou não",
};

/** A nota de Tarefas e de Aceitas na janela "Ver a fonte": não há registro de chamada; as linhas estão na lista. */
export const NOTA_DA_LISTA: Record<string, string> = {
  tarefas: "Vêm das tarefas do Orca e do registro da factory (factory/runs.jsonl). As linhas estão na lista; não há registro de chamada para este número.",
  aceite: "Vêm do registro da factory (factory/runs.jsonl), uma linha por folha. As linhas estão na lista; não há registro de chamada para este número.",
};

export interface SourceQuery {
  field: string;
  /** um registro só: o horário de um evento ou de uma decisão */
  event?: number;
  decision?: number;
  /** execuções do recorte (cartão, face, topo, grupo, painel) */
  runs?: number[];
  /** uma chamada de modelo (id em `usage`) */
  call?: number;
  /** um passo de modelo (`m<id>` de `usage`) ou de ferramenta (`f<id>` de `event`): os dois registros da duração */
  step?: string;
  /** recorte do FinOps */
  finops?: { period: PeriodKey; from?: string; to?: string; project?: string; now: Date; bucket?: string; model?: string; agent?: string; billing?: string; factory?: string };
}

/**
 * A factory de cada execução, como a soma de "Por factory" (`factoriaDe` é o `factoryDasExecucoes` da rota); sem ele, tudo é
 * "sem factory". Só é chamada quando o recorte pede uma factory, então os repositórios não são lidos à toa.
 */
function fabricaDasExecucoes(db: Db, factoriaDe?: (repos: Map<number, string>) => Map<number, string>): (id: number) => string {
  const dona = factoriaDe?.(repositorios(db)) ?? new Map<number, string>();
  return (id) => dona.get(id) ?? SEM_FABRICA;
}

/** As linhas que explicam UM número: só as do recorte dele. `factoriaDe` é a mesma função que soma "Por factory". */
export function sources(db: Db, q: SourceQuery, factoriaDe?: (repos: Map<number, string>) => Map<number, string>): { rule: string; note?: string; items: Omit<Provenance, "rule">[] } {
  if (q.field === "especialista" && q.runs?.length) return fieldSources(db, q.runs);
  // Tarefas e Aceitas: a regra e a nota, sem registros de chamada (as linhas estão na lista)
  if (q.field === "tarefas" || q.field === "aceite") return { rule: FIELD_RULES[q.field]!, note: NOTA_DA_LISTA[q.field], items: [] };
  const found = new Map<string, [string, number, string]>();
  const put = (path: string | null, line: number | null, readAt: string | null) => {
    if (path !== null && line !== null) found.set(`${path}:${line}`, [path, line, readAt ?? ""]);
  };
  const one = (sql: string, id: number) => rows(db, sql, id).forEach((r) => put(r.src_path, r.src_line, r.read_at));

  let rule = FIELD_RULES[q.field] ?? FIELD_RULES.instante!;
  let note: string | undefined;
  if (q.event !== undefined) one("SELECT src_path, src_line, read_at FROM event WHERE id = ?", q.event);
  else if (q.decision !== undefined) one("SELECT src_path, src_line, read_at FROM decision WHERE id = ?", q.decision);
  else if (q.step?.startsWith("f")) {
    rule = "Instante do resultado − instante da chamada";
    const [c] = rows(db, "SELECT run_id, ref, src_path, src_line, read_at FROM event WHERE id = ? AND type = 'tool_call'", Number(q.step.slice(1)));
    if (c) {
      put(c.src_path, c.src_line, c.read_at);
      // o mesmo resultado de `runSpans`: o primeiro do mesmo run e ref
      const [r] = c.ref === null ? [] : rows(db, "SELECT src_path, src_line, read_at FROM event WHERE run_id = ? AND type = 'tool_result' AND ref = ? ORDER BY id LIMIT 1", c.run_id, c.ref);
      if (r) put(r.src_path, r.src_line, r.read_at);
    }
  } else if (q.step) {
    rule = "Instante da chamada − instante do registro anterior da execução (inferida)";
    const [c] = rows(db, "SELECT run_id, ts, src_path, src_line, read_at, origins FROM usage WHERE id = ?", Number(q.step.slice(1)));
    if (c) {
      // como em `runSpans`: o de maior instante estritamente anterior à chamada
      const at = Date.parse(c.ts);
      let prev: any;
      for (const e of rows(db, "SELECT ts, src_path, src_line, read_at FROM event WHERE run_id = ? AND ts IS NOT NULL ORDER BY id", c.run_id)) {
        const t = Date.parse(e.ts);
        if (t < at && (!prev || t > Date.parse(prev.ts))) prev = e;
      }
      if (prev) put(prev.src_path, prev.src_line, prev.read_at);
      // a linha do horário da chamada (`ts`): `call` quando existir; `ts` é a do primeiro registro dela; sem nenhum, a do maior valor
      const o = JSON.parse(c.origins) as Record<string, [string, number, string]>;
      const [path, line, readAt] = o.call ?? o.ts ?? [c.src_path, c.src_line, c.read_at];
      put(path, line, readAt);
    }
  } else if (q.finops && q.field === "duracao") {
    // o total somado: início e fim de CADA execução que entra na soma
    const f = q.finops;
    const range = periodRange(f.period, f.now, f.from && f.to ? { from: f.from, to: f.to } : undefined);
    const runs = new Map(rows(db, "SELECT * FROM run").map((r) => [r.id as number, r]));
    const [scope, scopeArgs]: [string, number[]] = f.project ? inRuns(runsOfProject(db, f.project)) : ["1", []];
    // os mesmos recortes das linhas do FinOps; modelo não tem tempo, faixa só as execuções que passam por ela
    const fabricaDa = f.factory === undefined ? null : fabricaDasExecucoes(db, factoriaDe);
    const summed = [...clippedRuns(db, runs, range, scope, scopeArgs)].filter(([id, [a, b]]) => {
      const r = runs.get(id)!;
      if (f.model !== undefined) return false;
      if (fabricaDa && fabricaDa(id) !== f.factory) return false;
      if (f.agent !== undefined && r.external_id !== redact(f.agent)) return false;
      if (f.billing !== undefined && r.billing !== redact(f.billing)) return false;
      if (f.bucket === undefined) return true;
      for (let t = a; t < b; t = (Math.floor(t / 3_600_000) + 1) * 3_600_000) if (bucketKey(new Date(t), range.bucket) === f.bucket) return true;
      return false;
    });
    let cut = false;
    for (const [id, [a, b]] of summed) {
      const r = runs.get(id)!;
      put(r.start_path, r.start_line, r.start_read_at);
      put(r.end_path, r.end_line, r.end_read_at);
      cut ||= a > Date.parse(r.started_at) || b < Date.parse(r.ended_at);
    }
    if (summed.length > 1) rule = "Soma do tempo de parede das execuções (em paralelo contam cada uma)";
    if (cut) rule += `, cortado nos limites do período (${formatDateTime(range.from)} a ${formatDateTime(range.to)})`;
    if (f.bucket !== undefined) rule += `, contando só o trecho dentro da faixa ${f.bucket}`;
  } else if (q.field === "contexto" && q.runs?.length) {
    // só a chamada de maior contexto dos runs pedidos: a mesma soma de `maxContext`
    const [c] = rows(db, `SELECT origins FROM usage WHERE run_id IN (${marks(q.runs)}) AND input IS NOT NULL ORDER BY input + coalesce(cache_read, 0) + coalesce(cache_write_short, 0) + coalesce(cache_write_long, 0) DESC, ts, id LIMIT 1`, ...q.runs);
    if (c) for (const [path, line, readAt] of Object.values(JSON.parse(c.origins) as Record<string, [string, number, string]>)) put(path, line, readAt);
  } else {
    let where = "0";
    let args: (string | number)[] = [];
    if (q.call !== undefined) [where, args] = ["id = ?", [q.call]];
    else if (q.runs?.length) [where, args] =[`run_id IN (${marks(q.runs)})`, q.runs];
    else if (q.finops) {
      const f = q.finops;
      const range = periodRange(f.period, f.now, f.from && f.to ? { from: f.from, to: f.to } : undefined);
      where = "ts >= ? AND ts < ?";
      args = [range.from.toISOString(), range.to.toISOString()];
      const add = (sql: string, v: string | undefined) => {
        if (v === undefined) return;
        where += ` AND ${sql}`;
        args.push(redact(v));
      };
      if (f.project !== undefined) {
        const [sql, ids] = inRuns(runsOfProject(db, f.project));
        where += ` AND ${sql}`;
        args.push(...ids);
      }
      add("run_id IN (SELECT id FROM run WHERE external_id = ?)", f.agent);
      add("run_id IN (SELECT id FROM run WHERE billing = ?)", f.billing);
      add("coalesce(model, 'sem modelo') = ?", f.model);
    }
    // o recorte de uma factory lista as linhas na ordem de gravação (id); os outros seguem o horário (ts, id), como sempre
    const ordem = q.finops?.factory !== undefined ? "id" : "ts, id";
    let usage = rows(db, `SELECT run_id, ts, provider, origins FROM usage WHERE ${where} ORDER BY ${ordem}`, ...args);
    const bucket = q.finops?.bucket;
    if (bucket !== undefined) {
      const f = q.finops!;
      const unit = periodRange(f.period, f.now, f.from && f.to ? { from: f.from, to: f.to } : undefined).bucket;
      usage = usage.filter((u) => bucketKey(new Date(u.ts), unit) === bucket);
    }
    // a factory de cada chamada é a da sua execução: o mesmo filtro de "Por factory", sem `run_id IN`
    if (q.finops?.factory !== undefined) {
      const fabricaDa = fabricaDasExecucoes(db, factoriaDe);
      usage = usage.filter((u) => fabricaDa(u.run_id as number) === q.finops!.factory);
    }
    if (["inicio", "fim", "duracao"].includes(q.field)) {
      // como na soma: os instantes são os das execuções do recorte que têm chamadas
      const ids = [...new Set(usage.map((u) => u.run_id as number))];
      const runs = ids.length ? rows(db, `SELECT * FROM run WHERE id IN (${marks(ids)})`, ...ids) : [];
      const edge = (at: "started_at" | "ended_at", pre: "start" | "end", sign: 1 | -1) => {
        const best = runs.filter((r) => r[at]).sort((a, b) => sign * String(a[at]).localeCompare(String(b[at])))[0];
        if (best) put(best[`${pre}_path`], best[`${pre}_line`], best[`${pre}_read_at`]);
      };
      if (q.field !== "fim") edge("started_at", "start", 1);
      if (q.field !== "inicio") edge("ended_at", "end", -1);
    } else {
      if (["usd", "cache_write", "cache_write_short"].includes(q.field) && usage.some((u) => u.provider === "openai"))
        note = "Codex: estimado na tarifa Standard, com cache de escrita de trinta minutos (suposição, o Codex não registra).";
      // a regra não pode dizer 5 min quando a fonte é o Codex
      if (usage.length && usage.every((u) => u.provider === "openai"))
        rule = rule.replace("(5 min e 1 h)", "(trinta min, suposição)").replace("de 5 min", "de trinta min (suposição)").replace("de 1 h", "longa (o Codex não registra)");
      for (const u of usage) for (const [path, line, readAt] of Object.values(JSON.parse(u.origins) as Record<string, [string, number, string]>)) put(path, line, readAt);
    }
    // membro de grupo que ainda não chamou o modelo conta, e quem prova é a linha em que ele começa
    if (q.field === "agents" && q.runs?.length) {
      const called = new Set(usage.map((u) => u.run_id as number));
      const idle = q.runs.filter((id) => !called.has(id));
      if (idle.length) rule = "Contagem dos agentes do grupo: os que têm chamadas e os que ainda não têm (linha em que começam)";
      for (const id of idle) one("SELECT coalesce(start_path, src_path) AS src_path, coalesce(start_line, src_line) AS src_line, coalesce(start_read_at, read_at) AS read_at FROM run WHERE id = ?", id);
    }
  }
  const removed = removedCheck(db);
  return {
    rule,
    note,
    items: [...found.values()].map(([path, line, readAt]) => ({ sourcePath: redact(path), line: Math.abs(line), readAt, originRemoved: line < 0 || removed(path) })),
  };
}

const SEM_FONTE = "Nenhuma fonte estruturada declara este valor.";

/** Especialista: a regra é a fonte que venceu (`fontes`), e o item é o local dela. */
function fieldSources(db: Db, runs: number[]): { rule: string; note?: string; items: Omit<Provenance, "rule">[] } {
  const removed = removedCheck(db);
  const items: Omit<Provenance, "rule">[] = [];
  let fonte: Fonte | undefined;
  for (const r of rows(db, `SELECT fontes FROM run WHERE id IN (${marks(runs)})`, ...runs)) {
    const local = r.fontes ? (JSON.parse(r.fontes).especialista as { fonte: Fonte; path: string | null; line: number | null; lido: string | null } | null) : null;
    if (!local) continue;
    fonte ??= local.fonte;
    if (local.path === null || local.line === null) continue;
    items.push({ sourcePath: redact(local.path), line: Math.abs(local.line), readAt: local.lido ?? "", originRemoved: local.line < 0 || removed(local.path) });
  }
  return { rule: fonte ? TEXTO_FONTE[fonte] : SEM_FONTE, items };
}

/** Caminho redigido não abre: vale o que a última ingestão viu. */
function removedCheck(db: Db) {
  const cursor = db.raw.prepare("SELECT removed FROM cursor WHERE path = ?");
  return (path: string) => (path.includes("[REDIGIDO:") ? !!(cursor.get(path) as any)?.removed : !existsSync(path));
}

/** Tela e rota de ingestão. `agora` decide se a falha do Orca já vira aviso (passou de 120 s); `issues` tem até dez itens. */
export function ingestStatus(db: Db, agora: Date = new Date(clock())) {
  const meta = new Map(rows(db, "SELECT key, value FROM meta").map((r) => [r.key, r.value as string]));
  const last = meta.has("last_ingest") ? JSON.parse(meta.get("last_ingest")!) : null;
  const issues = rows(db, "SELECT path, line, reason FROM ingest_issue ORDER BY path, line LIMIT 10").map((i) => ({ path: redact(i.path as string), line: i.line as number, reason: i.reason as string }));
  const parado = orcaParadoDesde(meta.get("orca_error_since") ?? null, agora);
  if (parado) issues.unshift({ path: "orca", line: 1, reason: `Orca indisponível desde ${formatDateTime(new Date(parado))}` });
  const [files] = rows(db, "SELECT count(*) AS n FROM cursor");
  const [ignored] = rows(db, "SELECT count(*) AS n FROM ingest_issue WHERE ignored = 1");
  return { files: Number(files.n), linesRead: Number(last?.linesRead ?? 0), ignored: Number(ignored.n), lastAt: (last?.at as string | undefined) ?? null, issues: issues.slice(0, 10) };
}
