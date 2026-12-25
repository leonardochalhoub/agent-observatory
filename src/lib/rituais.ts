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

/** A duração que cada cartão nasce com (R-4). Editar não está nesta folha. */
export const DURACAO: Record<Tipo, number> = { Planning: 120, Daily: 15, Review: 60, Retrospectiva: 45, Refinamento: 60 };

const DIA = 86_400_000;
const doTexto = (dia: string): number => Date.parse(`${dia}T00:00:00Z`);
const textoDe = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
const fimDeSemana = (ms: number): boolean => [0, 6].includes(new Date(ms).getUTCDay());
const cartao = (tipo: Tipo, dia: string, inicio: number): Ritual => ({ tipo, dia, inicio, duracao: DURACAO[tipo] });

/** Feriados nacionais de datas fixas. Os móveis (Sexta-feira Santa, Corpus Christi) ficam de fora até o dono decidir (D-303-d). */
const FIXOS = ["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"];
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
