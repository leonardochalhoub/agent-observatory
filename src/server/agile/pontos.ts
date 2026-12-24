// Aba de épicos: os pontos medidos das etapas aceitas (C.4). Sobre as unidades: XS vale 1, S vale 2; a escala é a de Fibonacci da Factory.
import type { Etapa } from "../etapas";
import { ESCALA } from "./registro";

export interface Medida {
  valor: number;
  s: number;
  xs: number;
  minutos: number;
  ajuste: "curtas" | "longas" | null;
}

/** Unidades até cada degrau da escala (1, 2, 3, 5, 8, 13, 21). */
const ATE: readonly (readonly [number, number])[] = [
  [1, 1],
  [2, 2],
  [3, 3],
  [6, 5],
  [14, 8],
  [29, 13],
];
/** Média de minutos por etapa aceita: abaixo de CURTA desce um degrau; acima de LONGA sobe um. */
const CURTA = 10;
const LONGA = 60;

/** A medida das etapas de uma tarefa. Só as aceitas contam; a média é de todas (as recusadas entram nos minutos). `null` sem etapa aceita. */
export function medida(etapas: readonly Etapa[]): Medida | null {
  const aceitas = etapas.filter((e) => e.aceita);
  if (aceitas.length === 0) return null;
  const xs = aceitas.filter((e) => e.tamanho === "XS").length;
  const s = aceitas.length - xs;
  const minutos = etapas.reduce((soma, e) => soma + e.minutos, 0) / aceitas.length;
  const base = ESCALA.indexOf(ATE.find(([ate]) => xs + 2 * s <= ate)?.[1] ?? 21);
  const passo = minutos < CURTA ? -1 : minutos > LONGA ? 1 : 0;
  const degrau = Math.min(Math.max(base + passo, 0), ESCALA.length - 1);
  return { valor: ESCALA[degrau] ?? 21, s, xs, minutos, ajuste: degrau === base ? null : passo < 0 ? "curtas" : "longas" };
}
