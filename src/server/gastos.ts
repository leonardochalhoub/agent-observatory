// Gastos do primeiro nível da aba Tokenomics ("Cada centavo tem dono"): as chamadas do período, por dia, factory, papel e quem.
// Reusa o `Map` de chamadas de `montaContas` (sem consulta nova às chamadas); só lê as execuções `fabrica_role`, que ficam de fora dele.
// A chegada (read_at − ts) e a lista das últimas chamadas saem daqui também. A fatia (lado e papel) é uma só, para a conta e para a rota.
import type { Chegada, Gastos, Linha, Papel } from "../lib/gastos";
import { medidas } from "../lib/medidas";
import { especialistaDoServidor } from "../lib/papel";
import { nomesDoCatalogo } from "./agentes";
import type { Db } from "./db";
import { donasDe, SEM_FACTORY } from "./factories";
import { callsByRun, type Call } from "./metrics";
import { papeisDoGrafo, type Papel as PapelDoGrafo } from "./papeis";
import { repoOf } from "./label";
import { loadPrices, priceCall, type PriceTable } from "./pricing";
import { lerRecorte } from "./recorte";
import type { Provider } from "./types";

const HORA = 3_600_000;
const DIA = 24 * HORA;
/** São Paulo: UTC-3 fixo (sem horário de verão desde 2019). O dia começa às 03:00Z. */
const FUSO = 3 * HORA;
/** Instante (ms) em que o dia começa em São Paulo. */
const inicioDoDia = (dia: string): number => Date.parse(`${dia}T00:00:00Z`) + FUSO;

interface RunDaConta {
  id: number;
  role: string | null;
  papel: string | null;
  kind: string;
  especialista: string | null;
  cwd: string | null;
  project: string | null;
}

/** As execuções (por id) e o papel de cada uma no grafo. */
function execucoes(db: Db): { porId: Map<number, RunDaConta>; papeis: Map<number, PapelDoGrafo> } {
  const runs = db.raw.prepare("SELECT id, role, papel, kind, especialista, cwd, project FROM run").all() as unknown as RunDaConta[];
  return { porId: new Map(runs.map((r) => [r.id, r])), papeis: papeisDoGrafo(db, runs) };
}

/** Quem da execução: o nome do bot (o repositório dele) ou a especialidade. */
function quemDaExecucao(run: Pick<RunDaConta, "kind" | "especialista" | "cwd" | "project">, catalogo: ReadonlySet<string>): string | null {
  return run.kind === "bot" ? repoOf(run.cwd, run.project ?? "") : especialistaDoServidor(run.especialista, catalogo);
}

export type Lado = "dentro" | "fora";
/** O papel de tela de uma chamada: os de dentro, `bot` e `avulso` (fora de factory, que a linha da conta chama de agente). */
export type PapelDaFatia = Papel | "avulso";
export interface Fatia {
  lado: Lado;
  papel: PapelDaFatia;
  /** a factory de dentro; `null` quando está fora */
  factory: string | null;
}

/** Papel de tela dentro de factory: sub-worker é worker (quem foi delegado por quem também foi); o resto é agente. */
function papelDeTela(papel: PapelDoGrafo | undefined): Papel {
  if (papel === "juiz" || papel === "supervisor") return papel;
  if (papel === "worker" || papel === "sub-worker") return "worker";
  return "agente";
}

/**
 * Lado e papel de uma execução: a factory define o lado (ausente, `null` ou `sem-factory` é fora). Bot é `bot`, de dentro ou de fora;
 * fora de factory, o resto é `avulso`; dentro, o papel vem de `papelDeTela`. A conta e a rota usam só esta função.
 */
export function fatiaDe(run: { kind: string }, factory: string | null | undefined, papel: PapelDoGrafo | undefined): Fatia {
  const dentroDe = factory === null || factory === undefined || factory === SEM_FACTORY ? null : factory;
  const lado: Lado = dentroDe === null ? "fora" : "dentro";
  if (run.kind === "bot") return { lado, papel: "bot", factory: dentroDe };
  if (dentroDe === null) return { lado, papel: "avulso", factory: null };
  return { lado, papel: papelDeTela(papel), factory: dentroDe };
}

/**
 * Chegada: `read_at − ts`, em segundos, das chamadas com `ts` nas três horas até `agora` e `read_at` depois de `subiuEm` (o arranque),
 * e `total`, quantas chamadas há nas três horas (com ou sem tempo medido). Sem medida, `null` (mesmo com chamadas sem tempo medido).
 */
const TRES_HORAS = 3 * HORA;
/** Atraso, em segundos, entre o consumo e a leitura nas últimas três horas, só do que este processo leu; `null` sem medida. */
export function chegadaDe(db: Db, agora: Date, subiuEm: number): Chegada | null {
  const fim = agora.getTime();
  const linhas = db.raw.prepare("SELECT ts, read_at FROM usage WHERE ts >= ?1 AND ts <= ?2").all(new Date(fim - TRES_HORAS).toISOString(), new Date(fim).toISOString()) as unknown as { ts: string; read_at: string }[];
  const valores: number[] = [];
  for (const l of linhas) {
    const ts = Date.parse(l.ts);
    const lida = Date.parse(l.read_at);
    // leitura feita antes deste processo subir é de outra vez: não conta para a chegada deste servidor
    if (Number.isNaN(ts) || Number.isNaN(lida) || lida <= subiuEm) continue;
    valores.push((lida - ts) / 1000);
  }
  const medida = medidas(valores);
  return medida === null ? null : { ...medida, total: linhas.length };
}

/**
 * As linhas do primeiro nível e o instante da chamada mais nova. `chamadas` é o `Map` de `montaContas`; `dona` é a factory
 * de cada execução (sem factory, `SEM_FACTORY` ou ausente); `diaDe` é o dia de São Paulo de um instante (`diaBR`).
 */
export function gastosDaResposta(db: Db, chamadas: Map<number, Call[]>, dona: Map<number, string>, diaDe: (ms: number) => string, agora: Date, subiuEm: number): Gastos {
  const todas = new Map(chamadas);
  const fabrica = (db.raw.prepare("SELECT id FROM run WHERE kind = 'fabrica_role'").all() as unknown as { id: number }[]).map((r) => r.id);
  for (const [id, lista] of callsByRun(db, fabrica)) todas.set(id, lista);

  const { porId, papeis } = execucoes(db);
  const catalogo = nomesDoCatalogo();
  const grupos = new Map<string, Linha>();
  let corte: number | null = null;
  for (const [id, lista] of todas) {
    const run = porId.get(id);
    if (!run) continue;
    const fatia = fatiaDe(run, dona.get(id), papeis.get(id));
    // a linha da conta chama de agente o que está fora de factory e não é bot
    const papel: Papel = fatia.papel === "avulso" ? "agente" : fatia.papel;
    const quem = quemDaExecucao(run, catalogo);
    for (const c of lista) {
      const ms = c.ts === null ? NaN : Date.parse(c.ts);
      if (Number.isNaN(ms)) continue;
      const dia = diaDe(ms);
      const chave = JSON.stringify([dia, fatia.factory, papel, quem]);
      const linha = grupos.get(chave) ?? { dia, factory: fatia.factory, papel, quem, nano: 0, chamadas: 0, semPreco: 0 };
      if (c.nanoUsd !== null) linha.nano += c.nanoUsd;
      // sem preço é chamada sem preço que não é "sem tokens" (o mesmo critério de `missing` do FinOps)
      else if (!c.noTokens) linha.semPreco++;
      linha.chamadas++;
      grupos.set(chave, linha);
      corte = corte === null ? ms : Math.max(corte, ms);
    }
  }
  return { corte: corte === null ? null : new Date(corte).toISOString(), linhas: [...grupos.values()], chegada: chegadaDe(db, agora, subiuEm) };
}

// ---- a lista das últimas chamadas (`/api/tokenomics/chamadas`) ----

const LADOS: readonly Lado[] = ["dentro", "fora"];
const PAPEIS_DENTRO: readonly PapelDaFatia[] = ["supervisor", "worker", "juiz", "agente"];
const PAPEIS_FORA: readonly PapelDaFatia[] = ["bot", "avulso"];
const QUANTAS_PERMITIDAS = [5, 10];
const QUEM_MAX = 200;
const DIA_DO_PEDIDO = /^\d{4}-\d{2}-\d{2}$/;
const INSTANTE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/;

/** Um dia AAAA-MM-DD que existe no calendário (2026-02-30 não). */
function diaReal(s: string | null): s is string {
  if (s === null || !DIA_DO_PEDIDO.test(s)) return false;
  const ms = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === s;
}

/** O filtro validado de `chamadasRecentes`. Ausente é `undefined`; `quem=` vazio é `null` (sem especialidade). */
export interface Filtro {
  quantas: number;
  /** dias de São Paulo, inclusivos */
  de: string;
  ate: string;
  /** o corte em ms: a lista só tem chamada até aqui */
  corte: number;
  lado?: Lado;
  papel?: PapelDaFatia;
  factory?: string;
  quem?: string | null;
}

/**
 * Os parâmetros de `/api/tokenomics/chamadas`, validados na entrada. Obrigatórios: `de`, `ate` (dias) e `corte` (instante ISO).
 * Sem `quantas`, vale 5. Qualquer parâmetro fora da regra dá `null` (a rota responde 400), e a consulta não é feita.
 */
export function lerFiltro(url: URL): Filtro | null {
  const p = url.searchParams;
  const quantasBruto = p.get("quantas") ?? "5";
  if (!/^\d+$/.test(quantasBruto)) return null;
  const quantas = Number(quantasBruto);
  if (!QUANTAS_PERMITIDAS.includes(quantas)) return null;

  const de = p.get("de");
  const ate = p.get("ate");
  if (!diaReal(de) || !diaReal(ate) || de > ate) return null;
  const corte = p.get("corte");
  if (corte === null || !INSTANTE.test(corte)) return null;
  const corteMs = Date.parse(corte);
  if (!Number.isFinite(corteMs)) return null;

  const ladoBruto = p.get("lado");
  const lado = ladoBruto === null ? undefined : LADOS.find((x) => x === ladoBruto);
  if (ladoBruto !== null && lado === undefined) return null;

  const papelBruto = p.get("papel");
  const papel = papelBruto === null ? undefined : [...PAPEIS_DENTRO, ...PAPEIS_FORA].find((x) => x === papelBruto);
  if (papelBruto !== null && papel === undefined) return null;
  if (papel !== undefined && lado !== undefined && !(lado === "dentro" ? PAPEIS_DENTRO : PAPEIS_FORA).includes(papel)) return null;

  const factoryBruta = p.get("factory");
  let factory: string | undefined;
  if (factoryBruta !== null) {
    const alvo = lerRecorte({ factory: factoryBruta });
    if (!alvo || alvo.tipo !== "factory") return null;
    factory = alvo.id;
  }

  const quemBruto = p.get("quem");
  if (quemBruto !== null && quemBruto.length > QUEM_MAX) return null;
  const quem = quemBruto === null ? undefined : quemBruto === "" ? null : quemBruto;

  return { quantas, de, ate, corte: corteMs, lado, papel, factory, quem };
}

export interface Chamada {
  /** o id da linha de `usage`: uma chamada, uma linha */
  id: number;
  em: string;
  papel: string;
  quem: string | null;
  modelo: string | null;
  /** nano-dólar pela tabela de preços; `null` quando não há preço (a tela diz "sem preço") */
  nano: number | null;
  /** o `run_id` da chamada (a página de traces ainda não é ligada) */
  trace: number;
}

export interface Chamadas {
  chamadas: Chamada[];
  /** linhas de `usage` lidas até parar */
  olhadas: number;
  /** verdadeiro só quando parou no teto com menos chamadas que `quantas` e ainda havia linha além dele */
  parcial: boolean;
}

/** O teto de varredura por resposta, e o tamanho do lote de cada consulta até ele. */
const TETO = 2000;
const LOTE = 200;
const DO_TOPO = Number.MAX_SAFE_INTEGER;

interface LinhaDeUso {
  id: number;
  run_id: number;
  ts: string;
  provider: Provider;
  model: string | null;
  input: number | null;
  output: number | null;
  cache_write_short: number | null;
  cache_write_long: number | null;
  cache_read: number | null;
  reasoning: number | null;
  speed: string | null;
  geo: string | null;
}

/** Ordem da mais nova para a mais velha: `ts` e depois `id` (chave primária, sem empate). A página seguinte começa abaixo do último lido. */
const LISTA = `SELECT u.id, u.run_id, u.ts, u.provider, u.model, u.input, u.output, u.cache_write_short, u.cache_write_long, u.cache_read, u.reasoning, u.speed, u.geo
  FROM usage u JOIN run r ON r.id = u.run_id
  WHERE u.ts >= ?1 AND u.ts <= ?2 AND (u.ts < ?2 OR (u.ts = ?2 AND u.id < ?3))
  ORDER BY u.ts DESC, u.id DESC LIMIT ?4`;

/** Diz se a fatia e quem gastou passam pelos filtros pedidos. */
function casa(f: Filtro, fatia: Fatia, quem: string | null): boolean {
  const factoryConfere = f.factory === undefined
    || (f.factory === SEM_FACTORY ? fatia.factory === null : fatia.factory === f.factory && fatia.papel !== "bot");
  return factoryConfere && (f.lado === undefined || fatia.lado === f.lado)
    && (f.papel === undefined || fatia.papel === f.papel) && (f.quem === undefined || quem === f.quem);
}

/** O nano-dólar da linha pela tabela de preços (a mesma do FinOps); sem preço, `null`. */
function precoDe(tabela: PriceTable, l: LinhaDeUso): number | null {
  return priceCall(tabela, {
    provider: l.provider,
    model: l.model ?? "",
    at: new Date(l.ts),
    tokens: { input: l.input, output: l.output, cacheWriteShort: l.cache_write_short, cacheWriteLong: l.cache_write_long, cacheRead: l.cache_read, reasoning: l.reasoning },
    speed: l.speed,
    geo: l.geo,
  }).nanoUsd;
}

/**
 * As últimas chamadas da fatia, da mais nova para a mais velha, sem nenhuma depois do corte (nem depois de `agora`, nem fora dos dias).
 * Lê em lotes, no máximo `TETO` linhas. Filtro (lado, papel, factory e quem) só comparado em JavaScript.
 */
export function chamadasRecentes(db: Db, agora: Date, f: Filtro): Chamadas {
  const { dona } = donasDe(db);
  const { porId, papeis } = execucoes(db);
  const catalogo = nomesDoCatalogo();
  const tabela = loadPrices(process.env.OBS_PRICES || "config/prices.json");
  const inicio = new Date(inicioDoDia(f.de)).toISOString();
  // o último milissegundo do dia `ate`, de São Paulo, e o corte: o que vier antes
  const topoInicial = new Date(Math.min(f.corte, agora.getTime(), inicioDoDia(f.ate) + DIA - 1)).toISOString();
  const consulta = db.raw.prepare(LISTA);
  /** Próximas `n` linhas de consumo a partir do ponto dado, da mais nova para a mais antiga. */
  const ler = (topoTs: string, topoId: number, n: number): LinhaDeUso[] => consulta.all(inicio, topoTs, topoId, n) as unknown as LinhaDeUso[];

  const chamadas: Chamada[] = [];
  let olhadas = 0;
  let parcial = false;
  let topoTs = topoInicial;
  let topoId = DO_TOPO;
  while (chamadas.length < f.quantas) {
    if (olhadas >= TETO) {
      // no teto: parcial só se ainda há linha além dele; sem mais linha, a lista saiu completa
      parcial = ler(topoTs, topoId, 1).length > 0;
      break;
    }
    const linhas = ler(topoTs, topoId, Math.min(LOTE, TETO - olhadas));
    if (linhas.length === 0) break;
    for (const l of linhas) {
      olhadas++;
      topoTs = l.ts;
      topoId = l.id;
      const run = porId.get(l.run_id);
      if (!run) continue;
      const fatia = fatiaDe(run, dona.get(l.run_id), papeis.get(l.run_id));
      const quem = quemDaExecucao(run, catalogo);
      if (!casa(f, fatia, quem)) continue;
      chamadas.push({ id: l.id, em: l.ts, papel: fatia.papel, quem, modelo: l.model, nano: precoDe(tabela, l), trace: l.run_id });
      if (chamadas.length === f.quantas) break;
    }
  }
  return { chamadas, olhadas, parcial };
}
