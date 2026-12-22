// Lista de traces (aba Traces): uma linha por sessão de agente, com filtros, ordem, página e totais do recorte.
// Contagens de eventos: uma consulta com GROUP BY run_id cada. Resumos (nome, modelo, estado, julgamento) de todas as sessões numa passada (runSummaries); por sessão só callDetails (tokens, custo, effort).
import { periodRange, type PeriodKey } from "../lib/period";
import { temperature } from "../lib/temperature";
import type { Db } from "./db";
import { callDetails, dadosDaFabrica, lastEffort, runSummaries, type Node } from "./metrics";
import { redact } from "./redact";
import type { Tokens } from "./types";

type Fabrica = ReturnType<typeof dadosDaFabrica>;

export const SORT_KEYS = ["inicio", "duracao", "tokens", "custo", "spans", "ferramentas", "erros", "nome"] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type Papel = "supervisor" | "worker" | "sub-worker" | "agente" | "juiz";

export interface TraceRow {
  id: number;
  name: string;
  papel: Papel;
  especialista: string | null;
  project: string;
  /** título da folha da fábrica; null sem folha */
  tarefa: string | null;
  /** motivo de não haver prova da folha (pasta temporária sem folha); null quando há ou não é temporária */
  semProva: string | null;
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
  /** valores dos seletores, de todas as sessões (não mudam com o filtro) */
  opcoes: { tarefas: string[]; projetos: string[]; modelos: string[] };
}

export interface TraceFilter {
  /** lista separada por vírgula */
  papel?: string;
  /** título exato da folha */
  tarefa?: string;
  projeto?: string;
  modelo?: string;
  estado?: string;
  periodo?: PeriodKey;
  erro?: boolean;
  /** texto, sem maiúsculas, em nome, projeto e tarefa (já resolvidos) */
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

const SEM_TAREFA = "tarefa não identificada";
const SEM_FOLHA = "pasta temporária sem folha registrada";
const SEM_TIPO = "Juiz (tipo não registrado)";
// nomes que só dizem o papel: a tarefa e o especialista é que os tornam legíveis
const GENERICOS = new Set(["judge", "agente", "agent", "worker", "executor", "supervisor", "sub-worker", "subworker"]);
// pasta temporária: cópia de executor (cvg-wt-), de juiz (cvg-judge-) ou de ferramenta (tmp…)
const TEMPORARIA = /^(tmp|cvg-judge-|cvg-wt-)/;
// número final e ciclo (-cN, -d) da tentativa: são da mesma folha
const PROCESSO = /-\d+$/;
const CICLO = /-(c\d+|d)$/;

const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Vazio ou só o papel, sem caixa. */
function generico(nome: string): boolean {
  const n = nome.trim().toLowerCase();
  return n === "" || GENERICOS.has(n);
}

/** Juiz pelo tipo do julgamento: "Juiz " na frente quando o tipo não começa com "juiz"; sem tipo, a lacuna explícita. */
function nomeDoJuiz(tipo: string | null): string {
  const t = tipo?.trim();
  if (!t) return SEM_TIPO;
  return maiuscula(/^juiz/i.test(t) ? t : `Juiz ${t}`);
}

/** Id da folha de um task_id: ele mesmo, sem o número final, sem o ciclo ou sem os dois; o 1º que a fábrica conhece. */
function folhaConhecida(task: string | null | undefined, fab: Fabrica): string | null {
  if (!task) return null;
  const candidatos = [task, task.replace(PROCESSO, ""), task.replace(CICLO, ""), task.replace(PROCESSO, "").replace(CICLO, "")];
  return candidatos.find((c) => fab.titulos.has(c) || fab.projetos.has(c)) ?? null;
}

/** Folha de uma sessão: a do próprio task_id; sem ela, a do 1º pai (participated ou spawn) que a fábrica conhece. */
function folhaDaSessao(id: number, tarefas: Map<number, string | null>, pais: Map<number, number[]>, fab: Fabrica): string | null {
  const propria = folhaConhecida(tarefas.get(id), fab);
  if (propria) return propria;
  for (const pai of pais.get(id) ?? []) {
    const folha = folhaConhecida(tarefas.get(pai), fab);
    if (folha) return folha;
  }
  return null;
}

/** Nome legível: o genérico vira papel + tarefa (juiz pelo tipo, worker pelo especialista, supervisor só a tarefa). */
function nomeResolvido(nome: string, papel: Papel, especialista: string | null, tipo: string | null, tarefa: string | null): string {
  if (!generico(nome)) return nome;
  const alvo = tarefa ?? SEM_TAREFA;
  if (papel === "supervisor") return alvo;
  if (papel === "juiz") return `${nomeDoJuiz(tipo)} · ${alvo}`;
  return `${especialista?.split(":").pop()?.trim() || papel} · ${alvo}`;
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
  // folha de cada sessão: linhas da fábrica (uma leitura), task_id de cada run e o pai de cada uma (uma leitura de arestas)
  const fab = dadosDaFabrica(db);
  const tarefas = new Map((db.raw.prepare("SELECT id, task_id FROM run").all() as { id: number; task_id: string | null }[]).map((r): [number, string | null] => [r.id, r.task_id]));
  const pais = new Map<number, number[]>();
  for (const e of db.raw.prepare("SELECT from_id, to_id FROM edge WHERE kind IN ('participated', 'spawn')").all() as { from_id: number; to_id: number }[])
    pais.set(e.to_id, [...(pais.get(e.to_id) ?? []), e.from_id]);
  // tarefa e projeto resolvidos de todas as sessões (baratos): opções e filtros
  const identidade = new Map(
    runs.map((r) => {
      const node = resumos.get(r.id)!;
      const folha = folhaDaSessao(r.id, tarefas, pais, fab);
      const tarefa = folha ? redact(fab.titulos.get(folha) ?? folha) : null;
      const repo = folha ? fab.projetos.get(folha) || null : null;
      const temporaria = TEMPORARIA.test(node.project);
      const project = !temporaria ? node.project : repo ? redact(repo) : SEM_TAREFA;
      return [r.id, { tarefa, project, temporaria, repo }] as const;
    }),
  );
  const unicos = (v: (string | null)[]) => [...new Set(v.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const opcoes = {
    tarefas: unicos([...identidade.values()].map((i) => i.tarefa)),
    projetos: unicos([...identidade.values()].map((i) => (i.project === SEM_TAREFA ? null : i.project))),
    modelos: unicos(runs.flatMap((r) => resumos.get(r.id)!.models)),
  };
  const todas = runs
    // papel e período são baratos: o custo por sessão (callDetails) só para quem passa
    .filter((r) => (!papeisPedidos || papeisPedidos.has(papeis.get(r.id)!)) && (!periodo || inside(ms(r.started_at), periodo)))
    .map((r) => {
      const node = resumos.get(r.id)!;
      const papel = papeis.get(r.id)!;
      const chamadas = callDetails(db, r.id);
      const spans = 1 + (ferramentas.get(r.id) ?? 0) + chamadas.length + (marcas.get(r.id) ?? 0) + (decisoes.get(r.id) ?? 0) + (node.judgment ? 1 : 0);
      const { tarefa, project, temporaria, repo } = identidade.get(r.id)!;
      const row: TraceRow = {
        id: r.id,
        name: nomeResolvido(node.name, papel, node.especialista, node.judgment?.judgeType ?? null, tarefa),
        papel,
        especialista: node.especialista,
        project,
        tarefa,
        semProva: temporaria && !repo ? SEM_FOLHA : null,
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
    .filter(({ row, models }) => (!f.tarefa || row.tarefa === f.tarefa) && (!f.projeto || row.project === f.projeto) && (!f.modelo || models.includes(f.modelo)) && (!f.estado || row.status === f.estado) && (!f.erro || row.errors > 0) && (!texto || row.name.toLowerCase().includes(texto) || row.project.toLowerCase().includes(texto) || (row.tarefa ?? "").toLowerCase().includes(texto)))
    .map(({ row }) => row);

  const chave = CHAVES[f.sort ?? "inicio"];
  const desc = (f.dir ?? "desc") === "desc";
  const ordenadas = filtradas.sort((a, b) => ordem(a, b, chave, desc));
  const offset = f.offset ?? 0;
  return { total: runs.length, count: filtradas.length, rows: ordenadas.slice(offset, offset + (f.limit ?? 30)), stats: totais(filtradas), opcoes };
}

/** Instante dentro do período: `to` é exclusivo; sem instante, fora. */
function inside(t: number | null, { from, to }: { from: Date; to: Date }): boolean {
  return t !== null && t >= from.getTime() && t < to.getTime();
}
