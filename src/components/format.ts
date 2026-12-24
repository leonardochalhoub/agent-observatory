import type { ListedRun, Metric } from "@/server/metrics";
import { datas, localAtual, t, traduz, type Chave } from "@/lib/idioma";
import { formatDateTime, formatDuration } from "@/lib/period";

// NO_DATA e as tabelas abaixo guardam o texto em português, que é a chave da tabela de idiomas; quem mostra chama `t`.
export const NO_DATA: Chave = "sem dado";
/** Título é uma linha: o resto do prompt fica no detalhe. */
export const firstLine = (s: string) => s.split("\n", 1)[0]!;

/** US$ sem sinal; `v` >= 0. 2 casas; entre 0 e 1 centavo, 2 algarismos significativos (mín. 2 casas). */
export const dolar = (v: number) => {
  const pequeno = v > 0 && v < 0.01;
  return `US$ ${(pequeno ? Number(v.toPrecision(2)) : v).toLocaleString(localAtual(), { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: pequeno ? 20 : 2 })}`;
};
export const signed = (v: number) => (v < 0 ? "−" : "+") + dolar(Math.abs(v));

export function usd(nano: number | null, missing = 0): string {
  if (nano === null) return t(NO_DATA);
  return `≈ ${dolar(nano / 1e9)}${missing ? ` ${t("parcial ({n} sem dado)", { n: missing })}` : ""}`;
}
export const int = (n: number | null) => (n === null ? t(NO_DATA) : n.toLocaleString(localAtual(), { useGrouping: "always" }));
/** Contagem com a palavra do número: "1 WORKER", "1.234 WORKERS". A frase inteira fica na tabela (`{n}` é o único lugar). */
export const contagem = (n: number, um: Chave, varios: Chave) => t(n === 1 ? um : varios, { n: int(n) });
export const dateTime = (iso: string | null) => (iso ? datas(formatDateTime(new Date(iso))) : t(NO_DATA));
/** "dd/mm hh:mm": o `dateTime` sem o ano e sem os segundos, no mesmo fuso. */
export function dataCurta(iso: string | null): string {
  if (!iso) return t(NO_DATA);
  const completa = formatDateTime(new Date(iso));
  return datas(`${completa.slice(0, 5)} ${completa.slice(11, 16)}`);
}
export const duration = (ms: number | null) => (ms === null ? t(NO_DATA) : formatDuration(ms, localAtual()));
/** Tempo de trabalho em minutos: "38 min"; a partir de 60, horas com uma casa ("1,0 h"). */
export function duracaoTarefa(min: number | null): string {
  if (min === null) return t(NO_DATA);
  if (min > 0 && min < 1) return t("menos de 1 min");
  if (Math.round(min) < 60) return `${int(Math.round(min))}\u00a0min`;
  return `${(min / 60).toLocaleString(localAtual(), { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: "always" })}\u00a0h`;
}
export { porcento } from "@/lib/numero";
/** "2026-12-20" vira "20/12": o dia do grupo, sem mudar o fuso (ele já vem calculado). */
export const diaCurto = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? datas(`${iso.slice(8)}/${iso.slice(5, 7)}`) : t(NO_DATA));

export const LABELS: Record<string, Chave> = {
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

export const STATUS: Record<string, Chave> = { done: "concluído", failed: "falhou", running: "em andamento", idle: "inativo", unknown: "desconhecido" };
/** Nome da fonte no cartão. "Factory" é o nome do produto: fica igual nos três idiomas (como Claude, Codex e Orca). */
export const SOURCE: Record<string, string> = { "claude-code": "Claude", codex: "Codex", orca: "Orca", fabrica: "Factory" };

/** Modelo no cartão: `claude-haiku-5-5` vira `Haiku 5.5`; o que não é `claude-<nome>-<n>-<n>` segue como veio. */
export function modeloCurto(modelo: string | null): string | null {
  const m = /^claude-([a-z]+)-(\d+)-(\d+)$/.exec(modelo ?? "");
  return m ? `${m[1]!.charAt(0).toUpperCase()}${m[1]!.slice(1)} ${m[2]}.${m[3]}` : modelo;
}

/** Papel no cartão: o que a execução faz na fábrica (WORKER, SUPERVISOR, JUIZ, nas três línguas); fora da fábrica, a fonte (Claude, Codex). */
function papel(r: Pick<ListedRun, "kind" | "role" | "workers" | "source" | "solto">): string {
  if (r.role === "judge") return t("JUIZ");
  if (r.role === "executor" || r.solto) return t("WORKER");
  if (r.role === "supervisor" || r.workers > 0) return t("SUPERVISOR");
  return traduz(SOURCE[r.source] ?? r.source);
}

/** Um pedaço do subtítulo: o modelo vai em negrito na tela; o motivo do solto vem cru e a tela o traduz. */
export type Pedaco = { texto: string; tipo?: "modelo" | "motivo" };

/**
 * Subtítulo do cartão em pedaços: projeto · papel · modelo, e o motivo do solto no fim. Sem modelo, sem a 3ª parte.
 * Bot (F10b): o repositório `bot <nome>` sai (o "bot" não se repete), o papel vem sem prefixo e, sem modelo, a fonte fecha.
 */
export function subtituloPartes(r: Pick<ListedRun, "repo" | "kind" | "role" | "workers" | "source" | "model" | "solto">): Pedaco[] {
  const modelo = modeloCurto(r.model);
  const parteModelo: Pedaco | null = modelo ? { texto: modelo, tipo: "modelo" } : null;
  const motivo: Pedaco | null = r.solto ? { texto: r.solto, tipo: "motivo" } : null;
  const pedacos: (Pedaco | null)[] =
    r.kind === "bot"
      ? [r.repo.startsWith("bot ") ? null : { texto: r.repo }, r.role ? { texto: r.role } : null, parteModelo ?? { texto: SOURCE[r.source] ?? r.source }, motivo]
      : [{ texto: r.repo }, { texto: papel(r) }, parteModelo, motivo];
  return pedacos.filter((p): p is Pedaco => p !== null && p.texto !== "");
}

/** O subtítulo inteiro, em texto (o `title` e a busca). */
export const subtitulo = (r: Pick<ListedRun, "repo" | "kind" | "role" | "workers" | "source" | "model" | "solto">) =>
  subtituloPartes(r).map((p) => p.texto).join(" · ");

const NAO_RODOU: Chave = "ainda não rodou";

/** Texto de um campo de uma Metric. `running`: a execução ainda não tem fim. `naoRodou`: nó sem sessão, nunca 0 nem "sem dado". */
export function value(m: Metric, field: string, running = false, naoRodou = false): string {
  if (naoRodou) return t(NAO_RODOU);
  const tk = m.tokens;
  switch (field) {
    case "usd": return usd(m.nanoUsd, m.missing);
    case "input": return int(tk.input);
    case "output": return int(tk.output);
    case "cache_write": return int(tk.cacheWriteShort === null && tk.cacheWriteLong === null ? null : (tk.cacheWriteShort ?? 0) + (tk.cacheWriteLong ?? 0));
    case "cache_write_short": return int(tk.cacheWriteShort);
    case "cache_write_long": return int(tk.cacheWriteLong);
    case "cache_read": return int(tk.cacheRead);
    case "reasoning": return int(tk.reasoning);
    case "total": return int(tk.total);
    case "calls": return int(m.calls);
    case "agents": return int(m.agents);
    case "inicio": return dateTime(m.startedAt);
    case "fim": return running ? t("em andamento") : dateTime(m.endedAt);
    case "duracao": return duration(m.durationMs);
    default: return t(NO_DATA);
  }
}
