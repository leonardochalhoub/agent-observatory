// Bloco "O que entra e o que sai" da aba Tokenomics (T-20261222-camadas-primeiro): tokens por factory e por tarefa.
// Só lê o banco. Os tokens saem de uma agregação por execução, modelo, dia e faixa de prompt no SQL (nunca uma linha por chamada).
// O preço segue `priceCall`: como a faixa de preço depende do tamanho do prompt de cada chamada, o grupo é separado por faixa,
// e a taxa de cada token sai de `priceCall` em chamadas sintéticas dessa faixa (a conta é linear dentro da faixa).
import type { PeriodKey } from "../lib/period";
import { periodRange } from "../lib/period";
import type { Db } from "./db";
import { donasDe, SEM_FACTORY, SEM_NOME } from "./factories";
import { prices, tarefaVencedora } from "./metrics";
import { priceCall, type PriceTable } from "./pricing";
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
  /** custo de tabela, em nano-dólar; null se nenhuma chamada tem preço */
  nanoUsd: number | null;
  /** chamadas sem preço de tabela (dado que falta, não zero) */
  semPreco: number;
}
export interface Linha extends Soma {
  id: number | string;
  nome: string;
}
export interface Camadas {
  nivel: "tudo" | "factory";
  caminho: { nivel: "tudo" | "factory"; id: string; nome: string }[];
  total: Soma;
  linhas: Linha[];
  quantas: number;
}

const TUDO = "tudo";
const FORA = "fora";
const vazia = (): Soma => ({ chamadas: 0, ferramentas: 0, nova: null, gravada: null, relida: null, sai: null, raciocinio: null, nanoUsd: null, semPreco: 0 });
/** Soma que respeita a falta: `null` com `null` continua `null`; só zero quando nenhum lado tem número. */
const mais = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : a + b);
function soma(a: Soma, b: Soma): Soma {
  return {
    chamadas: a.chamadas + b.chamadas,
    ferramentas: a.ferramentas + b.ferramentas,
    nova: mais(a.nova, b.nova),
    gravada: mais(a.gravada, b.gravada),
    relida: mais(a.relida, b.relida),
    sai: mais(a.sai, b.sai),
    raciocinio: mais(a.raciocinio, b.raciocinio),
    nanoUsd: mais(a.nanoUsd, b.nanoUsd),
    semPreco: a.semPreco + b.semPreco,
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
  const preco = (t: Tokens) => priceCall(tabela, { provider, model, at, tokens: t, speed, geo }).nanoUsd;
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
 * Tokens e preço de cada execução no período (pelo instante de cada chamada, `ts` em UTC).
 * Um grupo é uma execução, um modelo, um provedor, uma velocidade, um geo, um dia, uma faixa de prompt e uma forma de dado
 * (que colunas são nulas). Chamada sem contagem de tokens (registro de finalidade sem uso) não é "sem preço".
 */
function tokensPorExecucao(db: Db, de: string, ate: string): Map<number, Soma> {
  const tabela = prices();
  const limites = limitesDaTabela(tabela);
  // a faixa de cada chamada: quantos limites o prompt (entrada, escrita e leitura do cache) passa; só números da tabela vão ao SQL
  const faixas = limites.map((l, i) => `(coalesce(input, 0) + coalesce(cache_write_short, 0) + coalesce(cache_write_long, 0) + coalesce(cache_read, 0)) >= ${Number(l)} AS f${i}`);
  const colunasDeFaixa = limites.map((_, i) => `f${i}`);
  const grupos = db.raw
    .prepare(
      `SELECT run_id, provider, model, speed, geo, substr(ts, 1, 10) AS dia, purpose IS NOT NULL AS finalidade,
         input IS NULL AS n1, output IS NULL AS n2, cache_write_short IS NULL AS n3, cache_write_long IS NULL AS n4, cache_read IS NULL AS n5,
         ${faixas.map((f) => `${f}, `).join("")}count(*) AS chamadas, sum(input) AS nova, sum(output) AS sai, sum(cache_write_short) AS gc, sum(cache_write_long) AS gl,
         sum(cache_read) AS relida, sum(reasoning) AS raciocinio
       FROM usage WHERE ts >= ? AND ts < ?
       GROUP BY run_id, provider, model, speed, geo, dia, finalidade, n1, n2, n3, n4, n5${colunasDeFaixa.map((c) => `, ${c}`).join("")}`,
    )
    .all(de, ate) as (Record<string, unknown> & {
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

  // ferramentas: os usos do período de cada execução que tem chamada no período
  const ferramentas = db.raw.prepare("SELECT run_id, count(*) AS n FROM event WHERE type = 'tool_call' AND ts >= ? AND ts < ? GROUP BY run_id").all(de, ate) as { run_id: number; n: number }[];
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

/**
 * O nível da aba. `camada` vem do endereço: `tudo`, ou `f<id>` (a factory). Sem `camada`, uma `factory` abre no nível dela;
 * senão, tudo. A `factory` (a da página) corta tudo, como o FinOps: no nível tudo, só ela aparece.
 * Linhas por total de entrada, do maior ao menor; "Sem factory" e "Fora de tarefa" ficam por último.
 */
export function montaCamadas(db: Db, q: { periodo: PeriodKey; de?: string; ate?: string; factory?: string; camada?: string; agora: Date }): Camadas {
  const { de, ate } = intervaloDe(q.periodo, q.agora, q.de, q.ate);
  const fatorDaCamada = q.camada === undefined ? q.factory : q.camada.startsWith("f") ? q.camada.slice(1) : undefined;
  const nivel = fatorDaCamada === undefined ? "tudo" : "factory";

  const { dona, declaradas, tarefas } = donasDe(db);
  const donaDe = (id: number) => dona.get(id) ?? SEM_FACTORY;
  const nomes = new Map(declaradas.map((d): [string, string] => [d.id, d.nome.replace(/^Factory /, "")]));
  const nomeDaFactory = (id: string) => (id === SEM_FACTORY ? SEM_NOME : nomes.get(id) ?? id);
  const vencedora = tarefaVencedora(tarefas);
  const titulos = new Map(tarefas.map((t): [number, string] => [t.numero, t.titulo]));
  const porExecucao = tokensPorExecucao(db, de, ate);

  const linhas = new Map<number | string, Linha>();
  const acumula = (id: number | string, nome: string, s: Soma) => {
    const atual = linhas.get(id);
    linhas.set(id, { id, nome, ...soma(atual ?? vazia(), s) });
  };

  if (nivel === "tudo") {
    for (const [id, s] of porExecucao) {
      const f = donaDe(id);
      if (q.factory !== undefined && f !== q.factory) continue;
      acumula(f, nomeDaFactory(f), s);
    }
  } else {
    // o nível da factory: uma linha por tarefa e "Fora de tarefa"; a página (`factory`) não pode mudar a factory que se abre
    for (const [id, s] of porExecucao) {
      if (donaDe(id) !== fatorDaCamada || (q.factory !== undefined && q.factory !== fatorDaCamada)) continue;
      const t = vencedora.get(id);
      if (t === undefined) acumula(FORA, "Fora de tarefa", s);
      else acumula(t.numero, titulos.get(t.numero) ?? String(t.numero), s);
    }
  }

  // a linha de cada chave já soma o que tem; o total é a soma das linhas (o nível fecha com as partes)
  const lista = [...linhas.values()];
  const ultimo = (id: number | string) => id === SEM_FACTORY || id === FORA;
  lista.sort((a, b) => Number(ultimo(a.id)) - Number(ultimo(b.id)) || entrou(b) - entrou(a) || String(a.id).localeCompare(String(b.id), "pt-BR", { numeric: true }));
  const total = lista.reduce((acc, l) => soma(acc, l), vazia());

  const caminho: Camadas["caminho"] = [{ nivel: "tudo", id: TUDO, nome: "Tudo" }];
  if (nivel === "factory") caminho.push({ nivel: "factory", id: fatorDaCamada!, nome: nomeDaFactory(fatorDaCamada!) });
  return { nivel, caminho, total, linhas: lista, quantas: lista.length };
}
