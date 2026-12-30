// Corrida (aba Tokenomics, bloco "lado"): equipes de 3, 8 e 20 pessoas contra a factory, para as mesmas tarefas do período.
// Conta pura: sem disco, sem rede e sem DOM. A conta da equipe vem de src/lib/equipe.ts (contaEquipe, seuTempoReais).
// Fonte de cada fórmula: anexo G (a corrida, os cartões e as fontes) e anexo I (descontos e valores refeitos) da spec F93,
// que fica fora do repositório. "Hipótese" é nossa, sem fonte.
// - Factory = US$ × câmbio + horas do dono ao custo do Lead (anexo G; seuTempoReais).
// - Sem calendário informado, dias úteis por dia corrido depois do período: 252 ÷ 365 (anexo I).
// - Rampa (anexo I): x = max(0; meses − 1), com o mês de contratação sem pagamento. e = x²/12 até x = 6; e = x − 3 depois.
// - Parte entregue = min(1; e × 11/12 ÷ meses de trabalho). O fator 11/12 é o do anexo I.
// - Tarefas no dia = parte inteira de N × parte; reais = min(custo do período; x × custo do mês).
// - Termina: o primeiro dia corrido em que a parte chega a 1.
// - Pontos no gráfico: ceil(N ÷ 400) tarefas por ponto (decisão nossa, a ser vetada pelo dono).
// Nenhum arredondamento aqui: quem arredonda é a tela.

import { contaEquipe, seuTempoReais, type Cenario, type Equipe, type EquipeCfg, type Prazo } from "./equipe";

const DIAS_UTEIS_ANO = 252;
const DIAS_ANO = 365;
const TAREFAS_POR_PONTO = 400;

/** Custo da factory em reais, por cenário: o token em dólar convertido, mais as horas do dono ao custo do Lead. */
export function custoFabrica(cfg: EquipeCfg, usd: number, cambio: number, dono: Cenario): Cenario {
  const token = usd * cambio;
  return [token + seuTempoReais(cfg, dono[0]), token + seuTempoReais(cfg, dono[1]), token + seuTempoReais(cfg, dono[2])];
}

/** Dias úteis até `diasDepois` dias corridos depois do último dia do período. */
export function uteisAte(uteisDoPeriodo: number, diasDepois: number): number {
  return uteisDoPeriodo + (diasDepois * DIAS_UTEIS_ANO) / DIAS_ANO;
}

export type Ponto = { tarefas: number; reais: number; parte: number; contratando: boolean };

/** O que a equipe entregou e gastou até `u` dias úteis. `bruto` são os meses de trabalho puro (sem férias nem rampa). */
export function ponto(a: { N: number; u: number; bruto: number; custoMes: number; custoTotal: number; diasMes: number }): Ponto {
  const meses = a.u / a.diasMes;
  const x = Math.max(0, meses - 1);
  const e = x < 6 ? (x * x) / 12 : x - 3;
  const parte = a.bruto > 0 ? Math.min(1, ((e * 11) / 12) / a.bruto) : 0;
  return {
    tarefas: Math.floor(a.N * parte),
    reais: Math.min(a.custoTotal, x * a.custoMes),
    parte,
    contratando: meses < 1,
  };
}

/** Primeiro dia corrido (de 0 a 3650) em que a equipe entrega tudo; `null` sem trabalho ou se não chegar lá. */
export function diasParaTerminar(
  a: { uteisDoPeriodo: number; N: number; bruto: number; custoMes: number; custoTotal: number; diasMes: number },
  uteisNoDia = (dia: number) => uteisAte(a.uteisDoPeriodo, dia),
): number | null {
  if (!(a.bruto > 0)) return null;
  /** Diz se a equipe entregou 100% até o dia corrido `dia` depois do período. */
  const terminou = (dia: number) => ponto({ ...a, u: uteisNoDia(dia) }).parte >= 1;
  let inicio = 0;
  let fim = 3650;
  if (!terminou(fim)) return null;
  while (inicio < fim) {
    const meio = Math.floor((inicio + fim) / 2);
    if (terminou(meio)) fim = meio;
    else inicio = meio + 1;
  }
  return inicio;
}

export type LinhaEquipe = {
  pessoas: number;
  prazo: Prazo | null;
  custoMes: Cenario;
  porTarefa: number | null;
  termina: number | null;
  motivo: string | null;
  vezes: Cenario | null;
};

/** A linha de uma equipe contra a factory. Sem prazo, o motivo diz o que falta, e nada é zero. */
export function linhaEquipe(
  cfg: EquipeCfg,
  eq: Equipe,
  a: { H: Cenario | null; dono: Cenario; N: number; uteisDoPeriodo: number; fabrica: Cenario; uteisNoDia?: (dia: number) => number },
): LinhaEquipe {
  const conta = contaEquipe(cfg, eq, { H: a.H, dono: a.dono });
  const prazo = conta.prazo;
  if (!prazo)
    return { pessoas: conta.pessoas, prazo: null, custoMes: conta.custoMes, porTarefa: null, termina: null, motivo: conta.motivo, vezes: null };
  const custo = prazo.custo;
  return {
    pessoas: conta.pessoas,
    prazo,
    custoMes: conta.custoMes,
    porTarefa: a.N > 0 ? custo[1] / a.N : null,
    termina: diasParaTerminar({ uteisDoPeriodo: a.uteisDoPeriodo, N: a.N, bruto: prazo.linhas[0]!.meses[1], custoMes: conta.custoMes[1], custoTotal: custo[1], diasMes: cfg.diasMes }, a.uteisNoDia),
    motivo: conta.motivo,
    vezes: [custo[0] / a.fabrica[2], custo[1] / a.fabrica[1], custo[2] / a.fabrica[0]],
  };
}

/** A faixa de vezes: o menor e o maior dos prováveis, arredondados só aqui. */
export function faixaVezes(provaveis: number[]): { de: number; ate: number } {
  return { de: Math.round(Math.min(...provaveis)), ate: Math.round(Math.max(...provaveis)) };
}

/** "Mais de N vezes": corta para baixo, sem arredondar. */
export function comExagero(vezes: number, fator: number): number {
  return Math.floor(vezes / fator);
}

/** Tarefas por ponto no gráfico: até 400, um ponto vale uma; acima, cada ponto vale o que cabe em 400. */
export function pontos(N: number): { vale: number; quantos: number } {
  const vale = Math.max(1, Math.ceil(N / TAREFAS_POR_PONTO));
  return { vale, quantos: Math.ceil(N / vale) };
}

/** Menos de 10 tarefas é pouco para comparar. */
export function poucoParaComparar(N: number): boolean {
  return N < 10;
}

/** Fim do eixo: o próximo múltiplo de `passo` acima de `maior`. */
export function eixo(maior: number, passo: number): number {
  return (Math.floor(maior / passo) + 1) * passo;
}
