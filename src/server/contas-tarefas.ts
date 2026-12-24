// Contas puras do bloco "Quanto leva e quanto custa" do FinOps: medida, tempo de trabalho e papel. Sem banco, sem arquivo.
import { papelDaPosicao, type Papel } from "../lib/papel";

/** Com `n` < 10 (`poucas`), `p90` e `media` são null: não se mostra o 9 em cada 10 de poucas tarefas. */
export interface Medida {
  tipico: number | null;
  p90: number | null;
  media: number | null;
  n: number;
  poucas: boolean;
}
const POUCAS = 10;
/** Pausa de até este tanto entre dois registros seguidos ainda é trabalho. */
const PAUSA_MS = 600_000;

/** Quantil com interpolação linear (posição `(n-1) x p`) de uma lista não vazia em ordem crescente. */
export function quantil(ordenados: number[], p: number): number {
  const posicao = (ordenados.length - 1) * p;
  const abaixo = Math.floor(posicao);
  const a = ordenados[abaixo]!;
  return a + (posicao - abaixo) * ((ordenados[abaixo + 1] ?? a) - a);
}

export function resumoDaMedida(valores: number[]): Medida {
  const v = [...valores].sort((a, b) => a - b);
  const n = v.length;
  const poucas = n < POUCAS;
  return {
    tipico: n ? quantil(v, 0.5) : null,
    p90: poucas ? null : quantil(v, 0.9),
    media: poucas ? null : v.reduce((s, x) => s + x, 0) / n,
    n,
    poucas,
  };
}

export type Trecho = [inicio: number, fim: number];

/** Os trechos de trabalho dos registros de UMA execução (instantes em ms): do primeiro ao último de cada grupo sem pausa longa. */
export function trechosDe(instantes: number[]): Trecho[] {
  const trechos: Trecho[] = [];
  for (const t of [...instantes].sort((a, b) => a - b)) {
    const ultimo = trechos.at(-1);
    if (ultimo && t - ultimo[1] <= PAUSA_MS) ultimo[1] = t;
    else trechos.push([t, t]);
  }
  return trechos;
}

/** Duração em ms da união dos trechos: o que se sobrepõe conta uma vez. */
export function duracaoUnida(trechos: Trecho[]): number {
  let total = 0;
  let coberto = -Infinity;
  for (const [a, b] of [...trechos].sort((x, y) => x[0] - y[0])) {
    if (b <= coberto) continue;
    total += b - Math.max(a, coberto);
    coberto = b;
  }
  return total;
}

export interface SessaoDoPapel {
  kind: string;
  role: string | null;
  papel: string | null;
}

/**
 * Papel de cada execução de `querem`, na ordem da conta de referência: as árvores (a de `runTree`) dos supervisores
 * despachados, depois as das raízes que nenhum spawn chama, depois as do resto. Vale o primeiro papel dado.
 */
export function papeisDasArvores(
  supervisores: number[],
  sessoes: Map<number, SessaoDoPapel>,
  arestas: { de: number; para: number; kind: string }[],
  querem: Set<number>,
): Map<number, Papel> {
  const saem = new Map<number, { de: number; para: number; kind: string }[]>();
  const chamadas = new Set<number>();
  for (const a of arestas) {
    const lista = saem.get(a.de);
    if (lista) lista.push(a);
    else saem.set(a.de, [a]);
    if (a.kind === "spawn") chamadas.add(a.para);
  }
  const ids = [...sessoes.keys()].sort((a, b) => a - b);
  const papeis = new Map<number, Papel>();
  let faltam = querem.size;
  const juiz = (id: number) => sessoes.get(id)?.role === "judge";
  for (const raiz of [...supervisores, ...ids.filter((id) => !chamadas.has(id)), ...ids]) {
    if (!faltam) break;
    // a árvore de uma raiz que já tem papel só interessa se alguém dela ainda não tem; a do resto, só a própria
    if (papeis.has(raiz) && chamadas.has(raiz)) continue;
    const nos = new Set([raiz]);
    const daArvore: { de: number; para: number; kind: string }[] = [];
    for (const id of nos)
      for (const a of saem.get(id) ?? []) {
        daArvore.push(a);
        nos.add(a.para);
      }
    const comFilhos = new Set<number>();
    const pais = new Map<number, number[]>();
    const avaliadas = new Set<number>();
    for (const a of daArvore) {
      if (a.kind === "evaluation") avaliadas.add(a.para);
      if (a.kind !== "spawn" || juiz(a.para)) continue;
      comFilhos.add(a.de);
      pais.set(a.para, [...(pais.get(a.para) ?? []), a.de]);
    }
    for (const id of nos) {
      const s = sessoes.get(id);
      if (!s || papeis.has(id)) continue;
      const de = pais.get(id);
      papeis.set(
        id,
        papelDaPosicao({
          juiz: juiz(id) || s.role === "juiz" || avaliadas.has(id),
          executor: s.kind === "fabrica_role" && s.role === "executor",
          raiz: id === raiz,
          comFilhos: comFilhos.has(id) || s.papel === "supervisor",
          pai: de ? (de.includes(raiz) ? "raiz" : "outro") : null,
          entregue: s.papel === "worker",
        }),
      );
      if (querem.has(id)) faltam--;
    }
  }
  return papeis;
}
