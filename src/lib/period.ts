// Calendário de São Paulo, independente do TZ da máquina. Puro: serve no cliente.
/** Todas as chaves que o calendário conhece, mais o intervalo de datas: a lista que as rotas aceitam. */
export const CHAVES_DE_PERIODO = ["24h", "dia", "ontem", "semana", "mes", "6meses", "12meses", "geral", "intervalo"] as const;
export type PeriodKey = (typeof CHAVES_DE_PERIODO)[number];
export type Bucket = "hour" | "day" | "week";

/** Os períodos da aba Factories, das listas e da API: a ordem é a dos botões. */
export const PERIODOS = ["24h", "dia", "ontem", "semana", "mes", "6meses", "12meses", "geral"] as const;
export type Periodo = (typeof PERIODOS)[number];
/** O período de um texto (da URL); outro valor, `null`. */
export function lePeriodo(valor: string | null): Periodo | null {
  return (PERIODOS as readonly string[]).includes(valor ?? "") ? (valor as Periodo) : null;
}

const DAY = 86_400_000;
const PARTS = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Sao_Paulo", hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
});

/** Relógio de parede de São Paulo do instante, em textos (hora de 00 a 23). Data inválida lança `RangeError`. */
function wall(at: Date) {
  const p = Object.fromEntries(PARTS.formatToParts(at).map((x) => [x.type, x.value]));
  return { y: p.year!, m: p.month!, d: p.day!, h: p.hour!, min: p.minute!, s: p.second! };
}

/** Relógio de parede de São Paulo lido como se fosse UTC. */
function wallMs(t: number): number {
  const w = wall(new Date(t));
  return Date.UTC(+w.y, +w.m - 1, +w.d, +w.h, +w.min, +w.s);
}

/** Meia-noite de São Paulo do dia civil `day` (ms de 00:00 UTC desse dia). */
function midnight(day: number): Date {
  /** Diferença em ms entre o relógio de São Paulo e o UTC no instante `t` (negativa). */
  const offset = (t: number) => wallMs(t) - t;
  let t = day - offset(day - offset(day));
  if (wallMs(t) < day) t += 3_600_000; // horário de verão antigo: 00:00 não existiu
  return new Date(t);
}

/** Dia civil (ms) em AAAA-MM-DD. */
const iso = (day: number) => new Date(day).toISOString().slice(0, 10);
/** Dia civil (ms) em dd/mm/aaaa. */
const br = (day: number) => iso(day).split("-").reverse().join("/");
/** Dia civil de São Paulo do instante, como ms da 00:00 UTC desse dia. */
const civil = (at: Date) => {
  const w = wall(at);
  return Date.UTC(+w.y, +w.m - 1, +w.d);
};
/** Segunda-feira da semana do dia civil, em ms. */
const monday = (day: number) => day - ((new Date(day).getUTCDay() + 6) % 7) * DAY;

/** Lê AAAA-MM-DD como dia civil em ms. Formato errado ou data inexistente lança `RangeError`. */
function parseDay(s: string): number {
  const t = /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(`${s}T00:00:00Z`) : NaN;
  if (Number.isNaN(t) || iso(t) !== s) throw new RangeError("data inválida: use aaaa-mm-dd");
  return t;
}

/** `to` é exclusivo. */
export function periodRange(key: PeriodKey, now: Date, custom?: { from: string; to: string }): { from: Date; to: Date; bucket: Bucket; label: string } {
  if (key === "24h") {
    // acaba no fim do minuto de agora: no mesmo minuto a janela não muda, e a conta guardada serve
    const to = (Math.floor(now.getTime() / 60_000) + 1) * 60_000;
    const from = to - DAY;
    return { from: new Date(from), to: new Date(to), bucket: "hour", label: `${br(civil(new Date(from)))} a ${br(civil(new Date(to - 1)))}` };
  }
  const today = civil(now);
  const y = new Date(today).getUTCFullYear();
  const m = new Date(today).getUTCMonth();
  let first: number;
  let end: number; // exclusivo
  let bucket: Bucket = "day";
  if (key === "dia") {
    [first, end, bucket] = [today, today + DAY, "hour"];
  } else if (key === "ontem") {
    [first, end, bucket] = [today - DAY, today, "hour"];
  } else if (key === "semana") {
    first = monday(today);
    end = first + 7 * DAY;
  } else if (key === "mes") {
    [first, end] = [Date.UTC(y, m, 1), Date.UTC(y, m + 1, 1)];
  } else if (key === "6meses") {
    [first, end, bucket] = [Date.UTC(y, m - 5, 1), Date.UTC(y, m + 1, 1), "week"];
  } else if (key === "12meses") {
    [first, end, bucket] = [Date.UTC(y, m - 11, 1), Date.UTC(y, m + 1, 1), "week"];
  } else if (key === "geral") {
    [first, end, bucket] = [Date.UTC(2020, 0, 1), today + DAY, "week"];
  } else if (key === "intervalo") {
    if (!custom) throw new RangeError("intervalo exige from e to");
    const [a, b] = [parseDay(custom.from), parseDay(custom.to)];
    [first, end] = [Math.min(a, b), Math.max(a, b) + DAY];
    const days = (end - first) / DAY;
    bucket = days <= 1 ? "hour" : days <= 62 ? "day" : "week";
  } else {
    throw new RangeError("período desconhecido");
  }
  const last = end - DAY;
  return { from: midnight(first), to: midnight(end), bucket, label: first === last ? br(first) : `${br(first)} a ${br(last)}` };
}

// o fuso de São Paulo tem hora cheia: a chave é a mesma na hora UTC inteira. Intl por chamada seria lento em 100 mil linhas.
const KEYS = new Map<string, string>();

/** Chave do balde do gráfico no horário de São Paulo, guardada por hora UTC. Data inválida lança `RangeError`. */
export function bucketKey(at: Date, bucket: Bucket): string {
  const memo = `${bucket}${Math.floor(at.getTime() / 3_600_000)}`;
  let key = KEYS.get(memo);
  if (key === undefined) KEYS.set(memo, (key = keyOf(at, bucket)));
  return key;
}

/** Calcula a chave sem cache: AAAA-MM-DDTHH por hora, o dia, ou a segunda-feira da semana. */
function keyOf(at: Date, bucket: Bucket): string {
  if (bucket === "hour") return `${iso(civil(at))}T${wall(at).h}`;
  return iso(bucket === "week" ? monday(civil(at)) : civil(at));
}

/** Instante como "dd/mm/aaaa hh:mm:ss" de São Paulo. Data inválida lança `RangeError`. */
export function formatDateTime(at: Date): string {
  const w = wall(at);
  return `${w.d}/${w.m}/${w.y} ${w.h}:${w.min}:${w.s}`;
}

/** Horas com o milhar do `local` ("1.234 h" em português, "1234 h" em espanhol). Sem `local`, português. */
export function formatDuration(ms: number, local = "pt-BR"): string {
  const total = Math.round(ms / 1000);
  /** Número com pelo menos dois dígitos, com zero à esquerda. */
  const pad = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(total / 3600);
  const min = Math.floor(total / 60) % 60;
  if (h) return `${h.toLocaleString(local, { useGrouping: "auto" })} h ${pad(min)} min`;
  return min ? `${min} min ${pad(total % 60)} s` : `${total} s`;
}
