// Calendário das sprints: duas semanas ISO, de segunda a sexta, numeradas desde a semana 1 do ano ISO. Puro: sem banco, sem pasta, sem Date local.
// As contas de dia são em UTC sobre o texto AAAA-MM-DD; só `diaDeSP` lê o instante, no fuso de São Paulo.

const DIA = 86_400_000;
const SEMANA = 7 * DIA;

export interface SprintRef {
  ano: number;
  numero: number;
}
export interface Sprint extends SprintRef {
  /** primeira segunda e última sexta, AAAA-MM-DD */
  inicio: string;
  fim: string;
  /** 2, ou 1 na última de um ano de 53 semanas */
  semanas: number;
}

/** `AAAA-MM-DD` em ms à meia-noite UTC; texto inválido dá `NaN`. */
const doTexto = (dia: string): number => Date.parse(`${dia}T00:00:00Z`);
/** Instante em ms como `AAAA-MM-DD` em UTC. */
const textoDe = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
/** Ano, em UTC, do instante em ms. */
const anoUTC = (ms: number): number => new Date(ms).getUTCFullYear();

/** A segunda da semana 1 do ano ISO: a da semana que tem o dia 4 de janeiro. */
function segundaDaSemana1(ano: number): number {
  const jan4 = Date.UTC(ano, 0, 4);
  return jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * DIA;
}

/** 52 ou 53: a distância entre a semana 1 deste ano e a do seguinte. */
export function semanasDoAno(ano: number): number {
  return (segundaDaSemana1(ano + 1) - segundaDaSemana1(ano)) / SEMANA;
}

/** A sprint `numero` do ano: as semanas 2n-1 e 2n. Num ano de 53 semanas, a última tem uma só. */
export function sprintDoAno(ano: number, numero: number): Sprint {
  const semanas = Math.min(2, semanasDoAno(ano) - 2 * (numero - 1));
  const inicio = segundaDaSemana1(ano) + 2 * (numero - 1) * SEMANA;
  return { ano, numero, inicio: textoDe(inicio), fim: textoDe(inicio + (semanas - 1) * SEMANA + 4 * DIA), semanas };
}

/** As sprints do ano, da primeira à última. */
export function sprintsDoAno(ano: number): Sprint[] {
  return Array.from({ length: Math.ceil(semanasDoAno(ano) / 2) }, (_, i) => sprintDoAno(ano, i + 1));
}

/** A sprint que tem o dia `AAAA-MM-DD`. O ano é o do calendário ISO, que pode ser o anterior ou o seguinte ao do dia. */
export function sprintDe(dia: string): Sprint {
  const d = doTexto(dia);
  const anoDoDia = anoUTC(d);
  const ano = d >= segundaDaSemana1(anoDoDia + 1) ? anoDoDia + 1 : d < segundaDaSemana1(anoDoDia) ? anoDoDia - 1 : anoDoDia;
  const semana = Math.floor((d - segundaDaSemana1(ano)) / SEMANA) + 1;
  return sprintDoAno(ano, Math.ceil(semana / 2));
}

/** A sprint seguinte na sequência do calendário: depois da última do ano, a primeira do ano seguinte. */
export function proximaSprint({ ano, numero }: SprintRef): SprintRef {
  return numero < Math.ceil(semanasDoAno(ano) / 2) ? { ano, numero: numero + 1 } : { ano: ano + 1, numero: 1 };
}

const formatoDia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });

/** O dia civil de São Paulo do instante, AAAA-MM-DD. Na virada da meia-noite, vale o relógio de Brasília. */
export const diaDeSP = (instante: Date): string => formatoDia.format(instante);
