// F73 aprendeu-dados: as contas do ciclo (Erro, Lição, Trava, Ganho) e a leitura de cada lição. Funções puras.
import { periodRange } from "../lib/period";
import type { Linha, LinhaLicao, Resultado } from "./desempenho";

/** Da pior para a melhor. */
const LEITURAS = ["voltou", "cedo", "nao-voltou", "ajudou"] as const;
export type Leitura = (typeof LEITURAS)[number];
const FORMAS = ["texto", "regra", "trava", "receita"] as const;
export type Forma = (typeof FORMAS)[number];
/** Um lado da lição: `com` tarefas com o erro, `de` tarefas do lado, `minutos` é a média do lado. */
export interface Lado { com: number; de: number; minutos: number | null }
export interface Ciclo {
  erro: { passaram: number; de: number; minutos: number; passada: { passaram: number; de: number } | null };
  licoes: { escritas: number; naSemana: number; faltam: number };
  travas: { n: number; soTexto: number };
  ganho: { ajudaram: number; voltaram: number; cedo: number };
}

/** Com menos tarefas que isto num lado, não há base para dizer que ajudou. */
const BASE_MINIMA = 15;

/** Lê a forma de uma lição; valor desconhecido vira "texto". */
export const formaDe = (v: unknown): Forma => FORMAS.find((f) => f === v) ?? "texto";

/** Fisher unilateral: P(X <= depoisCom) na hipergeométrica, quatro casas. */
export function fisherMenos(depoisCom: number, depoisDe: number, antesCom: number, antesDe: number): number {
  const total = depoisDe + antesDe;
  const comErro = depoisCom + antesCom;
  const logFat = [0];
  for (let i = 1; i <= total; i++) logFat.push(logFat[i - 1]! + Math.log(i));
  /** Logaritmo natural das combinações de n, k a k. */
  const logComb = (n: number, k: number) => logFat[n]! - logFat[k]! - logFat[n - k]!;
  let p = 0;
  for (let x = Math.max(0, comErro - antesDe); x <= depoisCom; x++) p += Math.exp(logComb(comErro, x) + logComb(total - comErro, depoisDe - x) - logComb(total, depoisDe));
  return Math.round(p * 10_000) / 10_000;
}

/** Leitura de uma lição pelo erro antes e depois (`com` casos em `de`): ajudou, voltou, não voltou ou cedo demais para dizer. */
export function leituraDe(antes: Lado, depois: Lado): Leitura {
  const temBase = antes.de >= BASE_MINIMA && depois.de >= BASE_MINIMA && antes.com >= 3;
  if (temBase && fisherMenos(depois.com, depois.de, antes.com, antes.de) < 0.1) return "ajudou";
  if (depois.com >= 1) return "voltou";
  return depois.de < BASE_MINIMA ? "cedo" : "nao-voltou";
}

/** Posição na ordem das leituras; menor é pior. */
export const ordemDaLeitura = (l: Leitura): number => LEITURAS.indexOf(l);
/** A pior leitura presente na lista, ou `null` se a lista é vazia. */
export const piorLeitura = (leituras: Leitura[]): Leitura | null => LEITURAS.find((l) => leituras.includes(l)) ?? null;

/** Quantos resultados passaram da estimativa ("passou" ou "muito-acima"). */
export const passaram = (resultados: (Resultado | null)[]): number => resultados.filter((r) => r === "passou" || r === "muito-acima").length;

/** Quantos passaram entre os resultados conhecidos; `null` com menos de 5. */
export function erroPassada(resultados: (Resultado | null)[]): { passaram: number; de: number } | null {
  const de = resultados.filter((r) => r !== null).length;
  return de < 5 ? null : { passaram: passaram(resultados), de };
}

/** Mediana em minutos, arredondada; `null` sem valores. */
export function medianaMin(minutos: number[]): number | null {
  if (!minutos.length) return null;
  const ordem = [...minutos].sort((a, b) => a - b);
  const meio = Math.floor(ordem.length / 2);
  return Math.round(ordem.length % 2 ? ordem[meio]! : (ordem[meio - 1]! + ordem[meio]!) / 2);
}

/** As comparadas que valem para os números: só as estimadas antes, se forem 10 ou mais; senão todas. */
export function usadasDe(linhas: Linha[]): { base: "antes" | "depois"; usadas: Linha[] } {
  const comparadas = linhas.filter((l) => l.resultado !== null);
  const antes = comparadas.filter((l) => l.quando === "antes");
  return antes.length >= 10 ? { base: "antes", usadas: antes } : { base: "depois", usadas: comparadas };
}

/** `passada`: os resultados das estimadas antes na semana anterior; `null` fora do período semana. */
export function cicloDe({ tarefas, licoes, passada, agora }: { tarefas: Linha[]; licoes: LinhaLicao[]; passada: (Resultado | null)[] | null; agora: number }): Ciclo {
  const { usadas } = usadasDe(tarefas);
  const semana = periodRange("semana", new Date(agora));
  /** Quantas lições têm a leitura pedida. */
  const quantas = (leitura: Leitura) => licoes.filter((l) => l.leitura === leitura).length;
  return {
    erro: {
      passaram: passaram(usadas.map((l) => l.resultado)),
      de: usadas.length,
      minutos: usadas.reduce((s, l) => s + (passaram([l.resultado]) ? l.realMin - l.previstoMin! : 0), 0),
      passada: passada === null ? null : erroPassada(passada),
    },
    licoes: {
      escritas: licoes.length,
      naSemana: licoes.filter((l) => Date.parse(l.desde) >= semana.from.getTime() && Date.parse(l.desde) < semana.to.getTime()).length,
      faltam: tarefas.filter((l) => l.licao.estado === "falta").length,
    },
    travas: { n: licoes.filter((l) => l.forma === "trava").length, soTexto: licoes.filter((l) => l.forma === "texto").length },
    ganho: { ajudaram: quantas("ajudou"), voltaram: quantas("voltou"), cedo: quantas("cedo") },
  };
}
