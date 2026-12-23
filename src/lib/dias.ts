// F19 finops-dia-a-dia: eixo de três marcas, rótulos, balde em curso e fatia. Funções puras.
import { bucketKey, type Bucket } from "./period";

const DEGRAUS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
const limpa = (n: number) => Number(n.toPrecision(12));

/** Topos redondos em ordem crescente, a partir de uma década abaixo de `max`. */
function topos(max: number): number[] {
  const e = Math.floor(Math.log10(max)) - 1;
  return [e, e + 1, e + 2].flatMap((d) => DEGRAUS.map((m) => limpa(m * 10 ** d)));
}

/** `[0, topo / 2, topo]`: o topo é redondo e cobre `max`. */
export function eixo3(max: number, tipo: "usd" | "contagem"): [number, number, number] {
  if (!(max > 0)) return tipo === "usd" ? [0, 0.5, 1] : [0, 1, 2];
  if (tipo === "contagem" && max <= 20) {
    const topo = Math.max(2, Math.ceil(max / 2) * 2);
    return [0, topo / 2, topo];
  }
  const cobre = (t: number) => t >= max * (1 - 1e-9) && (tipo === "usd" || Number.isInteger(t / 2));
  const topo = topos(max).find(cobre)!;
  return [0, limpa(topo / 2), topo];
}

const ESCALAS: [number, string][] = [[1e12, "tri"], [1e9, "bi"], [1e6, "mi"], [1e3, "mil"]];
const pt = (n: number, min: number, max: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: min, maximumFractionDigits: max });

/** Forma curta pt-BR com até 2 casas: "4 mil", "12,5 mi". */
export function rotuloContagem(v: number): string {
  const escala = ESCALAS.find(([f]) => Math.abs(v) >= f);
  return escala ? `${pt(v / escala[0], 0, 2)} ${escala[1]}` : pt(v, 0, 2);
}

/** US$ do eixo: 0 é "US$ 0"; 1 milhão ou mais, curto; sem casas se topo e metade são inteiros; senão 2 casas ou as necessárias. */
export function rotuloUsd(v: number, topo: number): string {
  if (v === 0) return "US$ 0";
  if (topo >= 1e6) return `US$ ${rotuloContagem(v)}`;
  if (Number.isInteger(topo) && Number.isInteger(topo / 2)) return `US$ ${pt(v, 0, 0)}`;
  return `US$ ${pt(limpa(v), 2, 20)}`;
}

export const NOME_DO_BALDE: Record<Bucket, { titulo: string; por: string; curso: string }> = {
  day: { titulo: "Dia a dia", por: "por dia", curso: "dia em curso" },
  hour: { titulo: "Hora a hora", por: "por hora", curso: "hora em curso" },
  week: { titulo: "Semana a semana", por: "por semana", curso: "semana em curso" },
};

export const emCurso = (key: string, bucket: Bucket, agora: Date) => bucketKey(agora, bucket) === key;

/** "96,5%"; "<1%" abaixo de 1; `null` sem dado ou total 0. */
export function fatia(parte: number | null, total: number | null): string | null {
  if (parte === null || total === null || total === 0) return null;
  const p = (parte / total) * 100;
  return p > 0 && p < 1 ? "<1%" : `${pt(p, 0, 1)}%`;
}
