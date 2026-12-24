import { formatDuration } from "./period";

/** Duração de um passo: abaixo de 10 s, uma casa (0,1 s no mínimo); daí em diante, como o resto do painel. */
export function duracaoDoPasso(ms: number, local = "pt-BR"): string {
  if (ms >= 10_000) return formatDuration(ms);
  return `${(Math.max(ms, 100) / 1000).toLocaleString(local, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;
}
