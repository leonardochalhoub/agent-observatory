// Os textos dos indicadores da página principal (e dos cartões da folha seguinte). Puro: serve no servidor e na tela.
import type { Periodo } from "../server/dashboard";

export type { Periodo };

export interface Contagem {
  aceitas: number;
  total: number;
}

const pt = (n: number) => n.toLocaleString("pt-BR");

/** Os períodos da página, com o nome do botão e o nome curto que vai no título do cartão. */
export const PERIODOS: readonly [Periodo, string, string][] = [
  ["dia", "Hoje", "hoje"],
  ["semana", "Semana", "semana"],
  ["mes", "Mês", "mês"],
  ["6meses", "6 meses", "6 meses"],
];

/** Chave desconhecida (ou repetida, ou um nome de objeto como `__proto__`) vira Semana. */
export function lePeriodo(valor: unknown): Periodo {
  return PERIODOS.find(([chave]) => chave === valor)?.[0] ?? "semana";
}

/** Quanto mudou, em porcentagem inteira, com o que se compara. Sem base não inventa; antes 0 com agora > 0 diz "antes: 0". */
export function variacao(agora: number | null, antes: number | null, rotulo?: string): string | null {
  if (agora === null || antes === null || rotulo === undefined) return null;
  if (antes === 0 && agora === 0) return `0% sobre ${rotulo}`;
  if (antes === 0) return "antes: 0";
  const pct = Math.round(((agora - antes) / Math.abs(antes)) * 100);
  const seta = pct > 0 ? "▲ " : pct < 0 ? "▼ " : "";
  return `${seta}${pt(Math.abs(pct))}% sobre ${rotulo}`;
}

/** Porcentagem inteira de aceitas; sem etapa, nenhuma (não é zero). */
export function porcento(c: Contagem): number | null {
  return c.total === 0 ? null : Math.round((c.aceitas / c.total) * 100);
}

/** "151 de 187 etapas · ▲ 32 pontos": a diferença sai das duas porcentagens que a tela mostra. */
export function linhaDoAceite(agora: Contagem, antes: Contagem | null): string {
  if (agora.total === 0) return "nenhuma etapa no período";
  const etapas = `${pt(agora.aceitas)} de ${pt(agora.total)} ${agora.total === 1 ? "etapa" : "etapas"}`;
  const pa = antes === null ? null : porcento(antes);
  if (pa === null) return etapas;
  const d = porcento(agora)! - pa;
  if (d === 0) return `${etapas} · 0 pontos`;
  return `${etapas} · ${d > 0 ? "▲" : "▼"} ${pt(Math.abs(d))} ${Math.abs(d) === 1 ? "ponto" : "pontos"}`;
}

/** Duração curta: "45 s", "12 min", "1 h 5 min", "401 h". Arredonda antes de escolher a unidade: 59,6 s não vira "60 s". */
export function curto(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const min = Math.round(ms / 60_000);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const resto = min % 60;
  return resto === 0 ? `${pt(h)} h` : `${pt(h)} h ${resto} min`;
}

/** Há quanto tempo: "agora", "há 5 min", "há 2 h", "há 3 dias". Relógio adiantado conta como agora. */
export function ha(iso: string, agora: number): string {
  const d = agora - Date.parse(iso);
  if (d < 60_000) return "agora";
  const min = Math.floor(d / 60_000);
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const dias = Math.floor(min / 1440);
  return `há ${dias} ${dias === 1 ? "dia" : "dias"}`;
}
