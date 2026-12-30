// Agenda da sprint (tarefa 303): os rituais padrão, os feriados nacionais e a sugestão de Refinamento. Puro: sem banco, sem pasta, sem Date local.
// As contas de dia são em UTC sobre o texto AAAA-MM-DD, como em `sprint.ts`; o horário é de São Paulo, UTC-3 fixo.
import type { Sprint } from "./sprint";

export type Tipo = "Planning" | "Daily" | "Review" | "Retrospectiva" | "Refinamento";
/** `dia` é AAAA-MM-DD; `inicio` são minutos do dia em São Paulo; `duracao` são minutos. */
export interface Ritual {
  tipo: Tipo;
  dia: string;
  inicio: number;
  duracao: number;
}
export type Sugestao = Ritual & { n: number };

/** A duração que cada cartão nasce com (R-4). Editar muda a duração só pela gaveta (304). */
export const DURACAO: Record<Tipo, number> = { Planning: 120, Daily: 15, Review: 60, Retrospectiva: 45, Refinamento: 60 };

/** A grade vai das 09:00 às 18:00 (minutos do dia), em passos de 15 min, com estas durações (D-304-d). */
export const HORA_INICIAL = 540;
export const HORA_FINAL = 1080;
export const PASSO = 15;
export const PASSOS_DE_DURACAO: readonly number[] = [15, 30, 45, 60, 90, 120];

/** A chave do cartão: o tipo, e para a Daily o dia ORIGINAL (`Daily@AAAA-MM-DD`). Chame com o cartão de `rituaisPadrao`, antes de mover. */
export const chaveDe = (r: Ritual): string => (r.tipo === "Daily" ? `Daily@${r.dia}` : r.tipo);

/** Os campos que a edição pode trazer. `titulo` e `pauta` são texto; `pauta` `null` volta ao modelo do tipo. */
export const CAMPOS_DE_RITUAL = ["dia", "inicio", "duracao", "titulo", "pauta"] as const;
export type Campos = Partial<{ dia: string; inicio: number; duracao: number; titulo: string | null; pauta: string | null }>;
export type MotivoDeCampos = "campo-invalido" | "dia-invalido" | "horario-invalido";
export type Validado = { ok: true; campos: Campos } | { ok: false; motivo: MotivoDeCampos };

/** Verdadeiro só para número inteiro seguro. */
const inteiro = (v: unknown): v is number => Number.isSafeInteger(v);
/** Início múltiplo de 15 dentro da grade, e a duração que cabe antes das 18:00. */
export const horarioValido = (inicio: number, duracao: number): boolean =>
  inicio % PASSO === 0 && inicio >= HORA_INICIAL && inicio + duracao <= HORA_FINAL && PASSOS_DE_DURACAO.includes(duracao);

/**
 * Confere uma edição, nesta ordem: forma dos campos (`campo-invalido`), dia útil da sprint (`dia-invalido`) e horário resultante (`horario-invalido`).
 * `atual` é o cartão como está agora; o que a edição não traz fica como estava. Título vazio ou só espaços vira `null` (o nome do tipo).
 */
export function validaEdicao(s: Sprint, atual: Ritual, bruto: unknown): Validado {
  const campo: Validado = { ok: false, motivo: "campo-invalido" };
  if (typeof bruto !== "object" || bruto === null || Array.isArray(bruto)) return campo;
  const entrada = bruto as Record<string, unknown>;
  const chaves = Object.keys(entrada);
  if (chaves.length === 0 || chaves.some((k) => !(CAMPOS_DE_RITUAL as readonly string[]).includes(k))) return campo;

  const campos: Campos = {};
  if ("dia" in entrada) {
    if (typeof entrada.dia !== "string") return campo;
    campos.dia = entrada.dia;
  }
  if ("inicio" in entrada) {
    if (!inteiro(entrada.inicio)) return campo;
    campos.inicio = entrada.inicio;
  }
  if ("duracao" in entrada) {
    if (!inteiro(entrada.duracao)) return campo;
    campos.duracao = entrada.duracao;
  }
  if ("titulo" in entrada) {
    if (typeof entrada.titulo !== "string") return campo;
    const titulo = entrada.titulo.trim();
    if ([...titulo].length > 60) return campo;
    campos.titulo = titulo || null;
  }
  if ("pauta" in entrada) {
    if (entrada.pauta !== null && (typeof entrada.pauta !== "string" || [...entrada.pauta].length > 2000)) return campo;
    campos.pauta = entrada.pauta as string | null;
  }

  if (campos.dia !== undefined && !diasUteis(s).includes(campos.dia)) return { ok: false, motivo: "dia-invalido" };
  if (!horarioValido(campos.inicio ?? atual.inicio, campos.duracao ?? atual.duracao)) return { ok: false, motivo: "horario-invalido" };
  return { ok: true, campos };
}

const DIA = 86_400_000;
/** Dia AAAA-MM-DD em ms de época (meia-noite UTC); `NaN` se inválido. */
const doTexto = (dia: string): number => Date.parse(`${dia}T00:00:00Z`);
/** Ms de época no dia AAAA-MM-DD (UTC). */
const textoDe = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
/** Verdadeiro se o instante (ms de época, UTC) cai em sábado ou domingo. */
const fimDeSemana = (ms: number): boolean => [0, 6].includes(new Date(ms).getUTCDay());
/** Ritual com a duração padrão do tipo; `inicio` em minutos do dia em São Paulo. */
const cartao = (tipo: Tipo, dia: string, inicio: number): Ritual => ({ tipo, dia, inicio, duracao: DURACAO[tipo] });

/** Feriados nacionais de datas fixas. Os móveis (Sexta-feira Santa, Corpus Christi) ficam de fora até o dono decidir (D-303-d). */
const FIXOS = ["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"];
/** Os nove feriados nacionais de data fixa do ano (AAAA-MM-DD); os móveis ficam de fora. */
export function feriadosNacionais(ano: number): string[] {
  return FIXOS.map((md) => `${ano}-${md}`);
}

/** Segunda a sexta das semanas da sprint, feriado incluído, na ordem. */
export function diasDaSprint(s: Sprint): string[] {
  const inicio = doTexto(s.inicio);
  return Array.from({ length: s.semanas * 5 }, (_, i) => textoDe(inicio + (Math.floor(i / 5) * 7 + (i % 5)) * DIA));
}

/** Os feriados que valem para a sprint: os do ano em que ela começa e os do ano em que ela termina. */
const feriadosDaSprint = (s: Sprint): string[] => [...new Set([Number(s.inicio.slice(0, 4)), Number(s.fim.slice(0, 4))])].flatMap(feriadosNacionais);

/** Os dias da sprint que não são feriado. */
export function diasUteis(s: Sprint, feriados: string[] = feriadosDaSprint(s)): string[] {
  return diasDaSprint(s).filter((dia) => !feriados.includes(dia));
}

/** Planning no primeiro dia útil, Daily em cada dia útil, Review e Retrospectiva no último. */
export function rituaisPadrao(s: Sprint): Ritual[] {
  const uteis = diasUteis(s);
  const primeiro = uteis[0]!;
  const ultimo = uteis.at(-1)!;
  return [cartao("Planning", primeiro, 600), ...uteis.map((dia) => cartao("Daily", dia, 570)), cartao("Review", ultimo, 840), cartao("Retrospectiva", ultimo, 960)];
}

/** Quarta da primeira semana, 15:00. Se a quarta for feriado, o próximo dia útil. */
export function refinamentoDe(s: Sprint, feriados: string[] = feriadosDaSprint(s)): Ritual {
  let ms = doTexto(s.inicio) + 2 * DIA;
  while (fimDeSemana(ms) || feriados.includes(textoDe(ms))) ms += DIA;
  return { tipo: "Refinamento", dia: textoDe(ms), inicio: 900, duracao: DURACAO.Refinamento };
}

/** A sugestão com a razão (o número de histórias abertas sem pontos). Sem nenhuma, não há sugestão. */
export function sugestaoRefinamento(s: Sprint, n: number): Sugestao | null {
  return n === 0 ? null : { ...refinamentoDe(s), n };
}

/** O instante de início do cartão, com o horário de São Paulo (UTC-3 o ano todo). */
export function instanteDe(r: Ritual): string {
  const hora = String(Math.floor(r.inicio / 60)).padStart(2, "0");
  const minuto = String(r.inicio % 60).padStart(2, "0");
  return `${r.dia}T${hora}:${minuto}:00-03:00`;
}
