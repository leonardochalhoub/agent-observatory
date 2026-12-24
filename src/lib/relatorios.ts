// Contas dos seis relatórios da aba Agile (SPEC_F87). Puras: servem na tela e no servidor, sem banco e sem arquivo.
// Cada conta é a de `tests/fixtures/agile-relatorios/contas.mjs`, traduzida sem mudar número.
// O dia é o de Brasília: meia-noite e chave vêm de `period.ts` (`periodRange`, `bucketKey`), sem hora fixa e sem passo de 24 h.
// A regra do "9 em 10" é a do FinOps (`quantil` em `src/server/contas-tarefas.ts`), copiada e não importada.
// Quem chama filtra as canceladas (coluna null): aqui não há filtro de cancelada.
import type { Historia as HistoriaDaArvore } from "../server/agile/arvore";
import { bucketKey, periodRange } from "./period";

export type Passagem = readonly [de: number, ate: number | null, estado: "planejada" | "andamento" | "esperando" | "concluida" | "cancelada"];
export type Passagens = Readonly<Record<string, readonly Passagem[]>>;

type Historia = Pick<HistoriaDaArvore, "numero" | "epico" | "coluna" | "pontos" | "terminadaEm">;
type Situacao = "concluida" | "andamento" | "esperando" | "planejada";
type Contagem = Record<Situacao, number>;

const DIA = 864e5;
const HORA = 36e5;
const TAMANHOS = [1, 2, 3, 5, 8, 13, 21] as const;

/** Meia-noite de São Paulo do dia de `ms` (calendário de `period.ts`). */
const inicioDoDia = (ms: number): number => periodRange("dia", new Date(ms)).from.getTime();
/** Meia-noite do dia de Brasília seguinte ao que começa em `f`. 25 h sempre caem nesse dia, com dia de 23, 24 ou 25 h. */
const diaSeguinte = (f: number): number => inicioDoDia(f + 25 * HORA);
const chaveDoDia = (ms: number): string => bucketKey(new Date(ms), "day");

/** Menor valor de uma lista não vazia (quem chama checa o vazio antes). */
const minimo = (v: readonly number[]): number => v.reduce((m, x) => Math.min(m, x), Infinity);

/** Mediana; lista vazia dá 0, nunca NaN. Média dos dois do meio com número par. */
export function mediana(v: readonly number[]): number {
  if (!v.length) return 0;
  const o = [...v].sort((a, b) => a - b), m = o.length >> 1;
  return o.length % 2 ? o[m]! : (o[m - 1]! + o[m]!) / 2;
}

/** O 9 em 10: interpola na posição (n − 1) × 0,9, arredonda ao milissegundo; com menos de dez não há número. */
export function noveEmDez(v: readonly number[]): number | null {
  if (v.length < 10) return null;
  const o = [...v].sort((a, b) => a - b), i = (o.length - 1) * 0.9, a = Math.floor(i);
  return Math.round(o[a]! + (o[a + 1]! - o[a]!) * (i - a));
}

const pedida = (p: readonly Passagem[] | undefined): number | null => p?.[0]?.[0] ?? null;
const estadoEm = (p: readonly Passagem[], x: number): Passagem[2] | null =>
  p.find(([de, ate]) => x >= de && (ate === null || x < ate))?.[2] ?? null;
/** Hora do fim da pronta; `null` se não tem, ou se a data não se lê. */
function fimDe(h: Historia): number | null {
  if (h.terminadaEm === null) return null;
  const t = Date.parse(h.terminadaEm);
  return Number.isNaN(t) ? null : t;
}
const pontosDe = (h: Historia): number => h.pontos?.valor ?? 0;
const somaPontos = (hs: readonly Historia[]): number => hs.reduce((s, h) => s + pontosDe(h), 0);
/** O número do épico (`EP-7` → 7), para desempate. */
const numeroDo = (chave: string): number => Number(/(\d+)$/.exec(chave)?.[1] ?? 0);

/** 1. Histórias em cada situação: 97 instantes do primeiro pedido até agora, e a tabela (agora e o fim de cada dia). */
export function porSituacao(
  historias: readonly Historia[],
  passagens: Passagens,
  agora: number,
): { inicio: number | null; amostras: Contagem[]; dias: ({ dia: string | null } & Contagem)[] } {
  const pedidas = historias.flatMap((h) => {
    const p = passagens[h.numero] ?? [];
    const de = pedida(p);
    return de === null ? [] : [{ p, de }];
  });
  if (!pedidas.length) return { inicio: null, amostras: [], dias: [] };
  const inicio = minimo(pedidas.map((x) => x.de));
  const ps = pedidas.map((x) => x.p);
  const em = (x: number): Contagem => {
    const r: Contagem = { concluida: 0, andamento: 0, esperando: 0, planejada: 0 };
    for (const p of ps) {
      const s = estadoEm(p, x);
      if (s !== null && s !== "cancelada") r[s]++;
    }
    return r;
  };
  const amostras = Array.from({ length: 97 }, (_, k) => em(k === 96 ? agora : inicio + ((agora - inicio) * k) / 96));
  const dias: ({ dia: string | null } & Contagem)[] = [{ dia: null, ...em(agora) }];
  for (let f = inicioDoDia(agora); f > inicio; f = inicioDoDia(f - 1)) dias.push({ dia: chaveDoDia(f - 1), ...em(f - 1) });
  return { inicio, amostras, dias };
}

/** 2. Histórias e pontos entregues em cada um dos últimos 31 dias (menos, se o primeiro pedido é mais novo). A mediana não conta hoje. */
export function porDia(
  historias: readonly Historia[],
  passagens: Passagens,
  agora: number,
): { dias: { dia: string; historias: number; pontos: number }[]; mediana: number } {
  const pedidos = historias.flatMap((h) => {
    const de = pedida(passagens[h.numero]);
    return de === null ? [] : [de];
  });
  if (!pedidos.length) return { dias: [], mediana: 0 };
  const hoje = inicioDoDia(agora);
  let corte = hoje;
  for (let i = 0; i < 30; i++) corte = inicioDoDia(corte - 1);
  const ini = Math.max(inicioDoDia(minimo(pedidos)), corte);
  const entregas = historias.flatMap((h) => {
    const f = fimDe(h);
    return h.coluna === "concluida" && f !== null ? [{ f, pontos: pontosDe(h) }] : [];
  });
  const dias: { dia: string; historias: number; pontos: number }[] = [];
  for (let a = ini; a <= hoje; a = diaSeguinte(a)) {
    const b = diaSeguinte(a);
    const no = entregas.filter((x) => x.f >= a && x.f < b);
    dias.push({ dia: chaveDoDia(a), historias: no.length, pontos: no.reduce((s, x) => s + x.pontos, 0) });
  }
  return { dias, mediana: mediana((dias.length > 1 ? dias.slice(0, -1) : dias).map((d) => d.historias)) };
}

/** 3. Mediana do custo das prontas de cada tamanho (só custo maior que zero); tamanho sem nenhuma conta não aparece. */
export function porTamanho(
  historias: readonly Historia[],
  custos: Readonly<Record<string, number>>,
): { pontos: number; n: number; mediana: number }[] {
  return TAMANHOS.flatMap((pontos) => {
    const v = historias.flatMap((h) => {
      if (h.coluna !== "concluida" || h.pontos?.valor !== pontos) return [];
      const c = custos[h.numero];
      return c !== undefined && c > 0 ? [c] : [];
    });
    return v.length ? [{ pontos, n: v.length, mediana: mediana(v) }] : [];
  });
}

/** 4. Do pedido ao fim: quantas, mediana, nove em dez e as faixas (até 1 h, até 1 dia, mais). `null` sem nenhuma pronta. */
export function doPedidoAoFim(
  historias: readonly Historia[],
  passagens: Passagens,
): { n: number; mediana: number; noveEmDez: number | null; faixas: [number, number, number] } | null {
  const v = historias.flatMap((h) => {
    const de = pedida(passagens[h.numero]);
    const ate = fimDe(h);
    if (h.coluna !== "concluida" || de === null || ate === null || ate - de < 0) return [];
    return [ate - de];
  });
  if (!v.length) return null;
  return {
    n: v.length,
    mediana: mediana(v),
    noveEmDez: noveEmDez(v),
    faixas: [v.filter((x) => x <= HORA).length, v.filter((x) => x > HORA && x <= DIA).length, v.filter((x) => x > DIA).length],
  };
}

/** 5. As abertas por idade desde o pedido (até 1, 3 e 7 dias, e mais) e as cinco mais antigas. Idade negativa cai na primeira faixa. */
export function abertas(
  historias: readonly Historia[],
  passagens: Passagens,
  agora: number,
): { n: number; faixas: [number, number, number, number]; velhas: { numero: number; idade: number }[] } {
  const v = historias.flatMap((h) => {
    const de = pedida(passagens[h.numero]);
    return h.coluna !== "concluida" && de !== null ? [{ numero: h.numero, idade: agora - de }] : [];
  });
  const d = (x: { idade: number }) => x.idade / DIA;
  return {
    n: v.length,
    faixas: [
      v.filter((x) => d(x) <= 1).length,
      v.filter((x) => d(x) > 1 && d(x) <= 3).length,
      v.filter((x) => d(x) > 3 && d(x) <= 7).length,
      v.filter((x) => d(x) > 7).length,
    ],
    velhas: [...v].sort((a, b) => b.idade - a.idade || a.numero - b.numero).slice(0, 5),
  };
}

/** 6. Onde está o que falta: os oito épicos com mais pontos abertos (`falta` maior que zero). */
export function oQueFalta(
  historias: readonly Historia[],
  epicos: readonly { chave: string }[],
): { epico: string; total: number; falta: number }[] {
  return epicos
    .map((e) => {
      const l = historias.filter((h) => h.epico === e.chave);
      const total = somaPontos(l);
      return { epico: e.chave, total, falta: total - somaPontos(l.filter((h) => h.coluna === "concluida")) };
    })
    .filter((x) => x.falta > 0)
    .sort((a, b) => b.falta - a.falta || numeroDo(a.epico) - numeroDo(b.epico))
    .slice(0, 8);
}

/** A grade do eixo: o passo é 1, 2, 5 ou 10 vezes uma potência de dez, com no máximo `n` linhas; o topo é o primeiro múltiplo do passo que cobre `max`. */
export function grade(max: number, n: number): { passo: number; topo: number } {
  const alvo = Number.isFinite(max) && max > 1 ? max : 1;
  const b = alvo / Math.max(1, n);
  const e = 10 ** Math.floor(Math.log10(b));
  const passo = Math.max(1, [1, 2, 5, 10].map((x) => x * e).find((x) => x >= b) ?? 10 * e);
  return { passo, topo: Math.max(passo, Math.ceil(alvo / passo) * passo) };
}
