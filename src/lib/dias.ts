// F19 finops-dia-a-dia: eixo de três marcas, rótulos, balde em curso e fatia. Funções puras.
import { type Chave, localAtual } from "./idioma";
import { curto, porcento } from "./numero";
import { bucketKey, type Bucket } from "./period";

const DEGRAUS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
/** Arredonda a 12 dígitos significativos, para tirar o ruído de ponto flutuante. */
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
  /** O topo alcança `max` (tolerância relativa de 1e-9) e, em contagem, tem metade inteira. */
  const cobre = (t: number) => t >= max * (1 - 1e-9) && (tipo === "usd" || Number.isInteger(t / 2));
  const topo = topos(max).find(cobre)!;
  return [0, limpa(topo / 2), topo];
}

/** Número no idioma atual, com o milhar do idioma (em espanhol, só de 5 dígitos em diante) e de `min` a `max` casas decimais. */
const casas = (n: number, min: number, max: number) => n.toLocaleString(localAtual(), { useGrouping: "auto", minimumFractionDigits: min, maximumFractionDigits: max });

/** US$ do eixo: 0 é "US$ 0"; 1 milhão ou mais, curto; sem casas se topo e metade são inteiros; senão 2 casas ou as necessárias. */
export function rotuloUsd(v: number, topo: number): string {
  if (v === 0) return `US$ ${casas(0, 0, 0)}`;
  if (topo >= 1e6) return `US$ ${curto(v)}`;
  if (Number.isInteger(topo) && Number.isInteger(topo / 2)) return `US$ ${casas(v, 0, 0)}`;
  return `US$ ${casas(limpa(v), 2, 20)}`;
}

/** As frases inteiras de cada balde: são chaves da tabela, quem mostra chama `t`. */
export const NOME_DO_BALDE: Record<Bucket, { titulo: Chave; usd: Chave; chamadas: Chave; tokens: Chave; curso: Chave }> = {
  day: { titulo: "Dia a dia", usd: "Equivalente em API por dia", chamadas: "Chamadas por dia", tokens: "Tokens novos por dia", curso: "Hachurado = dia em curso" },
  hour: { titulo: "Hora a hora", usd: "Equivalente em API por hora", chamadas: "Chamadas por hora", tokens: "Tokens novos por hora", curso: "Hachurado = hora em curso" },
  week: { titulo: "Semana a semana", usd: "Equivalente em API por semana", chamadas: "Chamadas por semana", tokens: "Tokens novos por semana", curso: "Hachurado = semana em curso" },
};

/** O balde (dia, hora ou semana) da chave é o que contém `agora`. */
export const emCurso = (key: string, bucket: Bucket, agora: Date) => bucketKey(agora, bucket) === key;

/** "96,5%" na escrita do idioma; "<1%" abaixo de 1; `null` sem dado ou total 0. */
export function fatia(parte: number | null, total: number | null): string | null {
  if (parte === null || total === null || total === 0) return null;
  const p = (parte / total) * 100;
  return p > 0 && p < 1 ? `<${porcento(1)}` : porcento(p);
}
