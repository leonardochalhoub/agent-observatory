import type { ListedRun, Metric } from "@/server/metrics";
import { formatDateTime, formatDuration } from "@/lib/period";

export const NO_DATA = "sem dado";
/** Título é uma linha: o resto do prompt fica no detalhe. */
export const firstLine = (s: string) => s.split("\n", 1)[0]!;

/** US$ sem sinal; `v` >= 0. 2 casas; entre 0 e 1 centavo, 2 algarismos significativos (mín. 2 casas). */
export const dolar = (v: number) => {
  const pequeno = v > 0 && v < 0.01;
  return `US$ ${(pequeno ? Number(v.toPrecision(2)) : v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: pequeno ? 20 : 2 })}`;
};
export const signed = (v: number) => (v < 0 ? "−" : "+") + dolar(Math.abs(v));

export function usd(nano: number | null, missing = 0): string {
  if (nano === null) return NO_DATA;
  return `≈ ${dolar(nano / 1e9)}${missing ? ` parcial (${missing} sem dado)` : ""}`;
}
export const int = (n: number | null) => (n === null ? NO_DATA : n.toLocaleString("pt-BR"));
export const dateTime = (iso: string | null) => (iso ? formatDateTime(new Date(iso)) : NO_DATA);
/** "dd/mm hh:mm": o `dateTime` sem o ano e sem os segundos, no mesmo fuso. */
export function dataCurta(iso: string | null): string {
  if (!iso) return NO_DATA;
  const completa = dateTime(iso);
  return `${completa.slice(0, 5)} ${completa.slice(11, 16)}`;
}
export const duration = (ms: number | null) => (ms === null ? NO_DATA : formatDuration(ms));
/** "2026-12-20" vira "20/12": o dia do grupo, sem mudar o fuso (ele já vem calculado). */
export const diaCurto = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8)}/${iso.slice(5, 7)}` : NO_DATA);

export const LABELS: Record<string, string> = {
  usd: "Equivalente em API",
  input: "Entrada",
  output: "Saída",
  cache_write: "Escrita de cache",
  cache_write_short: "Escrita de cache de 5 min",
  cache_write_long: "Escrita de cache de 1 h",
  cache_read: "Leitura de cache",
  reasoning: "Raciocínio (incluído na saída)",
  total: "Total de tokens",
  calls: "Chamadas",
  agents: "Agentes",
  inicio: "Início",
  fim: "Fim",
  duracao: "Duração",
};

export const STATUS: Record<string, string> = { done: "concluído", failed: "falhou", running: "em andamento", idle: "inativo", unknown: "desconhecido" };
export const SOURCE: Record<string, string> = { "claude-code": "Claude", codex: "Codex", orca: "Orca", fabrica: "Fábrica" };

/** Modelo no cartão: `claude-haiku-5-5` vira `Haiku 5.5`; o que não é `claude-<nome>-<n>-<n>` segue como veio. */
export function modeloCurto(modelo: string | null): string | null {
  const m = /^claude-([a-z]+)-(\d+)-(\d+)$/.exec(modelo ?? "");
  return m ? `${m[1]!.charAt(0).toUpperCase()}${m[1]!.slice(1)} ${m[2]}.${m[3]}` : modelo;
}

/** Papel no cartão: o que a execução faz na fábrica; fora da fábrica, a fonte (Claude, Codex). */
function papel(r: Pick<ListedRun, "kind" | "role" | "workers" | "source" | "solto">): string {
  if (r.role === "judge") return "juiz";
  if (r.role === "executor" || r.solto) return "executor da fábrica";
  if (r.role === "supervisor" || r.workers > 0) return "supervisor";
  return SOURCE[r.source] ?? r.source;
}

/**
 * Subtítulo do cartão: projeto · papel · modelo, e o motivo do solto no fim. Sem modelo, sem a 3ª parte.
 * Bot (F10b): o repositório `bot <nome>` sai (o "bot" não se repete), o papel vem sem prefixo e, sem modelo, a fonte fecha.
 */
export const subtitulo = (r: Pick<ListedRun, "repo" | "kind" | "role" | "workers" | "source" | "model" | "solto">) =>
  r.kind === "bot"
    ? [r.repo.startsWith("bot ") ? null : r.repo, r.role, modeloCurto(r.model) ?? SOURCE[r.source] ?? r.source, r.solto].filter(Boolean).join(" · ")
    : [r.repo, papel(r), modeloCurto(r.model), r.solto].filter(Boolean).join(" · ");

const NAO_RODOU = "ainda não rodou";

/** Texto de um campo de uma Metric. `running`: a execução ainda não tem fim. `naoRodou`: nó sem sessão, nunca 0 nem "sem dado". */
export function value(m: Metric, field: string, running = false, naoRodou = false): string {
  if (naoRodou) return NAO_RODOU;
  const t = m.tokens;
  switch (field) {
    case "usd": return usd(m.nanoUsd, m.missing);
    case "input": return int(t.input);
    case "output": return int(t.output);
    case "cache_write": return int(t.cacheWriteShort === null && t.cacheWriteLong === null ? null : (t.cacheWriteShort ?? 0) + (t.cacheWriteLong ?? 0));
    case "cache_write_short": return int(t.cacheWriteShort);
    case "cache_write_long": return int(t.cacheWriteLong);
    case "cache_read": return int(t.cacheRead);
    case "reasoning": return int(t.reasoning);
    case "total": return int(t.total);
    case "calls": return int(m.calls);
    case "agents": return int(m.agents);
    case "inicio": return dateTime(m.startedAt);
    case "fim": return running ? "em andamento" : dateTime(m.endedAt);
    case "duracao": return duration(m.durationMs);
    default: return NO_DATA;
  }
}
