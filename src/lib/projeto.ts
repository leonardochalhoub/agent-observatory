// O quadro de projeto (tarefa 333): as contas puras das somas, da data prevista e do atraso. Sem DOM e sem banco.
import { sprintDoAno } from "./sprint";
import type { Estado } from "@/server/agile/sprints";

export interface Soma {
  historias: number;
  /** `null` sem nenhum valor: nunca zero no lugar da falta */
  nanoUsd: number | null;
  semValor: number;
  parciais: number;
  pontos: number | null;
  semPontos: number;
}

/** Soma o custo (nano US$) e os pontos das histórias. Soma sem nenhum valor é `null`; as faltas vão em `semValor` e `semPontos`, e `parciais` conta só quem tem custo. */
export function somaDoProjeto(hs: { nanoUsd: number | null; pontos: number | null; parcial: boolean }[]): Soma {
  const s: Soma = { historias: hs.length, nanoUsd: null, semValor: 0, parciais: 0, pontos: null, semPontos: 0 };
  for (const h of hs) {
    if (h.nanoUsd === null) s.semValor++;
    else {
      s.nanoUsd = (s.nanoUsd ?? 0) + h.nanoUsd;
      if (h.parcial) s.parciais++;
    }
    if (h.pontos === null) s.semPontos++;
    else s.pontos = (s.pontos ?? 0) + h.pontos;
  }
  return s;
}

/** Número da história → último dia (`AAAA-MM-DD`) da sprint dela; a sprint alvo vence a fechada. */
export function previstosDasSprints(estado: Estado): Map<number, string> {
  const saida = new Map<number, string>();
  for (const r of estado.revisoes) for (const f of r.feitas) saida.set(f.numero, sprintDoAno(r.ano, r.numero).fim);
  const alvo = estado.aberta ? sprintDoAno(estado.aberta.ano, estado.aberta.numero) : estado.proxima;
  if (alvo) for (const m of estado.membros) saida.set(m.numero, alvo.fim);
  return saida;
}

/** Dias corridos depois do previsto, até o real (ou hoje, se em aberto). No prazo, 0; sem previsto, `null`. */
export function atrasoEmDias(previsto: string | null, real: string | null, hoje: string): number | null {
  if (previsto === null) return null;
  return Math.max(0, Math.round((Date.parse(real ?? hoje) - Date.parse(previsto)) / 86_400_000));
}
