// F19c operacoes: a lista de operações do FinOps (uma linha por execução com chamada no período). Puro, sem banco: filtrar, ordenar, somar, opções e página.
import type { Papel } from "./papel";

/** O gasto de uma execução (ou de um modelo dela) dentro do período. `nanoUsd` nulo é custo não calculado. */
export interface Gasto {
  tokens: number | null;
  nanoUsd: number | null;
  /** chamadas sem custo calculado */
  missing: number;
  calls: number;
}

export interface Operacao extends Gasto {
  /** id da execução (run.id) */
  id: number;
  /** external_id da execução: a chave de "Por agente" na fonte */
  agente: string;
  titulo: string;
  /** a primeira chamada da execução no período */
  quando: string;
  projeto: string;
  papel: Papel;
  /** nomes técnicos dos modelos que a execução usou */
  modelos: string[];
  /** o gasto de cada modelo; só quando a execução usou dois modelos ou mais */
  porModelo?: Record<string, Gasto>;
  cobranca: string;
  /** a factory da execução: a `key` de `byFactory` (id da factory declarada, ou `SEM_FABRICA`) */
  factory: string;
}

/** Chave de "sem factory", e o nome que ela mostra. */
export const SEM_FABRICA = "sem-factory";
export const NOME_SEM_FABRICA = "Sem factory";
/** Nome de uma factory: o do `factories.yaml` sem o prefixo "Factory "; `null` se ele não foi dado (sem palpite). */
export const nomeDaFabrica = (key: string, nomes?: Map<string, string>): string | null => (key === SEM_FABRICA ? NOME_SEM_FABRICA : (nomes?.get(key) ?? null));

export interface Filtro {
  busca: string;
  projeto: string;
  papel: string;
  modelo: string;
  cobranca: string;
  /** "" (ou ausente, como no componente de hoje) são todas; senão, só as da factory com essa `key` */
  factory?: string;
  /** só as que têm custo calculado (no modelo escolhido, se houver) */
  calculado: boolean;
}

export const SEM_FILTRO: Filtro = { busca: "", projeto: "", papel: "", modelo: "", cobranca: "", factory: "", calculado: false };

export type Ordem = "recentes" | "caras" | "nome";

export const POR_PAGINA = 50;

/** Ordem fixa dos papéis nas opções; só os que aparecem entram. */
const PAPEIS: Papel[] = ["supervisor", "worker", "sub-worker", "juiz", "executor", "agente"];

/** Texto sem acento, em minúsculas e sem espaços nas pontas. */
export const norma = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
/** Momento da operação em ms de época; `NaN` se a data é ilegível. */
const instante = (o: Operacao) => Date.parse(o.quando);
/** Comparador: mais recente primeiro; no empate, o maior id. */
const maisRecente = (a: Operacao, b: Operacao) => instante(b) - instante(a) || b.id - a.id;
/** Comparador de textos na ordem do português do Brasil. */
const alfabetica = (a: string, b: string) => a.localeCompare(b, "pt-BR");

/**
 * As que passam em todos os filtros, na ordem recebida. A busca é por título e projeto, sem caixa, sem acento e sem as
 * pontas (não é regex). Com `modelo`, a linha traz o gasto daquele modelo, e `calculado` olha esse custo.
 */
export function filtra(lista: Operacao[], f: Filtro): Operacao[] {
  const busca = norma(f.busca);
  const saida: Operacao[] = [];
  for (const o of lista) {
    if (f.projeto && o.projeto !== f.projeto) continue;
    if (f.factory && o.factory !== f.factory) continue;
    if (f.papel && o.papel !== f.papel) continue;
    if (f.cobranca && o.cobranca !== f.cobranca) continue;
    if (busca && !norma(o.titulo).includes(busca) && !norma(o.projeto).includes(busca)) continue;
    let x = o;
    if (f.modelo) {
      if (!o.modelos.includes(f.modelo)) continue;
      const parte = o.porModelo?.[f.modelo];
      if (parte) x = { ...o, ...parte };
    }
    if (f.calculado && x.nanoUsd === null) continue;
    saida.push(x);
  }
  return saida;
}

/** Cópia ordenada. Custo nulo no fim das "caras". Empate: a mais recente e, por fim, o maior id. */
export function ordena(lista: Operacao[], ordem: Ordem): Operacao[] {
  /** Comparador da ordem pedida; em "caras", custo não calculado (`null`) vai para o fim. */
  const cmp = (a: Operacao, b: Operacao): number => {
    if (ordem === "recentes") return maisRecente(a, b);
    if (ordem === "nome") return alfabetica(a.titulo, b.titulo) || maisRecente(a, b);
    if (a.nanoUsd === null || b.nanoUsd === null) return (a.nanoUsd === null ? 1 : 0) - (b.nanoUsd === null ? 1 : 0) || maisRecente(a, b);
    return b.nanoUsd - a.nanoUsd || maisRecente(a, b);
  };
  return [...lista].sort(cmp);
}

/** `nanoUsd` é nulo só quando nenhuma linha tem custo; `semCusto` conta as linhas sem custo calculado. */
export function soma(lista: Operacao[]): { n: number; nanoUsd: number | null; semCusto: number } {
  let nanoUsd: number | null = null;
  let semCusto = 0;
  for (const o of lista) {
    if (o.nanoUsd === null) semCusto++;
    else nanoUsd = (nanoUsd ?? 0) + o.nanoUsd;
  }
  return { n: lista.length, nanoUsd, semCusto };
}

/**
 * Só os valores que têm ao menos uma linha: papéis na ordem fixa; o resto em ordem alfabética do português. Com `nomes`
 * (key → nome), traz também `factories`: por nome, com "sem factory" no fim. Sem `nomes`, a resposta não tem esse campo.
 */
export function opcoes(lista: Operacao[], nomes?: Map<string, string>): { projetos: string[]; papeis: Papel[]; modelos: string[]; cobrancas: string[]; factories?: { key: string; nome: string | null }[] } {
  /** Conjunto dos valores, sem repetição. */
  const com = (valores: Iterable<string>) => new Set(valores);
  const projetos = com(lista.map((o) => o.projeto));
  const papeis = com(lista.map((o) => o.papel));
  const modelos = com(lista.flatMap((o) => o.modelos));
  const cobrancas = com(lista.map((o) => o.cobranca));
  const fabricas = com(lista.map((o) => o.factory));
  return {
    projetos: [...projetos].sort(alfabetica),
    papeis: PAPEIS.filter((p) => papeis.has(p)),
    modelos: [...modelos].sort(alfabetica),
    cobrancas: [...cobrancas].sort(alfabetica),
    ...(nomes && {
      factories: [...fabricas]
        .sort((a, b) => (a === SEM_FABRICA ? 1 : 0) - (b === SEM_FABRICA ? 1 : 0) || alfabetica(nomeDaFabrica(a, nomes) ?? a, nomeDaFabrica(b, nomes) ?? b))
        .map((key) => ({ key, nome: nomeDaFabrica(key, nomes) })),
    }),
  };
}

/** Uma página de `POR_PAGINA` linhas (p começa em 0). Página fora do intervalo vai para a mais próxima; lista vazia dá de = ate = 0. */
export function pagina<T>(lista: T[], p: number): { linhas: T[]; p: number; paginas: number; de: number; ate: number } {
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const atual = Number.isFinite(p) ? Math.min(Math.max(Math.trunc(p), 0), paginas - 1) : 0;
  const inicio = atual * POR_PAGINA;
  const linhas = lista.slice(inicio, inicio + POR_PAGINA);
  return { linhas, p: atual, paginas, de: lista.length ? inicio + 1 : 0, ate: lista.length ? inicio + linhas.length : 0 };
}
