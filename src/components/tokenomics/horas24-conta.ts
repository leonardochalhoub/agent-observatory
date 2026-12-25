// As contas das 24 horas (folha 24h): dias, faixas de cor, horas que já passaram, o título e as duas contas.
// Funções puras: nada aqui lê o relógio. O instante vem de fora (`agoraSP`), e a resposta traz `horasDoDia` (minutos por hora).

/** Antes desta data não há registro de tempo: o dia é "sem registro", nunca zero. */
export const DESDE = "2026-12-12";
const DIA = 86_400_000;

/** Uma hora de um dia de São Paulo. */
export type Hora = { dia: string; hora: number };
/** O instante no relógio de São Paulo: dia, hora e minuto. */
export type Agora = { dia: string; hora: number; minuto: number };
/** `horasDoDia` da resposta: por factory e dia, 24 números (minutos de agente em cada hora de São Paulo). */
export type HorasDoDia = Record<string, Record<string, number[]>>;
/** Uma linha de `dias` da resposta; `horasAbertas` só existe quando a API manda a linha. */
export type LinhaDia = { dia: string; factory: string; horasAbertas?: number | null };

const zeros = (): number[] => Array.from({ length: 24 }, () => 0);

/** Os dias de `de` a `ate`, os dois incluídos (aaaa-mm-dd). Vazio se `de` é depois de `ate`. */
export function diasEntre(de: string, ate: string): string[] {
  const [a, b] = [Date.parse(`${de}T00:00:00Z`), Date.parse(`${ate}T00:00:00Z`)];
  const saida: string[] = [];
  for (let t = a; t <= b; t += DIA) saida.push(new Date(t).toISOString().slice(0, 10));
  return saida;
}

/** O primeiro dia da Semana deste bloco: os sete dias que terminam em `ate`, sem passar do começo da resposta. */
export function inicioDaSemana(ate: string, inicioDaResposta: string): string {
  const recuado = new Date(Date.parse(`${ate}T00:00:00Z`) - 6 * DIA).toISOString().slice(0, 10);
  return recuado < inicioDaResposta ? inicioDaResposta : recuado;
}

/** Os dias em semanas de sete: uma linha por semana nos 6 meses. */
export function semanasDe(dias: string[]): string[][] {
  const saida: string[][] = [];
  for (let i = 0; i < dias.length; i += 7) saida.push(dias.slice(i, i + 7));
  return saida;
}

/** A faixa da cor (0 a 5): 0 é zero; abaixo de 1 é a 1; 1 a 3, 3 a 6, 6 a 12 e 12 ou mais são 2 a 5. */
export function faixa(v: number): number {
  if (v <= 0) return 0;
  if (v < 1) return 1;
  if (v < 3) return 2;
  if (v < 6) return 3;
  if (v < 12) return 4;
  return 5;
}

/** Minutos de agente de cada hora do dia (24 números): de uma factory, ou com "" a soma de todas. Nulo antes de 12/12. */
export function minutosDoDia(horas: HorasDoDia, factory: string, dia: string): number[] | null {
  if (dia < DESDE) return null;
  if (factory) return horas[factory]?.[dia] ?? zeros();
  const soma = zeros();
  for (const porDia of Object.values(horas)) {
    const minutos = porDia[dia];
    if (minutos) minutos.forEach((m, i) => (soma[i] += m));
  }
  return soma;
}

/** Minutos de relógio de uma hora que já passaram até `agora`: 60 numa hora acabada, os minutos decorridos na hora em curso, 0 na que não começou. */
export function decorridos(h: Hora, agora: Agora): number {
  if (h.dia < agora.dia || (h.dia === agora.dia && h.hora < agora.hora)) return 60;
  if (h.dia === agora.dia && h.hora === agora.hora) return agora.minuto;
  return 0;
}

/** Agentes numa hora: minutos de agente ÷ minutos de relógio que já passaram. Sem minuto passado, nulo (não zero). */
export function agentesNaHora(minAgente: number, minRelogio: number): number | null {
  return minRelogio > 0 ? minAgente / minRelogio : null;
}

const RELOGIO_SP = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Sao_Paulo", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});

/** O instante (ISO) no relógio de São Paulo. */
export function agoraSP(iso: string): Agora {
  const p = Object.fromEntries(RELOGIO_SP.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { dia: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour) % 24, minuto: Number(p.minute) };
}

/** O título: quantas horas que já passaram tiveram agente (n), de quantas (m). Cada hora em curso conta a fração que passou; dia antes de 12/12 não conta. */
export function contaDoTitulo(horas: HorasDoDia, factory: string, dias: string[], agora: Agora): { n: number; m: number } {
  let n = 0;
  let m = 0;
  for (const dia of dias) {
    const minutos = minutosDoDia(horas, factory, dia);
    if (!minutos) continue;
    for (let hora = 0; hora < 24; hora++) {
      const parte = decorridos({ dia, hora }, agora) / 60;
      if (!parte) continue;
      m += parte;
      if (minutos[hora] > 0) n += parte;
    }
  }
  return { n, m };
}

/** As células de uma linha (24 horas): a média de agentes dos dias da linha que já passaram aquela hora. Nulo quando nenhum dia conta. */
export function celulasDaLinha(horas: HorasDoDia, factory: string, dias: string[], agora: Agora): (number | null)[] {
  const registros = dias.flatMap((dia) => {
    const minutos = minutosDoDia(horas, factory, dia);
    return minutos ? [{ dia, minutos }] : [];
  });
  return Array.from({ length: 24 }, (_, hora) => {
    const valores: number[] = [];
    for (const { dia, minutos } of registros) {
      const relogio = decorridos({ dia, hora }, agora);
      const v = relogio > 0 ? agentesNaHora(minutos[hora], relogio) : null;
      if (v !== null) valores.push(v);
    }
    return valores.length ? valores.reduce((s, v) => s + v, 0) / valores.length : null;
  });
}

/** As duas contas: horas de agente (soma das horas ÷ 60) e horas de conversa aberta (linha "todas", ou a da factory). Falta uma linha, a conversa aberta é nula. */
export function duasContas(linhas: LinhaDia[], horas: HorasDoDia, factory: string, dias: string[]): { agente: number; aberta: number | null } {
  let minutos = 0;
  for (const dia of dias) for (const m of minutosDoDia(horas, factory, dia) ?? []) minutos += m;
  const alvo = factory || "todas";
  let aberta = 0;
  for (const dia of dias) {
    const h = linhas.find((l) => l.dia === dia && l.factory === alvo)?.horasAbertas;
    if (h === undefined || h === null) return { agente: minutos / 60, aberta: null };
    aberta += h;
  }
  return { agente: minutos / 60, aberta };
}

/** As factories que trabalharam numa hora (minutos maiores que zero), na ordem de `ids`. */
export function porFactoria(horas: HorasDoDia, dia: string, hora: number, ids: string[]): { id: string; min: number }[] {
  return ids.map((id) => ({ id, min: horas[id]?.[dia]?.[hora] ?? 0 })).filter((x) => x.min > 0);
}
