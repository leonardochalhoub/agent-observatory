// Lista de traces (aba Traces): uma linha por sessão de agente, com filtros, ordem, página e totais do recorte.
// Detalhe de uma sessão (`traceDetail`, /traces/<id>): a mesma linha, montada só com o que a sessão lê, mais pai, filhos e tokens por tipo.
// Contagens de eventos: uma consulta com GROUP BY run_id cada. Resumos (nome, modelo, estado, julgamento) de todas as sessões numa passada (runSummaries); por sessão só callDetails (tokens, custo, effort).
import { NOME_DO_PAPEL, type Abertura } from "../lib/papel";
import { periodRange, type PeriodKey } from "../lib/period";
import { temperature } from "../lib/temperature";
import type { Db } from "./db";
import { factoryDasExecucoes, lerDeclaracao } from "./factories";
import { repoOf } from "./label";
import { callDetails, callsByRun, contaPorFactory, dadosDaFabrica, lastEffort, resumoDasExecucoes, runSummaries, type Call, type Node, type RunSummary } from "./metrics";
import { papeisDoGrafo, type Papel } from "./papeis";
import { redact } from "./redact";
import { chamadoresDe, donoDasSessoes, tarefasDoOrca, type DonoDaSessao } from "./tarefas";
import type { Tokens } from "./types";

export type { Papel };

type Fabrica = ReturnType<typeof dadosDaFabrica>;

export const SORT_KEYS = ["inicio", "duracao", "tokens", "custo", "spans", "ferramentas", "erros", "nome"] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export interface TraceRow {
  id: number;
  name: string;
  papel: Papel;
  especialista: string | null;
  /** sessão que ainda não disse a especialidade: "abrindo", ou o aviso depois de 2 min; null nas demais */
  abertura: Abertura | null;
  project: string;
  /** tarefa do dono (o item do Orca, a mesma do caminho no topo); sem ela, o título da folha; null sem as duas */
  tarefa: string | null;
  /** número da tarefa do dono; título de folha ou sem tarefa: null */
  tarefaNumero: number | null;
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
  /** os dias (aaaa-mm-dd, de São Paulo, os dois incluídos) quando `periodo` é `intervalo` */
  intervalo?: { from: string; to: string };
  erro?: boolean;
  /** texto, sem maiúsculas, em nome, projeto e tarefa (já resolvidos) */
  q?: string;
  sort?: SortKey;
  dir?: "asc" | "desc";
  limit?: number;
  offset?: number;
}

/** Linha da tabela pronta: a da lista, mais o que só os filtros usam. */
export interface LinhaDaTabela extends TraceRow {
  /** todos os modelos da sessão */
  modelos: string[];
  /** números das tarefas do Orca cujas execuções têm a sessão */
  tarefas: number[];
  factory: string | null;
}

/** A parte cara da lista, sem filtro. Só tipos que passam por JSON: ela viaja como texto entre as linhas. */
export interface TabelaDeTraces {
  total: number;
  opcoes: TracePage["opcoes"];
  linhas: LinhaDaTabela[];
}

/** O filtro da lista, mais os recortes que a tabela responde sem banco. */
export interface FiltroDaPagina extends TraceFilter {
  tarefaNumero?: number;
  factory?: string;
}

/** Instante ISO em ms; ausente ou inválido, null. */
const ms =(ts: string | null): number | null => {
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

// chave de ordem por coluna; null vai ao fim
const CHAVES: Record<SortKey, (r: TraceRow) => number | string | null> = {
  /** Chave de ordem: início em ms. */
  inicio: (r) => ms(r.startedAt),
  /** Chave de ordem: duração em ms. */
  duracao: (r) => r.durationMs,
  /** Chave de ordem: total de tokens. */
  tokens: (r) => r.tokens,
  /** Chave de ordem: custo em nano dólar. */
  custo: (r) => r.nanoUsd,
  /** Chave de ordem: número de spans. */
  spans: (r) => r.spans,
  /** Chave de ordem: número de ferramentas. */
  ferramentas: (r) => r.tools,
  /** Chave de ordem: número de erros. */
  erros: (r) => r.errors,
  /** Chave de ordem: nome. */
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
const SEM_TIPO = `${NOME_DO_PAPEL.juiz} (tipo não registrado)`;
// nomes que só dizem o papel: a tarefa e o especialista é que os tornam legíveis
const GENERICOS = new Set(["judge", "agente", "agent", "worker", "executor", "supervisor", "sub-worker", "subworker"]);
// pasta temporária: cópia de executor (cvg-wt-), de juiz (cvg-judge-) ou de ferramenta (tmp…). A ingestão grava a pasta crua
// ("-tmp-cvg-wt-x": barra e ponto viram hífen, com um hífen na frente), por isso `-cvg-…-` também conta
const TEMPORARIA = /^-?(tmp|cvg-judge-|cvg-wt-)|-cvg-(judge|wt)-/;
// número final e ciclo (-cN, -d) da tentativa: são da mesma folha
const PROCESSO = /-\d+$/;
const CICLO = /-(c\d+|d)$/;

/** Vazio ou só o papel, sem caixa. */
function generico(nome: string): boolean {
  const n = nome.trim().toLowerCase();
  return n === "" || GENERICOS.has(n);
}

/** JUIZ pelo tipo do julgamento: "JUIZ " na frente do tipo, sem repetir o "juiz" que ele já traz; sem tipo, a lacuna explícita. */
function nomeDoJuiz(tipo: string | null): string {
  const t = tipo?.trim();
  if (!t) return SEM_TIPO;
  return `${NOME_DO_PAPEL.juiz} ${t.replace(/^juiz\b\s*/i, "")}`.trim();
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
  return `${especialista?.split(":").pop()?.trim() || NOME_DO_PAPEL[papel]} · ${alvo}`;
}

/** Tarefa, título da folha, projeto e repositório de uma sessão. `repo` é o da folha, ou o da execução que chamou uma pasta de cópia. */
interface Identidade {
  /** a tarefa do dono; sem ela, o título da folha; null sem as duas */
  tarefa: string | null;
  tarefaNumero: number | null;
  /** o título da folha da fábrica (o nome do agente usa este); null sem folha */
  folha: string | null;
  project: string;
  /** pasta de cópia (cvg-wt-, tmp…) */
  temporaria: boolean;
  repo: string | null;
}

/** Pasta de uma execução como a lista a lê (redigida, como `runSummaries`); sem a execução, `undefined`. */
function pastaDaExecucao(db: Db, id: number): { cwd: string | null; project: string } | undefined {
  const r = db.raw.prepare("SELECT project, cwd FROM run WHERE id = ?").get(id) as { project: string; cwd: string | null } | undefined;
  return r && { cwd: r.cwd && redact(r.cwd), project: redact(r.project) };
}

/**
 * Identidade de uma sessão. A tarefa é a do dono e, sem ela, a da folha. O projeto é o nome curto de `repoOf`, nunca a pasta crua.
 * Pasta de cópia sem folha: o projeto é o da execução que a chamou (se ela não for cópia também); sem as duas, o motivo fica.
 */
function identidadeDe(node: RunSummary, folha: string | null, fab: Fabrica, dono: DonoDaSessao, execucao: { cwd: string | null; project: string } | undefined): Identidade {
  const folhaTitulo = folha ? redact(fab.titulos.get(folha) ?? folha) : null;
  const temporaria = TEMPORARIA.test(node.project);
  const repoDaFolha = folha ? fab.projetos.get(folha) || null : null;
  const repo = repoDaFolha ?? (temporaria && execucao && !TEMPORARIA.test(execucao.project) ? repoOf(execucao.cwd, execucao.project) : null);
  const project = !temporaria ? redact(repoOf(node.cwd, node.project)) : repo ? redact(repo) : SEM_TAREFA;
  return { tarefa: dono.tarefa ? redact(dono.tarefa.titulo) : folhaTitulo, tarefaNumero: dono.tarefa?.numero ?? null, folha: folhaTitulo, project, temporaria, repo };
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

/**
 * O nome do agente segue a etapa (a folha); sem ela, a tarefa do dono. Sem nome próprio (a execução só tem o id da sessão, que o
 * resumo põe no lugar do nome), conta como genérico: a pessoa lê "especialista · tarefa", não o id.
 */
const nomeDe = (s: Sessao) => nomeResolvido(s.node.name === redact(s.node.externalId) ? "" : s.node.name, s.papel, s.node.especialista, s.node.judgment?.judgeType ?? null, s.folha ?? s.tarefa);

/** Linha de uma sessão (a da lista e a do detalhe são esta). `chamadas` são as dela, de `callDetails`. */
function linhaDe(s: Sessao, chamadas: Call[]): TraceRow {
  const { node } = s;
  return {
    id: node.id,
    name: nomeDe(s),
    papel: s.papel,
    especialista: node.especialista,
    abertura: node.abertura,
    project: s.project,
    tarefa: s.tarefa,
    tarefaNumero: s.tarefaNumero,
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

/** Contagem `n` devolvida pela consulta para a execução. */
const contaSql = (db: Db, sql: string, id: number): number => (db.raw.prepare(sql).get(id) as { n: number }).n;

/** Papel de uma sessão pela regra de `papeisDoGrafo`, lendo só a linha e as arestas que tocam nela. */
function papelDaSessao(db: Db, id: number): Papel {
  /** Diz se a consulta acha alguma linha com o valor. */
  const existe = (sql: string, valor: number) => db.raw.prepare(sql).get(valor) !== undefined;
  /** Diz se a execução é juiz, pelo papel ou por aresta de avaliação. */
  const juiz = (x: number) =>
    existe("SELECT 1 FROM run WHERE id = ? AND role = 'judge' AND kind != 'fabrica_role'", x) || existe("SELECT 1 FROM edge WHERE to_id = ? AND kind IN ('evaluation', 'participated')", x);
  /** Diz se a execução é supervisor: papel gravado, ou raiz que delegou a quem não é juiz. */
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
function sessaoUma(db: Db, id: number, fab: Fabrica, node: RunSummary, donoDe: (id: number) => DonoDaSessao): Sessao {
  const chamadores = chamadoresDe(db, id);
  const tarefas = new Map<number, string | null>(
    [id, ...chamadores].map((x): [number, string | null] => [x, (db.raw.prepare("SELECT task_id FROM run WHERE id = ?").get(x) as { task_id: string | null } | undefined)?.task_id ?? null]),
  );
  const folha = folhaDaSessao(id, tarefas, new Map([[id, chamadores]]), fab);
  const dono = donoDe(id);
  return {
    node,
    papel: papelDaSessao(db, id),
    ...identidadeDe(node, folha, fab, dono, pastaDaExecucao(db, dono.execucao)),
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

/**
 * As sessões pedidas com uma leitura só dos resumos (sem os eventos de cada uma) e um só dono: a página de um trace monta a
 * própria, a do pai e a de cada filho, e reler tudo por sessão custava o tempo vezes o número delas.
 */
function sessoes(db: Db, ids: number[], fab: Fabrica): Sessao[] {
  const resumos = resumoDasExecucoes(db, ids);
  const donoDe = donoDasSessoes(db);
  return ids.map((id) => sessaoUma(db, id, fab, resumos.get(id)!, donoDe));
}

/** Vínculo de pai ou filho: id, nome e papel da sessão. */
const vinculo = (s: Sessao): Vinculo => ({ id: s.node.id, name: nomeDe(s), papel: s.papel });

/** Nome de um trace, o mesmo que a lista mostra. */
export function nomeDoTrace(db: Db, id: number): string {
  return vinculo(sessoes(db, [id], dadosDaFabrica(db))[0]!).name;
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
  const chamadas = callDetails(db, id);
  /** Soma dos tokens de um tipo nas chamadas; sem nenhum dado, null. */
  const soma = (campo: keyof Call["tokens"]) => somaOuNull(chamadas.map((c) => c.tokens[campo]));
  const pai = db.raw
    .prepare("SELECT e.from_id AS id FROM edge e JOIN run r ON r.id = e.from_id WHERE e.to_id = ? AND e.from_id != e.to_id AND e.kind IN ('participated', 'spawn') AND r.kind != 'fabrica_role' ORDER BY e.rowid LIMIT 1")
    .get(id) as { id: number } | undefined;
  const filhos = db.raw
    .prepare("SELECT DISTINCT e.to_id AS id FROM edge e JOIN run r ON r.id = e.to_id WHERE e.from_id = ? AND e.to_id != e.from_id AND e.kind IN ('spawn', 'participated') AND r.kind != 'fabrica_role' ORDER BY e.to_id")
    .all(id) as { id: number }[];
  const [sessao, ...parentes] = sessoes(db, [id, ...(pai ? [pai.id] : []), ...filhos.map((f) => f.id)], fab);
  return {
    trace: {
      ...linhaDe(sessao!, chamadas),
      tokensBy: { input: soma("input"), output: soma("output"), cacheWriteShort: soma("cacheWriteShort"), cacheWriteLong: soma("cacheWriteLong"), cacheRead: soma("cacheRead") },
      turnos: contaSql(db, "SELECT COUNT(*) AS n FROM event WHERE run_id = ? AND type = 'message' AND name = 'user'", id),
      chamadas: chamadas.length,
      contextoMax: contextoMaximo(chamadas),
    },
    pai: pai ? vinculo(parentes[0]!) : null,
    filhos: parentes.slice(pai ? 1 : 0).map(vinculo),
  };
}

/** A parte cara da lista: uma linha por sessão, sem filtro nenhum. Sem `recortes`, tarefas e factory ficam vazios e não são lidos. */
export function tabelaDeTraces(db: Db, recortes = true): TabelaDeTraces {
  // sintéticas (fabrica_role) ficam fora de tudo
  const runs = db.raw.prepare("SELECT id, role, papel, started_at FROM run WHERE kind != 'fabrica_role' ORDER BY id").all() as { id: number; role: string | null; papel: string | null; started_at: string | null }[];
  const papeis = papeisDoGrafo(db, runs);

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
  // tarefa (a do dono) e projeto resolvidos de todas as sessões: opções e filtros; o dono sai de uma leitura só
  const donoDe = donoDasSessoes(db, true);
  const identidade = new Map(
    runs.map((r): [number, Identidade] => {
      const dono = donoDe(r.id);
      return [r.id, identidadeDe(resumos.get(r.id)!, folhaDaSessao(r.id, tarefas, pais, fab), fab, dono, resumos.get(dono.execucao))];
    }),
  );
  /** Textos distintos e não vazios, em ordem alfabética de português. */
  const unicos = (v: (string | null)[]) => [...new Set(v.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const opcoes = {
    tarefas: unicos([...identidade.values()].map((i) => i.tarefa)),
    projetos: unicos([...identidade.values()].map((i) => (i.project === SEM_TAREFA ? null : i.project))),
    modelos: unicos(runs.flatMap((r) => resumos.get(r.id)!.models)),
  };
  // recortes por tarefa e por factory: resolvidos aqui, uma vez, para a página não ler o banco
  const tarefasDe = new Map<number, number[]>();
  if (recortes) for (const t of tarefasDoOrca(db)) for (const id of t.execucoes) tarefasDe.set(id, [...(tarefasDe.get(id) ?? []), t.numero]);
  const factoryDe = recortes ? factoryDasExecucoes(db, lerDeclaracao().declaradas) : null;

  const chamadas = callsByRun(db, runs.map((r) => r.id));
  const linhas = runs.map((r): LinhaDaTabela => {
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
    return { ...linhaDe(sessao, chamadas.get(r.id) ?? []), modelos: node.models, tarefas: tarefasDe.get(r.id) ?? [], factory: factoryDe?.get(r.id) ?? null };
  });

  return { total: runs.length, opcoes, linhas };
}

/** Nome, papel, especialidade e modelos de uma execução, como a aba Traces os mostra. */
export interface IdentidadeDaExecucao {
  name: string;
  papel: Papel;
  /** o especialista como vem da fonte (com `:` quando tem); quem quiser só o último trecho corta aqui */
  especialista: string | null;
  modelos: string[];
}

/**
 * Identidade de cada execução pedida, igual à da `tabelaDeTraces`, mas em lote: uma leitura de tarefas, de arestas e de papéis
 * para todas, e o resumo só delas (com o das donas, que a identidade lê). Nenhuma leitura por execução (`sessaoUma` e
 * `nomeDoTrace` leem os eventos de cada uma). Sem `dono`, lê o de `donoDasSessoes(db, true)`. Execução que não existe, ou que é
 * `fabrica_role`, não entra no mapa.
 */
export function identidadesDasExecucoes(db: Db, ids: number[], dono: (id: number) => DonoDaSessao = donoDasSessoes(db, true)): Map<number, IdentidadeDaExecucao> {
  if (ids.length === 0) return new Map();
  const fab = dadosDaFabrica(db);
  const tarefas = new Map((db.raw.prepare("SELECT id, task_id FROM run").all() as { id: number; task_id: string | null }[]).map((r): [number, string | null] => [r.id, r.task_id]));
  const pais = new Map<number, number[]>();
  for (const e of db.raw.prepare("SELECT from_id, to_id FROM edge WHERE kind IN ('participated', 'spawn')").all() as { from_id: number; to_id: number }[])
    pais.set(e.to_id, [...(pais.get(e.to_id) ?? []), e.from_id]);
  // o mesmo conjunto da tabela: sem `fabrica_role`, porque o papel de quem tem pai depende do grafo inteiro
  const runs = db.raw.prepare("SELECT id, role, papel FROM run WHERE kind != 'fabrica_role' ORDER BY id").all() as { id: number; role: string | null; papel: string | null }[];
  const papeis = papeisDoGrafo(db, runs);
  const donos = ids.map((id) => dono(id));
  const resumos = resumoDasExecucoes(db, [...new Set([...ids, ...donos.map((d) => d.execucao)])]);
  const saida = new Map<number, IdentidadeDaExecucao>();
  for (const [i, id] of ids.entries()) {
    const node = resumos.get(id);
    const papel = papeis.get(id);
    if (node === undefined || papel === undefined) continue;
    const identidade = identidadeDe(node, folhaDaSessao(id, tarefas, pais, fab), fab, donos[i]!, resumos.get(donos[i]!.execucao));
    const name = nomeDe({ ...identidade, node, papel, ferramentas: 0, marcas: 0, decisoes: 0, erros: 0 });
    saida.set(id, { name, papel, especialista: node.especialista, modelos: node.models });
  }
  return saida;
}

/** As linhas da tabela que passam no filtro, na ordem dela. Pura. */
export function filtraLinhas(tabela: TabelaDeTraces, f: FiltroDaPagina = {}, now = new Date()): LinhaDaTabela[] {
  const periodo = f.periodo ? periodRange(f.periodo, now, f.intervalo) : null;
  const papeisPedidos = f.papel ? new Set(f.papel.split(",").map((p) => p.trim())) : null;
  const texto = f.q?.toLowerCase();

  return tabela.linhas.filter(
      (l) =>
        (!f.dentro || f.dentro.has(l.id)) &&
        (f.tarefaNumero === undefined || l.tarefas.includes(f.tarefaNumero)) &&
        (!f.factory || l.factory === f.factory) &&
        (!papeisPedidos || papeisPedidos.has(l.papel)) &&
        (!periodo || inside(ms(l.startedAt), periodo)) &&
        (!f.tarefa || l.tarefa === f.tarefa) &&
        (!f.projeto || l.project === f.projeto) &&
        (!f.modelo || l.modelos.includes(f.modelo)) &&
        (!f.estado || l.status === f.estado) &&
        (!f.erro || l.errors > 0) &&
        (!texto || l.name.toLowerCase().includes(texto) || l.project.toLowerCase().includes(texto) || (l.tarefa ?? "").toLowerCase().includes(texto)),
  );
}

/** Quantas dessas linhas há em cada factory (a da linha, já resolvida na tabela). */
export function porFactoryDas(linhas: LinhaDaTabela[], declaradas: { id: string }[]): Record<string, number> {
  return contaPorFactory(declaradas, linhas.map((l) => l.factory));
}

/** A parte barata, sem banco: filtra, soma, ordena e corta. Não altera a tabela. */
export function paginaDeTraces(tabela: TabelaDeTraces, f: FiltroDaPagina = {}, now = new Date()): TracePage {
  // as linhas saem sem os três campos que só os filtros usam
  const filtradas = filtraLinhas(tabela, f, now).map(({ modelos: _modelos, tarefas: _tarefas, factory: _factory, ...linha }): TraceRow => linha);

  const chave = CHAVES[f.sort ?? "inicio"];
  const desc = (f.dir ?? "desc") === "desc";
  const ordenadas = filtradas.sort((a, b) => ordem(a, b, chave, desc));
  const offset = f.offset ?? 0;
  return { total: tabela.total, count: filtradas.length, rows: ordenadas.slice(offset, offset + (f.limit ?? 30)), stats: totais(filtradas), opcoes: tabela.opcoes };
}

/** Página de traces filtrada e ordenada, lendo o banco sem os recortes de tarefa e factory. */
export function listTraces(db: Db, f: TraceFilter = {}, now = new Date()): TracePage {
  return paginaDeTraces(tabelaDeTraces(db, false), f, now);
}

/** Instante dentro do período: `to` é exclusivo; sem instante, fora. */
function inside(t: number | null, { from, to }: { from: Date; to: Date }): boolean {
  return t !== null && t >= from.getTime() && t < to.getTime();
}
