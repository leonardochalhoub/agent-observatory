// O trecho comparável do período anterior: o mesmo pedaço do calendário, no horário de São Paulo.
// Hoje até as 19h se compara com ontem até as 19h. Puro: serve no cliente.
import { formatDateTime, periodRange, type PeriodKey } from "./period";

export type PeriodoDeCalendario = Exclude<PeriodKey, "intervalo">;
export interface Trecho {
  from: Date;
  to: Date;
  rotulo: string;
}

const ROTULO_FIXO: Partial<Record<PeriodoDeCalendario, string>> = {
  "24h": "as 24 horas anteriores",
  dia: "ontem",
  ontem: "anteontem",
  semana: "a semana anterior",
  "6meses": "os 6 meses anteriores",
  "12meses": "os 12 meses anteriores",
};

/** Dia (sem zero à esquerda) e mês de um instante, no dia civil de São Paulo. */
const diaMes = (at: Date): [number, string] => {
  const [dia, mes] = formatDateTime(at).slice(0, 5).split("/");
  return [Number(dia), mes];
};

/** `to` é exclusivo e nunca passa do início do período atual. */
export function trechoAnterior(chave: PeriodoDeCalendario, agora: Date): Trecho {
  const atual = periodRange(chave, agora);
  // geral já começa no começo: não há o que comparar, e o trecho sai vazio
  if (chave === "geral") return { from: atual.from, to: atual.from, rotulo: "" };
  // 24h são as 24 h antes; `periodRange` arredondaria o fim para o minuto seguinte
  if (chave === "24h") return { from: new Date(2 * atual.from.getTime() - atual.to.getTime()), to: atual.from, rotulo: ROTULO_FIXO["24h"]! };
  // o período anterior sai do próprio calendário, lido logo antes do início do atual; antes de ontem vem o dia anterior a ele
  const anterior = periodRange(chave === "ontem" ? "dia" : chave, new Date(atual.from.getTime() - 1));
  const decorrido = agora.getTime() - atual.from.getTime();
  const to = new Date(Math.min(anterior.from.getTime() + decorrido, anterior.to.getTime()));
  return { from: anterior.from, to, rotulo: ROTULO_FIXO[chave] ?? rotuloDoMes(anterior.from, to) };
}

/** "1/11" quando o trecho é só o primeiro dia; "1 a 22/11" quando vai até o dia 22. */
function rotuloDoMes(from: Date, to: Date): string {
  const [diaIni] = diaMes(from);
  // o último dia é o do último instante do trecho: `to` é exclusivo
  const [diaFim, mesFim] = diaMes(new Date(Math.max(from.getTime(), to.getTime() - 1)));
  return diaIni === diaFim ? `${diaFim}/${mesFim}` : `${diaIni} a ${diaFim}/${mesFim}`;
}
