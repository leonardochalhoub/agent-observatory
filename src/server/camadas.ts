// Os níveis do bloco "O que entra e o que sai" da aba Tokenomics: tudo, factory, tarefa (com "Fora de tarefa"), agente (as chamadas
// de 25 em 25) e o gráfico no tempo (`camadas-tempo.ts`). Só lê o banco. Os tokens saem de uma agregação por execução no SQL
// (nunca uma linha por chamada, exceto nas chamadas de uma página). Tarefa e agente leem a conta de donas guardada por banco
// (`contaDoNivel`), e só a refazem quando o pedido não está nela ou quando passou `VELHA_MS`.
import { especialistaDoServidor } from "../lib/papel";
import type { PeriodKey } from "../lib/period";
import { periodRange } from "../lib/period";
import { nomesDoCatalogo } from "./agentes";
import { noTempo, type Balde } from "./camadas-tempo";
import type { Db } from "./db";
import { donasDe, factoryDaTarefa, SEM_FACTORY, SEM_NOME, type ContasDeDonas, type DeclaradaFactory } from "./factories";
import { calls, prices, tarefaVencedora, type Call } from "./metrics";
import { priceCall, type PriceTable } from "./pricing";
import { VELHA_MS } from "./prontas";
import { donoDasSessoes, type DonoDaSessao } from "./tarefas";
import { identidadesDasExecucoes } from "./traces";
import type { Provider, Tokens } from "./types";

export interface Soma {
  chamadas: number;
  ferramentas: number;
  /** entrada nova (input) */
  nova: number | null;
  /** escrita no cache: a curta mais a longa */
  gravada: number | null;
  /** lida do cache */
  relida: number | null;
  /** saída (output), que inclui o raciocínio */
  sai: number | null;
  raciocinio: number | null;
  /** custo de tabela, em nano-dólar; null se nenhuma chamada tem preço, ou se alguma não tem (a soma seria parcial: falta dado) */
  nanoUsd: number | null;
  /** chamadas sem preço de tabela (dado que falta, não zero) */
  semPreco: number;
}
/** Uma linha de factory, de tarefa ou de "Fora de tarefa" (níveis tudo, factory e o de uma tarefa não há): `id` é a factory, o número da tarefa ou "fora". */
export interface Linha extends Soma {
  id: number | string;
  nome: string;
}
/** Uma execução (agente) de uma tarefa ou de "Fora de tarefa". `papel` e `especialista` são `null` sem declaração. */
export interface Execucao extends Soma {
  id: number;
  nome: string;
  papel: string | null;
  especialista: string | null;
  modelos: string[];
  trace: string;
}
/** Uma chamada de um agente: uma linha de uso, com a hora, o modelo e o link ao texto na aba Traces. */
export interface Chamada extends Soma {
  id: number;
  em: string;
  modelo: string | null;
  trace: string;
}
export type Nivel = "tudo" | "factory" | "tarefa" | "agente";
export interface Caminho {
  nivel: "tudo" | "factory" | "tarefa" | "fora" | "agente";
  id: string | number;
  nome: string;
}
export interface Camadas {
  nivel: Nivel;
  caminho: Caminho[];
  total: Soma;
  linhas: (Linha | Execucao | Chamada)[];
  /** linhas do nível; no de agente, o número de chamadas */
  quantas: number;
  /** só no nível de agente: a página pedida e quantas há (de 25 em 25) */
  pagina: number | null;
  paginas: number | null;
  noTempo: Balde[];
}
export interface Pedido {
  /** Limites civis já resolvidos pela conta de Tokenomics. */
  civil?: boolean;
  periodo: PeriodKey;
  de?: string;
  ate?: string;
  factory?: string;
  camada?: string;
  pagina?: number;
  agora: Date;
}

const TUDO = "tudo";
const FORA = "fora";
const FORA_NOME = "Fora de tarefa";
const CHAMADAS_POR_PAGINA = 25;
/** Soma zerada, com os tokens e o custo ainda sem dado (`null`). */
const vazia = (): Soma => ({ chamadas: 0, ferramentas: 0, nova: null, gravada: null, relida: null, sai: null, raciocinio: null, nanoUsd: null, semPreco: 0 });
/** Soma que respeita a falta: `null` com `null` continua `null`; só zero quando nenhum lado tem número. */
const mais = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : a + b);
/** Junta duas somas; o custo fica `null` se alguma chamada não tem preço. */
function soma(a: Soma, b: Soma): Soma {
  const semPreco = a.semPreco + b.semPreco;
  return {
    chamadas: a.chamadas + b.chamadas,
    ferramentas: a.ferramentas + b.ferramentas,
    nova: mais(a.nova, b.nova),
    gravada: mais(a.gravada, b.gravada),
    relida: mais(a.relida, b.relida),
    sai: mais(a.sai, b.sai),
    raciocinio: mais(a.raciocinio, b.raciocinio),
    // uma chamada sem preço torna o custo da soma parcial: a soma sai `null`, não um número que parece completo
    nanoUsd: semPreco > 0 ? null : mais(a.nanoUsd, b.nanoUsd),
    semPreco,
  };
}
/** Entrou = o que a pessoa lê: novo, gravado e relido. Ordena as linhas do que mais entrou para o que menos entrou. */
const entrou = (s: Soma) => (s.nova ?? 0) + (s.gravada ?? 0) + (s.relida ?? 0);

/** As cinco categorias que têm preço, na ordem de `priceCall` (o raciocínio não tem preço próprio). */
type Categoria = "input" | "output" | "cacheWriteShort" | "cacheWriteLong" | "cacheRead";
const CATEGORIAS: Categoria[] = ["input", "output", "cacheWriteShort", "cacheWriteLong", "cacheRead"];

/** Tamanhos de prompt em que a tabela troca de faixa (`min_prompt_tokens` acima de zero), em ordem. */
function limitesDaTabela(tabela: PriceTable): number[] {
  return [...new Set(tabela.rows.map((r) => r.min_prompt_tokens).filter((m) => m > 0))].sort((a, b) => a - b);
}

/**
 * A taxa (nano-dólar por token) de cada categoria numa faixa de prompt, tirada do próprio `priceCall`: uma chamada sintética
 * com o prompt no início da faixa e 1.000 tokens a mais em cada categoria. `null` numa categoria: sem preço dela.
 */
function taxasDaFaixa(tabela: PriceTable, provider: Provider, model: string, speed: string | null, geo: string | null, dia: string, faixa: number, limites: number[]): Record<Categoria, number | null> {
  const prompt = faixa === 0 ? 0 : limites[faixa - 1]!;
  const at = new Date(`${dia}T00:00:00Z`);
  /** Preço em nano dólar dos tokens dados no modelo e na hora; `null` sem preço. */
  const preco = (t: Tokens) => priceCall(tabela, { provider, model, at, tokens: t, speed, geo }).nanoUsd;
  /** Chamada sintética só com o prompt da faixa lido do cache. */
  const base = (): Tokens => ({ input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: prompt, reasoning: null });
  const p0 = preco(base());
  const taxas = {} as Record<Categoria, number | null>;
  for (const k of CATEGORIAS) {
    const t = base();
    t[k] = (t[k] ?? 0) + 1000;
    const pk = preco(t);
    taxas[k] = p0 === null || pk === null ? null : (pk - p0) / 1000;
  }
  return taxas;
}

/**
 * Tokens e preço de cada execução no período (pelo instante de cada chamada, `ts` em UTC), só das execuções de `runs` quando
 * vem. Um grupo é uma execução, um modelo, um provedor, uma velocidade, um geo, um dia, uma faixa de prompt e uma forma de dado
 * (que colunas são nulas). Chamada sem contagem de tokens (registro de finalidade sem uso) não é "sem preço".
 */
function tokensPorExecucao(db: Db, de: string, ate: string, runs?: number[]): Map<number, Soma> {
  if (runs?.length === 0) return new Map();
  const tabela = prices();
  const limites = limitesDaTabela(tabela);
  // a faixa de cada chamada: quantos limites o prompt (entrada, escrita e leitura do cache) passa; só números da tabela vão ao SQL
  const faixas = limites.map((l, i) => `(coalesce(input, 0) + coalesce(cache_write_short, 0) + coalesce(cache_write_long, 0) + coalesce(cache_read, 0)) >= ${Number(l)} AS f${i}`);
  const colunasDeFaixa = limites.map((_, i) => `f${i}`);
  const filtro = runs === undefined ? "" : ` AND run_id IN (${runs.map(() => "?").join(",")})`;
  const grupos = db.raw
    .prepare(
      `SELECT run_id, provider, model, speed, geo, substr(ts, 1, 10) AS dia, purpose IS NOT NULL AS finalidade,
         input IS NULL AS n1, output IS NULL AS n2, cache_write_short IS NULL AS n3, cache_write_long IS NULL AS n4, cache_read IS NULL AS n5,
         ${faixas.map((f) => `${f}, `).join("")}count(*) AS chamadas, sum(input) AS nova, sum(output) AS sai, sum(cache_write_short) AS gc, sum(cache_write_long) AS gl,
         sum(cache_read) AS relida, sum(reasoning) AS raciocinio
       FROM usage WHERE ts >= ? AND ts < ?${filtro}
       GROUP BY run_id, provider, model, speed, geo, dia, finalidade, n1, n2, n3, n4, n5${colunasDeFaixa.map((c) => `, ${c}`).join("")}`,
    )
    .all(de, ate, ...(runs ?? [])) as (Record<string, unknown> & {
    run_id: number; provider: string; model: string | null; speed: string | null; geo: string | null; dia: string; finalidade: number;
    chamadas: number; nova: number | null; sai: number | null; gc: number | null; gl: number | null; relida: number | null; raciocinio: number | null;
  })[];

  const taxasVistas = new Map<string, Record<Categoria, number | null>>();
  const porExecucao = new Map<number, Soma>();
  for (const g of grupos) {
    const faixa = colunasDeFaixa.reduce((n, c) => n + Number(g[c] ?? 0), 0);
    const semContagem = g.finalidade === 1 && g.nova === null && g.sai === null && g.gc === null && g.gl === null && g.relida === null;
    const chave = [g.provider, g.model, g.speed, g.geo, g.dia, faixa].join("|");
    let taxas = taxasVistas.get(chave);
    if (taxas === undefined) {
      taxas = taxasDaFaixa(tabela, g.provider as Provider, g.model ?? "", g.speed, g.geo, g.dia, faixa, limites);
      taxasVistas.set(chave, taxas);
    }
    const nanoUsd = precoDoGrupo(taxas, { nova: g.nova, sai: g.sai, gc: g.gc, gl: g.gl, relida: g.relida });
    const s: Soma = {
      chamadas: g.chamadas,
      ferramentas: 0,
      nova: g.nova,
      gravada: mais(g.gc, g.gl),
      relida: g.relida,
      sai: g.sai,
      raciocinio: g.raciocinio,
      nanoUsd,
      semPreco: nanoUsd === null && !semContagem ? g.chamadas : 0,
    };
    porExecucao.set(g.run_id, soma(porExecucao.get(g.run_id) ?? vazia(), s));
  }

  // ferramentas: os usos do período de cada execução que tem chamada no período (com `runs`, pelo índice de event por execução)
  const ferramentas = db.raw
    .prepare(
      runs === undefined
        ? "SELECT run_id, count(*) AS n FROM event WHERE type = 'tool_call' AND ts >= ? AND ts < ? GROUP BY run_id"
        : `SELECT run_id, count(*) AS n FROM event WHERE run_id IN (${runs.map(() => "?").join(",")}) AND type = 'tool_call' AND ts >= ? AND ts < ? GROUP BY run_id`,
    )
    .all(...(runs ?? []), de, ate) as { run_id: number; n: number }[];
  for (const f of ferramentas) {
    const s = porExecucao.get(f.run_id);
    if (s) porExecucao.set(f.run_id, { ...s, ferramentas: s.ferramentas + Number(f.n) });
  }
  return porExecucao;
}

/** O custo de um grupo com as taxas da sua faixa: nulo se alguma categoria usada não tem preço (ou falta dado). */
function precoDoGrupo(taxas: Record<Categoria, number | null>, t: { nova: number | null; sai: number | null; gc: number | null; gl: number | null; relida: number | null }): number | null {
  const contagens: [number | null, number | null][] = [
    [t.nova, taxas.input],
    [t.sai, taxas.output],
    [t.gc, taxas.cacheWriteShort],
    [t.gl, taxas.cacheWriteLong],
    [t.relida, taxas.cacheRead],
  ];
  let nano = 0;
  for (const [tokens, taxa] of contagens) {
    // como em `priceCall`: contagem nula é dado que falta (o grupo fica sem preço); zero não cobra nada
    if (tokens === null) return null;
    if (tokens === 0) continue;
    if (taxa === null) return null;
    nano += tokens * taxa;
  }
  return Math.round(nano);
}

/** Período de `periodo`/`de`/`ate` como o FinOps: `ts` de [início, fim) no instante UTC. */
function intervaloDe(periodo: PeriodKey, agora: Date, de?: string, ate?: string) {
  const r = periodRange(periodo, agora, de && ate ? { from: de, to: ate } : undefined);
  return { de: r.from.toISOString(), ate: r.to.toISOString() };
}

/** O que o endereço (`camada`) pede. Forma que não existe: `undefined` (a rota já a recusou com 400). */
type Alvo =
  | { nivel: "tudo" }
  | { nivel: "factory"; factory: string }
  | { nivel: "fora"; factory: string }
  | { nivel: "tarefa"; numero: number }
  | { nivel: "agente"; id: number };
const ID_DE_FACTORY = "[a-z0-9]+(?:-[a-z0-9]+)*";
const ENDERECO = new RegExp(`^(?:(tudo)|f(${ID_DE_FACTORY})(\\.fora)?|t(\\d+)|a(\\d+))$`);
/** Interpreta o endereço da camada; `undefined` se não tem a forma. */
function lerAlvo(camada: string): Alvo | undefined {
  const m = ENDERECO.exec(camada);
  if (m === null) return undefined;
  const [, tudo, fabrica, fora, tarefa, agente] = m;
  if (tudo !== undefined) return { nivel: "tudo" };
  if (fabrica !== undefined) return fora !== undefined ? { nivel: "fora", factory: fabrica } : { nivel: "factory", factory: fabrica };
  if (tarefa !== undefined) return { nivel: "tarefa", numero: Number(tarefa) };
  return { nivel: "agente", id: Number(agente) };
}

/** A janela do pedido: o período já em instantes, e a factory da página (que corta tudo, como no FinOps). */
interface Janela {
  civil?: boolean;
  periodo: PeriodKey;
  de: string;
  ate: string;
  factory?: string;
}

/** Nome de uma factory como a tela mostra (sem o "Factory " da declaração); "Sem factory" para a sem dona. */
function nomeDaFactoryDe(declaradas: DeclaradaFactory[]): (id: string) => string {
  const nomes = new Map(declaradas.map((d): [string, string] => [d.id, d.nome.replace(/^Factory /, "")]));
  return (id) => (id === SEM_FACTORY ? SEM_NOME : nomes.get(id) ?? id);
}

/** Ordem das linhas de factory ou de tarefa: "Sem factory" e "Fora de tarefa" por último; o que mais entrou primeiro. */
function ordenaLinhas(lista: Linha[]): Linha[] {
  /** Diz se a linha é a de sem factory ou fora de tarefa, que vão para o fim. */
  const ultimo = (id: number | string) => id === SEM_FACTORY || id === FORA;
  return lista.sort((a, b) => Number(ultimo(a.id)) - Number(ultimo(b.id)) || entrou(b) - entrou(a) || String(a.id).localeCompare(String(b.id), "pt-BR", { numeric: true }));
}

/** Nível tudo (sem factory) e nível de uma factory: uma linha por factory, ou por tarefa e "Fora de tarefa". Como na folha 1. */
function nivelDeFactories(db: Db, j: Janela, fator: string | undefined): Camadas {
  const { dona, declaradas, tarefas } = donasDe(db);
  /** A factory da execução, ou sem factory. */
  const donaDe = (id: number) => dona.get(id) ?? SEM_FACTORY;
  const nomeDaFactory = nomeDaFactoryDe(declaradas);
  const vencedora = tarefaVencedora(tarefas);
  const titulos = new Map(tarefas.map((t): [number, string] => [t.numero, t.titulo]));
  const porExecucao = tokensPorExecucao(db, j.de, j.ate);
  // no nível de uma factory, só as dela; a factory da página corta os dois níveis
  /** Diz se a execução é do nível e da factory pedidos. */
  const noNivel = (id: number) => (fator === undefined || donaDe(id) === fator) && (j.factory === undefined || donaDe(id) === j.factory);

  const linhas = new Map<number | string, Linha>();
  /** Soma na linha do id, criando-a se falta. */
  const acumula = (id: number | string, nome: string, s: Soma) => {
    const atual = linhas.get(id);
    linhas.set(id, { id, nome, ...soma(atual ?? vazia(), s) });
  };
  for (const [id, s] of porExecucao) {
    if (!noNivel(id)) continue;
    if (fator === undefined) {
      acumula(donaDe(id), nomeDaFactory(donaDe(id)), s);
      continue;
    }
    const t = vencedora.get(id);
    if (t === undefined) acumula(FORA, FORA_NOME, s);
    else acumula(t.numero, titulos.get(t.numero) ?? String(t.numero), s);
  }

  // a linha de cada chave já soma o que tem; o total é a soma das linhas (o nível fecha com as partes)
  const lista = ordenaLinhas([...linhas.values()]);
  const total = lista.reduce((acc, l) => soma(acc, l), vazia());
  const caminho: Caminho[] = [{ nivel: "tudo", id: TUDO, nome: "Tudo" }];
  if (fator !== undefined) caminho.push({ nivel: "factory", id: fator, nome: nomeDaFactory(fator) });
  // o gráfico é do nível: tudo sem factory escolhida são todas as chamadas; senão, só as execuções deste nível
  const runs = fator === undefined && j.factory === undefined ? undefined : [...porExecucao.keys()].filter(noNivel);
  return {
    nivel: fator === undefined ? "tudo" : "factory",
    caminho,
    total,
    linhas: lista,
    quantas: lista.length,
    pagina: null,
    paginas: null,
    noTempo: noTempo(db, { periodo: j.periodo, de: j.de, ate: j.ate, runs }),
  };
}

/** A conta de donas que tarefa e agente leem: guardada por banco, e a identidade dona (`donoDasSessoes`) junto. */
interface ContaDoNivel {
  contas: ContasDeDonas;
  dono: (id: number) => DonoDaSessao;
}
const CONTA_DO_NIVEL = new WeakMap<Db, { em: number; conta: ContaDoNivel }>();

/** A conta tem o pedido? Tarefa, execução e factory precisam estar nela. */
function estaNa(c: ContasDeDonas, p: { tarefa?: number; execucao?: number; factory?: string }): boolean {
  return (
    (p.tarefa === undefined || c.tarefas.some((t) => t.numero === p.tarefa)) &&
    (p.execucao === undefined || c.dona.has(p.execucao)) &&
    (p.factory === undefined || p.factory === SEM_FACTORY || c.declaradas.some((d) => d.id === p.factory))
  );
}

/**
 * A conta de donas guardada por banco (`WeakMap` por conexão, para que bancos de teste não se misturem). Usa a última, desde que
 * o pedido esteja nela e não tenham passado `VELHA_MS` desde a conta; relógio que voltou também a refaz (idade negativa).
 */
function contaDoNivel(db: Db, pedido: { tarefa?: number; execucao?: number; factory?: string }, civil?: boolean): ContaDoNivel {
  const guardada = CONTA_DO_NIVEL.get(db);
  const idade = guardada === undefined ? NaN : Date.now() - guardada.em;
  if (!civil && guardada !== undefined && idade >= 0 && idade <= VELHA_MS && estaNa(guardada.conta.contas, pedido)) return guardada.conta;
  const conta: ContaDoNivel = { contas: donasDe(db), dono: donoDasSessoes(db, true) };
  CONTA_DO_NIVEL.set(db, { em: Date.now(), conta });
  return conta;
}

/** Execuções sintéticas (`fabrica_role`): não são agentes, não entram em nenhuma lista de execução. */
function sinteticas(db: Db): Set<number> {
  return new Set((db.raw.prepare("SELECT id FROM run WHERE kind = 'fabrica_role'").all() as { id: number }[]).map((r) => r.id));
}

/** Papel "agente" é o padrão quando nada diz o papel: vira falta de dado (`null`), como o que não foi declarado. */
const papelDeAgente = (papel: string): string | null => (papel === "agente" ? null : papel);
/** Ordem das execuções: o que mais entrou primeiro; no empate, o número da execução. */
const porEntrou = (a: Execucao, b: Execucao) => entrou(b) - entrou(a) || a.id - b.id;

/**
 * As execuções de `ids` com os números do período (só as que têm chamada nele), com a identidade da aba Traces (`identidadesDasExecucoes`).
 * Sem chamada no período, a execução não entra: o nível fica vazio, não com zero.
 */
function execucoesDoNivel(db: Db, j: Janela, ids: number[], dono: (id: number) => DonoDaSessao): Execucao[] {
  const porExecucao = tokensPorExecucao(db, j.de, j.ate, ids);
  const identidades = identidadesDasExecucoes(db, [...porExecucao.keys()], dono);
  const lista: Execucao[] = [];
  const catalogo = nomesDoCatalogo();
  for (const [id, s] of porExecucao) {
    const i = identidades.get(id);
    if (i === undefined) continue;
    lista.push({ ...s, id, nome: i.name, papel: papelDeAgente(i.papel), especialista: especialistaDoServidor(i.especialista, catalogo), modelos: i.modelos, trace: `/traces/${id}` });
  }
  return lista.sort(porEntrou);
}

/** Nível de uma tarefa (ou de "Fora de tarefa"): as execuções do nível, com a soma, e o gráfico delas. */
function montaNivelDeExecucoes(db: Db, j: Janela, nivel: "tarefa", caminho: Caminho[], execucoes: Execucao[]): Camadas {
  const total = execucoes.reduce((acc, l) => soma(acc, l), vazia());
  return {
    nivel,
    caminho,
    total,
    linhas: execucoes,
    quantas: execucoes.length,
    pagina: null,
    paginas: null,
    noTempo: noTempo(db, { periodo: j.periodo, de: j.de, ate: j.ate, runs: execucoes.map((l) => l.id) }),
  };
}

/** Nível de uma tarefa: as execuções que a dão (a do despacho mais novo, como em `tarefaVencedora`). */
function nivelDeTarefa(db: Db, j: Janela, numero: number): Camadas | undefined {
  const conta = contaDoNivel(db, { tarefa: numero }, j.civil);
  const tarefa = conta.contas.tarefas.find((t) => t.numero === numero);
  if (tarefa === undefined) return undefined;
  /** A factory da execução, ou sem factory. */
  const donaDe = (id: number) => conta.contas.dona.get(id) ?? SEM_FACTORY;
  const sem = sinteticas(db);
  const ids = [...tarefaVencedora(conta.contas.tarefas)].filter(([id, t]) => t.numero === numero && !sem.has(id) && (j.factory === undefined || donaDe(id) === j.factory)).map(([id]) => id);
  const nomeDaFactory = nomeDaFactoryDe(conta.contas.declaradas);
  const factory = factoryDaTarefa(tarefa, conta.contas.peloProjeto);
  const caminho: Caminho[] = [
    { nivel: "tudo", id: TUDO, nome: "Tudo" },
    { nivel: "factory", id: factory, nome: nomeDaFactory(factory) },
    { nivel: "tarefa", id: numero, nome: tarefa.titulo },
  ];
  return montaNivelDeExecucoes(db, j, "tarefa", caminho, execucoesDoNivel(db, j, ids, conta.dono));
}

/** Nível "Fora de tarefa" de uma factory: as execuções dela que não têm tarefa (`tarefaVencedora` não as dá). */
function nivelDeFora(db: Db, j: Janela, factory: string): Camadas {
  const conta = contaDoNivel(db, { factory }, j.civil);
  const dona = conta.contas.dona;
  const comTarefa = tarefaVencedora(conta.contas.tarefas);
  const sem = sinteticas(db);
  const ids = [...dona].filter(([id, f]) => f === factory && !comTarefa.has(id) && !sem.has(id) && (j.factory === undefined || f === j.factory)).map(([id]) => id);
  const nomeDaFactory = nomeDaFactoryDe(conta.contas.declaradas);
  const caminho: Caminho[] = [
    { nivel: "tudo", id: TUDO, nome: "Tudo" },
    { nivel: "factory", id: factory, nome: nomeDaFactory(factory) },
    { nivel: "fora", id: FORA, nome: FORA_NOME },
  ];
  return montaNivelDeExecucoes(db, j, "tarefa", caminho, execucoesDoNivel(db, j, ids, conta.dono));
}

/** Uma chamada como a linha de agente a mostra; sem preço, o custo é `null` e conta em "parcial". */
function chamadaDe(c: Call): Chamada {
  return {
    id: c.id,
    em: c.ts ?? "",
    modelo: c.model,
    trace: `/traces/${c.runId}?span=m${c.id}`,
    chamadas: 1,
    ferramentas: 0,
    nova: c.tokens.input,
    gravada: mais(c.tokens.cacheWriteShort, c.tokens.cacheWriteLong),
    relida: c.tokens.cacheRead,
    sai: c.tokens.output,
    raciocinio: c.tokens.reasoning,
    nanoUsd: c.nanoUsd,
    semPreco: c.nanoUsd === null && !c.noTokens ? 1 : 0,
  };
}

/**
 * Nível de um agente: as chamadas da execução, de 25 em 25, em ordem de hora; o total é o da execução inteira (não da página).
 * Execução que não existe, ou que é `fabrica_role`, não tem nível: `undefined`.
 */
function nivelDeAgente(db: Db, j: Janela, id: number, pagina: number): Camadas | undefined {
  const existe = db.raw.prepare("SELECT kind FROM run WHERE id = ?").get(id) as { kind: string } | undefined;
  if (existe === undefined || existe.kind === "fabrica_role") return undefined;
  const conta = contaDoNivel(db, { execucao: id }, j.civil);
  const identidade = identidadesDasExecucoes(db, [id], conta.dono).get(id);
  if (identidade === undefined) return undefined;
  const factory = conta.contas.dona.get(id) ?? SEM_FACTORY;
  if (j.factory !== undefined && factory !== j.factory) return undefined;
  const tarefa = tarefaVencedora(conta.contas.tarefas).get(id);
  const nomeDaFactory = nomeDaFactoryDe(conta.contas.declaradas);
  const caminho: Caminho[] = [
    { nivel: "tudo", id: TUDO, nome: "Tudo" },
    { nivel: "factory", id: factory, nome: nomeDaFactory(factory) },
    tarefa !== undefined ? { nivel: "tarefa", id: tarefa.numero, nome: tarefa.titulo } : { nivel: "fora", id: FORA, nome: FORA_NOME },
    { nivel: "agente", id, nome: identidade.name },
  ];
  const { n } = db.raw.prepare("SELECT count(*) AS n FROM usage WHERE run_id = ? AND ts >= ? AND ts < ?").get(id, j.de, j.ate) as { n: number };
  const chamadas = calls(db, "run_id = ? AND ts >= ? AND ts < ? ORDER BY ts, id LIMIT ? OFFSET ?", id, j.de, j.ate, CHAMADAS_POR_PAGINA, (pagina - 1) * CHAMADAS_POR_PAGINA).map(chamadaDe);
  return {
    nivel: "agente",
    caminho,
    total: tokensPorExecucao(db, j.de, j.ate, [id]).get(id) ?? vazia(),
    linhas: chamadas,
    quantas: n,
    pagina,
    paginas: Math.max(1, Math.ceil(n / CHAMADAS_POR_PAGINA)),
    noTempo: noTempo(db, { periodo: j.periodo, de: j.de, ate: j.ate, runs: [id] }),
  };
}

/**
 * O nível da aba. `camada` vem do endereço: `tudo`, `f<id>` (a factory), `f<id>.fora` (fora de tarefa dela), `t<n>` (a tarefa),
 * `a<id>` (o agente, com `pagina`). Sem `camada`, uma `factory` abre no nível dela; senão, tudo. A `factory` da página corta tudo.
 */
export function montaCamadas(db: Db, q: Pedido): Camadas | undefined {
  const { de, ate } = intervaloDe(q.civil ? "intervalo" : q.periodo, q.agora, q.de, q.ate);
  const j: Janela = { periodo: q.periodo, de, ate, factory: q.factory, civil: q.civil };
  const alvo: Alvo | undefined = q.camada !== undefined ? lerAlvo(q.camada) : q.factory !== undefined ? { nivel: "factory", factory: q.factory } : { nivel: TUDO };
  if (alvo === undefined) return undefined;
  switch (alvo.nivel) {
    case "tudo":
      return nivelDeFactories(db, j, undefined);
    case "factory":
      return nivelDeFactories(db, j, alvo.factory);
    case "fora":
      return nivelDeFora(db, j, alvo.factory);
    case "tarefa":
      return nivelDeTarefa(db, j, alvo.numero);
    case "agente":
      return nivelDeAgente(db, j, alvo.id, q.pagina ?? 1);
  }
}
