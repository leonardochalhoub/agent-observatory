// Lista de traces (aba Traces): uma linha por sessão de agente, com filtros, ordem, página e totais do recorte.
// Detalhe de uma sessão (`traceDetail`, /traces/<id>): a mesma linha, montada só com o que a sessão lê, mais pai, filhos e tokens por tipo.
// Contagens de eventos: uma consulta com GROUP BY run_id cada. Resumos (nome, modelo, estado, julgamento) de todas as sessões numa passada (runSummaries); por sessão só callDetails (tokens, custo, effort).
import { periodRange, type PeriodKey } from "../lib/period";
import { temperature } from "../lib/temperature";
import type { Db } from "./db";
import { repoOf } from "./label";
import { callDetails, dadosDaFabrica, lastEffort, runDetail, runSummaries, type Call, type Node, type RunSummary } from "./metrics";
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

/** Tokens de uma sessão por tipo: soma das chamadas; `null` quando nenhuma chamada traz o tipo. */
export interface TokensBy {
  input: number | null;
  output: number | null;
  cacheWriteShort: number | null;
  cacheWriteLong: number | null;
  cacheRead: number | null;
}

/** Quem chamou ou foi chamado por uma sessão: id, nome (o da lista) e papel. */
export interface Vinculo {
  id: number;
  name: string;
  papel: Papel;
}

/** Página de um trace: a linha da lista, mais o que só o detalhe mostra; pai e filhos. */
export interface TraceDetalhe {
  trace: TraceRow & { tokensBy: TokensBy; turnos: number; chamadas: number; contextoMax: number | null };
  pai: Vinculo | null;
  filhos: Vinculo[];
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
  /** só estas sessões (o recorte: run, tarefa ou factory); sem ele, todas */
  dentro?: Set<number>;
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
 * supervisor é o que a ingestão gravou (`run.papel`) ou o que delega sem ser delegado; worker é delegado de um supervisor;
 * sub-worker é delegado de quem também foi delegado (e não é supervisor).
 */
function papeisDoGrafo(db: Db, runs: { id: number; role: string | null; papel: string | null }[]): Map<number, Papel> {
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
  const supervisores = new Set(runs.filter((r) => r.papel === "supervisor").map((r) => r.id));
  for (const id of comFilhos) if (!delegantes.has(id)) supervisores.add(id);
  const papel = (id: number): Papel => {
    if (juizes.has(id)) return "juiz";
    if (supervisores.has(id)) return "supervisor";
    const pais = delegantes.get(id);
    if (!pais) return "agente";
    return pais.some((p) => delegantes.has(p) && !supervisores.has(p)) ? "sub-worker" : "worker";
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
// pasta temporária: cópia de executor (cvg-wt-), de juiz (cvg-judge-) ou de ferramenta (tmp…). A ingestão grava a pasta crua
// ("-tmp-cvg-wt-x": barra e ponto viram hífen, com um hífen na frente), por isso `-cvg-…-` também conta
const TEMPORARIA = /^-?(tmp|cvg-judge-|cvg-wt-)|-cvg-(judge|wt)-/;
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

/** Tarefa, repositório e projeto de uma sessão. `repo` é o da folha; `temporaria` é pasta de cópia (cvg-wt-, tmp…). */
interface Identidade {
  tarefa: string | null;
  project: string;
  temporaria: boolean;
  repo: string | null;
}

/** Identidade de uma sessão, a partir da folha dela (ou de um pai). O projeto é o nome curto de `repoOf`, nunca a pasta crua. */
function identidadeDe(node: RunSummary, folha: string | null, fab: Fabrica): Identidade {
  const tarefa = folha ? redact(fab.titulos.get(folha) ?? folha) : null;
  const repo = folha ? fab.projetos.get(folha) || null : null;
  const temporaria = TEMPORARIA.test(node.project);
  const project = !temporaria ? redact(repoOf(node.cwd, node.project)) : repo ? redact(repo) : SEM_TAREFA;
  return { tarefa, project, temporaria, repo };
}

/** O que a linha de uma sessão precisa: resumo, papel, identidade e contagens. Lista e detalhe montam a linha com ele. */
interface Sessao extends Identidade {
  node: RunSummary;
  papel: Papel;
  ferramentas: number;
  marcas: number;
  decisoes: number;
  erros: number;
}

const nomeDe = (s: Sessao) => nomeResolvido(s.node.name, s.papel, s.node.especialista, s.node.judgment?.judgeType ?? null, s.tarefa);

/** Linha de uma sessão (a da lista e a do detalhe são esta). `chamadas` são as dela, de `callDetails`. */
function linhaDe(s: Sessao, chamadas: Call[]): TraceRow {
  const { node } = s;
  return {
    id: node.id,
    name: nomeDe(s),
    papel: s.papel,
    especialista: node.especialista,
    project: s.project,
    tarefa: s.tarefa,
    semProva: s.temporaria && !s.repo ? SEM_FOLHA : null,
    model: node.model,
    effort: lastEffort(chamadas),
    temperature: temperature(node.model, node.source === "codex" ? "codex" : undefined).text,
    startedAt: node.startedAt,
    endedAt: node.endedAt,
    durationMs: duracaoDe(node.startedAt, node.endedAt),
    tokens: somaOuNull(chamadas.map((c) => tokensDe(c.tokens))),
    nanoUsd: somaOuNull(chamadas.map((c) => c.nanoUsd)),
    spans: 1 + s.ferramentas + chamadas.length + s.marcas + s.decisoes + (node.judgment ? 1 : 0),
    tools: s.ferramentas,
    errors: s.erros,
    status: node.status,
  };
}

const contaSql = (db: Db, sql: string, id: number): number => (db.raw.prepare(sql).get(id) as { n: number }).n;

/** Quem chamou a sessão (origem de spawn ou participated que chega nela), na ordem da tabela; sem filtro, como a lista. */
const chamadoresDe = (db: Db, id: number): number[] =>
  (db.raw.prepare("SELECT from_id FROM edge WHERE to_id = ? AND from_id != to_id AND kind IN ('participated', 'spawn') ORDER BY rowid").all(id) as { from_id: number }[]).map((e) => e.from_id);

/** Papel de uma sessão pela regra de `papeisDoGrafo`, lendo só a linha e as arestas que tocam nela. */
function papelDaSessao(db: Db, id: number): Papel {
  const existe = (sql: string, valor: number) => db.raw.prepare(sql).get(valor) !== undefined;
  const juiz = (x: number) =>
    existe("SELECT 1 FROM run WHERE id = ? AND role = 'judge' AND kind != 'fabrica_role'", x) || existe("SELECT 1 FROM edge WHERE to_id = ? AND kind IN ('evaluation', 'participated')", x);
  const supervisor = (x: number): boolean => {
    if ((db.raw.prepare("SELECT papel FROM run WHERE id = ?").get(x) as { papel: string | null } | undefined)?.papel === "supervisor") return true;
    if (existe("SELECT 1 FROM edge WHERE kind = 'spawn' AND to_id = ?", x)) return false;
    const delegados = db.raw.prepare("SELECT to_id FROM edge WHERE kind = 'spawn' AND from_id = ?").all(x) as { to_id: number }[];
    return delegados.some((d) => !juiz(d.to_id));
  };
  if (juiz(id)) return "juiz";
  if (supervisor(id)) return "supervisor";
  const delegantes = db.raw.prepare("SELECT from_id FROM edge WHERE kind = 'spawn' AND to_id = ?").all(id) as { from_id: number }[];
  if (!delegantes.length) return "agente";
  return delegantes.some((p) => !supervisor(p.from_id) && existe("SELECT 1 FROM edge WHERE kind = 'spawn' AND to_id = ?", p.from_id)) ? "sub-worker" : "worker";
}

/** Uma sessão lida sozinha (sem a lista): mesma identidade, papel e contagens que `listTraces` daria a ela. */
function sessaoUma(db: Db, id: number, fab: Fabrica): Sessao {
  // o resumo vem de `runDetail` (o da execução); ele lê os eventos dela, e a tabela de julgamentos e de arestas spawn
  const node = runDetail(db, id).run;
  const chamadores = chamadoresDe(db, id);
  const tarefas = new Map<number, string | null>(
    [id, ...chamadores].map((x): [number, string | null] => [x, (db.raw.prepare("SELECT task_id FROM run WHERE id = ?").get(x) as { task_id: string | null } | undefined)?.task_id ?? null]),
  );
  const folha = folhaDaSessao(id, tarefas, new Map([[id, chamadores]]), fab);
  return {
    node,
    papel: papelDaSessao(db, id),
    ...identidadeDe(node, folha, fab),
    ferramentas: contaSql(db, "SELECT COUNT(*) AS n FROM event WHERE run_id = ? AND type = 'tool_call'", id),
    marcas: contaSql(db, "SELECT COUNT(*) AS n FROM event WHERE run_id = ? AND type IN ('gate', 'context')", id),
    decisoes: contaSql(db, "SELECT COUNT(*) AS n FROM decision WHERE run_id = ?", id),
    // erro: o 1º tool_result com o mesmo ref (o mesmo critério da lista)
    erros: contaSql(
      db,
      `SELECT COUNT(*) AS n FROM event c
       WHERE c.run_id = ? AND c.type = 'tool_call' AND c.ref IS NOT NULL
         AND (SELECT r.error FROM event r WHERE +r.run_id = c.run_id AND r.type = 'tool_result' AND r.ref = c.ref ORDER BY r.id LIMIT 1) = 1`,
      id,
    ),
  };
}

/** Vínculo de pai ou filho: id, nome e papel da sessão. */
const vinculo = (db: Db, id: number, fab: Fabrica): Vinculo => {
  const s = sessaoUma(db, id, fab);
  return { id, name: nomeDe(s), papel: s.papel };
};

/** Nome de um trace, o mesmo que a lista mostra. */
export function nomeDoTrace(db: Db, id: number): string {
  return vinculo(db, id, dadosDaFabrica(db)).name;
}

/** Maior contexto de uma chamada (entrada mais leitura e escrita de cache); sem entrada em nenhuma, null. Mesma regra de `maxContext` (metrics.ts). */
function contextoMaximo(chamadas: Call[]): number | null {
  const tamanhos = chamadas.flatMap(({ tokens: t }) => (t.input === null ? [] : [t.input + (t.cacheRead ?? 0) + (t.cacheWriteShort ?? 0) + (t.cacheWriteLong ?? 0)]));
  return tamanhos.length ? tamanhos.reduce((a, b) => Math.max(a, b)) : null;
}

/** Página de um trace: a linha da sessão, as estatísticas por chamada, o pai e os filhos. Sessão sintética ou desconhecida: undefined. */
export function traceDetail(db: Db, id: number): TraceDetalhe | undefined {
  if (!db.raw.prepare("SELECT 1 FROM run WHERE id = ? AND kind != 'fabrica_role'").get(id)) return undefined;
  const fab = dadosDaFabrica(db);
  const sessao = sessaoUma(db, id, fab);
  const chamadas = callDetails(db, id);
  const soma = (campo: keyof Call["tokens"]) => somaOuNull(chamadas.map((c) => c.tokens[campo]));
  const pai = db.raw
    .prepare("SELECT e.from_id AS id FROM edge e JOIN run r ON r.id = e.from_id WHERE e.to_id = ? AND e.from_id != e.to_id AND e.kind IN ('participated', 'spawn') AND r.kind != 'fabrica_role' ORDER BY e.rowid LIMIT 1")
    .get(id) as { id: number } | undefined;
  const filhos = db.raw
    .prepare("SELECT DISTINCT e.to_id AS id FROM edge e JOIN run r ON r.id = e.to_id WHERE e.from_id = ? AND e.to_id != e.from_id AND e.kind IN ('spawn', 'participated') AND r.kind != 'fabrica_role' ORDER BY e.to_id")
    .all(id) as { id: number }[];
  return {
    trace: {
      ...linhaDe(sessao, chamadas),
      tokensBy: { input: soma("input"), output: soma("output"), cacheWriteShort: soma("cacheWriteShort"), cacheWriteLong: soma("cacheWriteLong"), cacheRead: soma("cacheRead") },
      turnos: contaSql(db, "SELECT COUNT(*) AS n FROM event WHERE run_id = ? AND type = 'message' AND name = 'user'", id),
      chamadas: chamadas.length,
      contextoMax: contextoMaximo(chamadas),
    },
    pai: pai ? vinculo(db, pai.id, fab) : null,
    filhos: filhos.map((f) => vinculo(db, f.id, fab)),
  };
}

export function listTraces(db: Db, f: TraceFilter = {}, now = new Date()): TracePage {
  // sintéticas (fabrica_role) ficam fora de tudo
  const runs = db.raw.prepare("SELECT id, role, papel, started_at FROM run WHERE kind != 'fabrica_role' ORDER BY id").all() as { id: number; role: string | null; papel: string | null; started_at: string | null }[];
  const papeis = papeisDoGrafo(db, runs);
  const periodo = f.periodo ? periodRange(f.periodo, now) : null;
  const papeisPedidos = f.papel ? new Set(f.papel.split(",").map((p) => p.trim())) : null;
  const texto = f.q?.toLowerCase();

  const ferramentas = contagem(db, "SELECT run_id, COUNT(*) AS n FROM event WHERE type = 'tool_call' GROUP BY run_id");
  const marcas = contagem(db, "SELECT run_id, COUNT(*) AS n FROM event WHERE type IN ('gate', 'context') GROUP BY run_id");
  const decisoes = contagem(db, "SELECT run_id, COUNT(*) AS n FROM decision GROUP BY run_id");
  // erro: o 1º tool_result com o mesmo ref (o mesmo critério de runSpans). O `+` tira o índice de run_id: a busca usa o de ref (B-8)
  const erros = contagem(
    db,
    `SELECT c.run_id, COUNT(*) AS n FROM event c
     WHERE c.type = 'tool_call' AND c.ref IS NOT NULL
       AND (SELECT r.error FROM event r WHERE +r.run_id = c.run_id AND r.type = 'tool_result' AND r.ref = c.ref ORDER BY r.id LIMIT 1) = 1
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
  const identidade = new Map(runs.map((r) => [r.id, identidadeDe(resumos.get(r.id)!, folhaDaSessao(r.id, tarefas, pais, fab), fab)] as const));
  const unicos = (v: (string | null)[]) => [...new Set(v.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const opcoes = {
    tarefas: unicos([...identidade.values()].map((i) => i.tarefa)),
    projetos: unicos([...identidade.values()].map((i) => (i.project === SEM_TAREFA ? null : i.project))),
    modelos: unicos(runs.flatMap((r) => resumos.get(r.id)!.models)),
  };
  const todas = runs
    // papel e período são baratos: o custo por sessão (callDetails) só para quem passa
    .filter((r) => (!f.dentro || f.dentro.has(r.id)) && (!papeisPedidos || papeisPedidos.has(papeis.get(r.id)!)) && (!periodo || inside(ms(r.started_at), periodo)))
    .map((r) => {
      const node = resumos.get(r.id)!;
      const sessao: Sessao = {
        ...identidade.get(r.id)!,
        node,
        papel: papeis.get(r.id)!,
        ferramentas: ferramentas.get(r.id) ?? 0,
        marcas: marcas.get(r.id) ?? 0,
        decisoes: decisoes.get(r.id) ?? 0,
        erros: erros.get(r.id) ?? 0,
      };
      return { row: linhaDe(sessao, callDetails(db, r.id)), models: node.models };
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
