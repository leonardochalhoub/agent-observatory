import type { ListedRun, Metric } from "@/server/metrics";
import { datas, localAtual, t, TEXTOS, traduz, type Chave } from "@/lib/idioma";
import { formatDateTime, formatDuration } from "@/lib/period";
import tokenomics from "../i18n/tokenomics.json";

// src/lib/idioma.ts não soma tokenomics.json (fora do contrato desta folha): soma aqui, que a barra já importa, para `t` achar.
Object.assign(TEXTOS, tokenomics);
export type ChaveTk = Chave | keyof typeof tokenomics;
/** `t` com as chaves da aba Tokenomics. */
export const tk = (chave: ChaveTk, valores?: Record<string, string | number>) => t(chave as Chave, valores);

// `traduz` monta as formas quando idioma.ts carrega, antes da soma acima: as frases prontas da aba precisam das delas.
const FORMAS_TK = (Object.keys(tokenomics) as ChaveTk[])
  .filter((chave) => chave.includes("{"))
  .map((chave) => {
    const partes = chave.split(/\{\w+\}/);
    const re = new RegExp(`^${partes.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.+?)")}$`);
    return { chave, re, fixo: partes.join("").length };
  })
  .sort((a, b) => b.fixo - a.fixo);
/** `traduz` para o texto pronto da aba: casa a forma de mais texto fixo e traduz também o que está em cada lugar. */
export function traduzTk(texto: string): string {
  for (const { chave, re } of FORMAS_TK) {
    const m = re.exec(texto);
    if (!m) continue;
    const nomes = [...chave.matchAll(/\{(\w+)\}/g)].map((x) => x[1]!);
    return tk(chave, Object.fromEntries(nomes.map((n, i) => [n, traduzTk(m[i + 1]!)])));
  }
  // número solto vem em português ("3,0"): sai no formato do idioma
  return /^\d+,\d$/.test(texto) ? numero(Number(texto.replace(",", ".")), 1) : traduz(texto);
}

const finito = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
export const numero = (v: number | null | undefined, casas = 0) =>
  finito(v) ? v.toLocaleString(localAtual(), { useGrouping: "always", minimumFractionDigits: casas, maximumFractionDigits: casas }) : t(NO_DATA);
export const horas = (h: number | null | undefined) => (finito(h) ? `${numero(h, 1)} h` : t(NO_DATA));
/** Horas de pessoa: sem casa decimal. */
export const horasDePessoa = (h: number | null | undefined) => (!finito(h) ? t(NO_DATA) : h > 0 && h < 1 ? tk("menos de 1 h") : `${numero(h)} h`);
export const vezes = (v: number | null | undefined) => (finito(v) ? `${numero(v, v < 10 ? 1 : 0)}×` : t(NO_DATA));
export function minutos(m: number | null | undefined): string {
  if (!finito(m)) return t(NO_DATA);
  if (m === 0) return tk("nenhum");
  if (m < 1) return tk("menos de 1 min");
  if (m <= 90) return tk("{n} min", { n: numero(m) });
  if (m > 2880) return tk("{n} dias", { n: numero(m / 1440, 1) });
  const r = Math.round(m);
  return `${numero(Math.floor(r / 60))} h${r % 60 ? ` ${String(r % 60).padStart(2, "0")}` : ""}`;
}
export const minutosDeHoras = (h: number | null | undefined) => minutos(finito(h) ? h * 60 : null);
/** A hora (0 a 23) de um instante no fuso de São Paulo: é conta, não texto de tela. */
export const horaDeSP = (instante: string) => Number(new Date(instante).toLocaleString("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", hourCycle: "h23" }));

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
/** O preço com quatro casas ("US$ 0,0500"); abaixo de um décimo de milésimo, as casas que faltam ("US$ 0,00022"). */
export function precoDe(nano: number): string {
  const v = nano / 1e9;
  const loc = localAtual();
  const texto =
    v >= 0.0001 || v === 0
      ? v.toLocaleString(loc, { minimumFractionDigits: 4, maximumFractionDigits: 4 })
      : Number(v.toPrecision(2)).toLocaleString(loc, { minimumFractionDigits: 4, maximumFractionDigits: 20 });
  return `US$ ${texto}`;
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
/** "dd/mm/aaaa hh:mm": a `dataCurta` com o ano. */
export function dataComAno(iso: string): string {
  const completa = formatDateTime(new Date(iso));
  return datas(`${completa.slice(0, 10)} ${completa.slice(11, 16)}`);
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
/** A hora de um minuto do dia: 600 é "10:00". É a única formatação de hora da agenda da sprint. */
export const horaDoDia = (min: number): string => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
/** "2026-12-14" vira "seg", "lun" ou "Mon", pelo idioma da tela. Conta ao meio-dia: o dia da semana não muda com o fuso. */
export const diaDaSemana = (iso: string): string => new Intl.DateTimeFormat(localAtual(), { weekday: "short" }).format(new Date(`${iso}T12:00:00`)).replace(/\.$/, "");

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
