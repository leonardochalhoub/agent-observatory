// O que o Vigia fez, só leitura: ações, análises, lições propostas e o que parou de cobrar. Sessão, comando e caminho não saem.
import { join } from "node:path";
import { conta, leLinhas, lePropostas, pastaDoVigia, texto } from "./vigia";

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
/** `null` é arquivo que não existe. */
export interface Historico {
  acoes: Acao[] | null;
  analises: Analise[] | null;
  licoes: Licao[] | null;
  parados: Parado[] | null;
}

const LIMITE = 100;
const tarefa = (v: unknown) => (typeof v === "number" ? String(v) : texto(v));
const instante = (v: string | null) => (v && Date.parse(v)) || 0;
/** O mais novo primeiro, até o limite. */
const recentes = <T>(lista: T[], hora: (x: T) => string | null): T[] => lista.sort((a, b) => instante(hora(b)) - instante(hora(a))).slice(0, LIMITE);

/** Lança se um arquivo que existe não puder ser lido. */
export function leHistorico(pasta: string = pastaDoVigia()): Historico {
  const acoes = leLinhas(join(pasta, "historico.jsonl"))?.map((l) => ({
    hora: texto(l.hora_ordem),
    tarefa: tarefa(l.tarefa),
    motivos: Array.isArray(l.motivos) ? l.motivos.flatMap((m) => texto(m) ?? []) : [],
    resposta: texto(l.resposta),
    efeito: texto(l.efeito),
  }));
  const analises = leLinhas(join(pasta, "chamadas.jsonl"))?.map((l) => ({
    hora: texto(l.hora),
    tarefa: tarefa(l.tarefa),
    modelo: texto(l.modelo),
    custo: conta(l.custo),
    motivo: texto(l.motivo),
    necessario: typeof l.necessario === "boolean" ? l.necessario : null,
  }));
  const parados = leLinhas(join(pasta, "parados.jsonl"))?.map((l) => ({
    hora: texto(l.hora),
    tipo: texto(l.tipo),
    ajudas: conta(l.ajudas),
    de: conta(l.de),
    causa: texto(l.causa),
  }));
  const licoes = lePropostas(pasta);
  return {
    acoes: acoes ? recentes(acoes, (a) => a.hora) : null,
    analises: analises ? recentes(analises, (a) => a.hora) : null,
    licoes: licoes ? recentes(licoes, (l) => l.quando) : null,
    parados: parados ? recentes(parados, (p) => p.hora) : null,
  };
}
