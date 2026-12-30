// O que o Vigia fez, só leitura: ações, análises, lições propostas e o que parou de cobrar. Sessão, comando e caminho não saem.
import { join } from "node:path";
import { periodRange, type PeriodKey } from "@/lib/period";
import { estadoDoOlho, type Estado } from "@/lib/vigia";
import { conta, leLinhas, lePropostas, leVigia, pastaDoVigia, texto } from "./vigia";

export interface Acao {
  hora: string | null;
  tarefa: string | null;
  motivos: string[];
  resposta: string | null;
  efeito: string | null;
}
export interface Analise {
  hora: string | null;
  tarefa: string | null;
  modelo: string | null;
  custo: number | null;
  motivo: string | null;
  necessario: boolean | null;
}
export interface Licao {
  causa: string;
  texto: string;
  quando: string;
}
export interface Parado {
  hora: string | null;
  tipo: string | null;
  ajudas: number | null;
  de: number | null;
  causa: string | null;
}
export interface Resumo {
  acoes: { total: number };
  desfechos: { ajudou: number; naoMudou: number; atrapalhou: number; semResposta: number };
  custo: { estado: "calculado" | "sem-dado"; valor: number | null };
}
export interface RecorteComparacao {
  intervalo: string;
  total: number | null;
  parcial: boolean;
}
export interface HistoricoLegado {
  acoes: Acao[] | null;
  analises: Analise[] | null;
  licoes: Licao[] | null;
  parados: Parado[] | null;
}
export interface Historico extends HistoricoLegado {
  resumo: Resumo;
  comparacoes: {
    diaAtual: RecorteComparacao;
    diaAnterior: RecorteComparacao;
    semanaAtual: RecorteComparacao;
    semanaAnterior: RecorteComparacao;
  };
  casosAjudaram: Acao[] | null;
  sinal: { estado: Estado; batida: string | null };
}

export interface OpcoesHistorico {
  periodo: PeriodKey;
  agora: Date;
  intervalo?: { from: string; to: string };
}

const LIMITE = 100;
const DIA = 86_400_000;
/** A tarefa como texto, aceitando número ou texto; `null` sem valor. */
const tarefa = (v: unknown) => (typeof v === "number" ? String(v) : texto(v));
/** A data em ms para ordenar; sem data ou ilegível, 0. */
const instante = (v: string | null) => (v && Date.parse(v)) || 0;
/** A data em ms; `null` se falta ou não se lê. */
const tempoValido = (v: string | null): number | null => (v !== null && Number.isFinite(Date.parse(v)) ? Date.parse(v) : null);
/** O mais novo primeiro, até o limite visual. */
const recentes = <T>(lista: T[], hora: (x: T) => string | null): T[] => lista.sort((a, b) => instante(hora(b)) - instante(hora(a))).slice(0, LIMITE);
/** Diz se a data cai no intervalo, com o fim de fora; sem data, não. */
const dentro = (v: string | null, from: Date, to: Date): boolean => {
  const ms = tempoValido(v);
  return ms !== null && ms >= from.getTime() && ms < to.getTime();
};
/** Quantas ações caem no intervalo; `null` se o arquivo não foi lido. */
const contaNoRecorte = (lista: Acao[] | null, from: Date, to: Date): number | null =>
  lista === null ? null : lista.reduce((n, a) => n + (dentro(a.hora, from, to) ? 1 : 0), 0);

/** Total de ações de um intervalo, com o rótulo e a marca de parcial quando ele ainda corre. */
function recorte(
  lista: Acao[] | null,
  intervalo: { from: Date; to: Date; label: string },
  agora: Date,
): RecorteComparacao {
  return {
    intervalo: intervalo.label,
    total: contaNoRecorte(lista, intervalo.from, intervalo.to),
    parcial: agora >= intervalo.from && agora < intervalo.to,
  };
}

/**
 * Lê o histórico do Vigia. Sem opções preserva a leitura geral antiga; com período, agrega a janela inteira antes de limitar as listas a 100.
 */
export function leHistorico(pasta?: string): HistoricoLegado;
export function leHistorico(pasta: string | undefined, opcoes: OpcoesHistorico): Historico;
export function leHistorico(pasta: string = pastaDoVigia(), opcoes?: OpcoesHistorico): Historico | HistoricoLegado {
  const acoesTodas = leLinhas(join(pasta, "historico.jsonl"))?.map((l) => ({
    hora: texto(l.hora_ordem),
    tarefa: tarefa(l.tarefa),
    motivos: Array.isArray(l.motivos) ? l.motivos.flatMap((m) => texto(m) ?? []) : [],
    resposta: texto(l.resposta),
    efeito: texto(l.efeito),
  })) ?? null;
  const analisesTodas = leLinhas(join(pasta, "chamadas.jsonl"))?.map((l) => ({
    hora: texto(l.hora),
    tarefa: tarefa(l.tarefa),
    modelo: texto(l.modelo),
    custo: conta(l.custo),
    motivo: texto(l.motivo),
    necessario: typeof l.necessario === "boolean" ? l.necessario : null,
  })) ?? null;
  const paradosTodos = leLinhas(join(pasta, "parados.jsonl"))?.map((l) => ({
    hora: texto(l.hora),
    tipo: texto(l.tipo),
    ajudas: conta(l.ajudas),
    de: conta(l.de),
    causa: texto(l.causa),
  })) ?? null;
  const licoesTodas = lePropostas(pasta);
  if (!opcoes) {
    return {
      acoes: acoesTodas === null ? null : recentes([...acoesTodas], (a) => a.hora),
      analises: analisesTodas === null ? null : recentes([...analisesTodas], (a) => a.hora),
      licoes: licoesTodas === null ? null : recentes([...licoesTodas], (l) => l.quando),
      parados: paradosTodos === null ? null : recentes([...paradosTodos], (p) => p.hora),
    };
  }
  const alcance = opcoes ? periodRange(opcoes.periodo, opcoes.agora, opcoes.intervalo) : null;
  /** Fica com as linhas do período pedido; arquivo não lido continua `null`. */
  const filtra = <T,>(linhas: T[] | null, hora: (linha: T) => string | null): T[] | null =>
    linhas === null ? null : alcance ? linhas.filter((linha) => dentro(hora(linha), alcance.from, alcance.to)) : linhas;

  const acoesInteiras = filtra(acoesTodas, (a) => a.hora);
  const analisesInteiras = filtra(analisesTodas, (a) => a.hora);
  const paradosInteiros = filtra(paradosTodos, (p) => p.hora);
  const licoesInteiras = filtra(licoesTodas, (l) => l.quando);
  const desfechos = { ajudou: 0, naoMudou: 0, atrapalhou: 0, semResposta: 0 };
  for (const a of acoesInteiras ?? []) {
    if (a.efeito === "ajudou") desfechos.ajudou++;
    else if (a.efeito === "nada") desfechos.naoMudou++;
    else if (a.efeito === "atrapalhou") desfechos.atrapalhou++;
    else if (a.efeito === "fechada" && a.resposta === null) desfechos.semResposta++;
  }

  const chamadasDoPeriodo = analisesInteiras ?? [];
  const custos = chamadasDoPeriodo.flatMap((a) => (a.custo !== null && a.custo >= 0 ? [a.custo] : []));
  const custo = custos.length
    ? { estado: "calculado" as const, valor: custos.reduce((soma, valor) => soma + valor, 0) }
    : { estado: "sem-dado" as const, valor: null };

  const agora = opcoes?.agora ?? new Date();
  const hoje = periodRange("dia", agora);
  const ontem = periodRange("ontem", agora);
  const semana = periodRange("semana", agora);
  const semanaAnterior = periodRange("semana", new Date(agora.getTime() - 7 * DIA));
  const comparacoes = {
    diaAtual: recorte(acoesTodas, hoje, agora),
    diaAnterior: recorte(acoesTodas, ontem, agora),
    semanaAtual: recorte(acoesTodas, semana, agora),
    semanaAnterior: recorte(acoesTodas, semanaAnterior, agora),
  };
  const ajudaram = acoesInteiras === null ? null : [...new Map(
    acoesInteiras.filter((a) => a.efeito === "ajudou").map((a) => [JSON.stringify(a), a]),
  ).values()];
  const olho = leVigia(agora, pasta);
  const estado = olho.batida === null ? "sem-sinal" : estadoDoOlho(olho);

  return {
    acoes: acoesInteiras === null ? null : recentes([...acoesInteiras], (a) => a.hora),
    analises: analisesInteiras === null ? null : recentes([...analisesInteiras], (a) => a.hora),
    licoes: licoesInteiras === null ? null : recentes([...licoesInteiras], (l) => l.quando),
    parados: paradosInteiros === null ? null : recentes([...paradosInteiros], (p) => p.hora),
    resumo: { acoes: { total: acoesInteiras?.length ?? 0 }, desfechos, custo },
    comparacoes,
    casosAjudaram: ajudaram,
    sinal: { estado, batida: olho.batida },
  };
}
