// T-20261222-centavo-primeiro-nivel: a conta pura do bloco "Cada centavo tem dono" (sem DOM nem banco).
// Soma em nano-dólar (inteiros; 1 centavo = 10.000.000 nano) e só converte em centavos no fim.
import type { Medida } from "./medidas";

export type Papel = "supervisor" | "worker" | "juiz" | "agente" | "bot";

/** Uma linha agregada: o dia, a factory (`null` = sem factory), o papel, quem (especialidade, ou o nome do bot) e as somas. */
export interface Linha {
  dia: string;
  factory: string | null;
  papel: Papel;
  quem: string | null;
  nano: number;
  chamadas: number;
  semPreco: number;
}

/** O `gastos` da resposta de `/api/tokenomics`. `chegada`: read_at − ts das chamadas das últimas três horas, desde o arranque; `null` sem chamada. */
export interface Gastos {
  corte: string | null;
  linhas: Linha[];
  chegada: Medida | null;
}

export interface Recorte {
  de: string;
  ate: string;
  factory: string | null;
}

/** O que a tela mostra para um recorte: os números em nano e as linhas que entram nele. */
export interface Resumo {
  total: number;
  /** dentro das factories: papel que não é bot e factory não nula */
  dentro: number;
  /** conversas com os bots, de dentro ou de fora de factory */
  bots: number;
  /** agentes sem factory (papel que não é bot) */
  avulsos: number;
  /** só o que está dentro das factories */
  porPapel: { supervisor: number; worker: number; juiz: number; agente: number };
  chamadas: number;
  semPreco: number;
  linhas: Linha[];
}

const CENTAVO = 10_000_000;
/** Nomes que não são especialidade declarada (aparecem com o nome, mas não contam). */
const GENERICOS = new Set(["general-purpose", "claude", "Explore", "Plan", "fork"]);

/**
 * Centavos de cada parte, meio para cima. A diferença para o total vai, um centavo por vez, para a parte que o
 * arredondamento mais mudou no sentido da correção (falta: a que mais perdeu; sobra: a que mais ganhou). Empate: a primeira.
 */
export function centavosDe(partes: number[], total: number): number[] {
  const c = partes.map((n) => Math.floor((n + CENTAVO / 2) / CENTAVO));
  // quanto o arredondamento mexeu, em nano (inteiro, sem erro de ponto flutuante): centavos × 10.000.000 − nano
  const mexeu = partes.map((n, i) => c[i]! * CENTAVO - n);
  let falta = Math.floor((total + CENTAVO / 2) / CENTAVO) - c.reduce((s, x) => s + x, 0);
  while (falta !== 0 && partes.length > 0) {
    const passo = Math.sign(falta);
    let i = 0;
    for (let k = 1; k < partes.length; k++) {
      // falta: o menor (mais perdeu); sobra: o maior (mais ganhou). Empate fica com o primeiro.
      if (passo > 0 ? mexeu[k]! < mexeu[i]! : mexeu[k]! > mexeu[i]!) i = k;
    }
    const proximo = c[i]! + passo;
    c[i] = proximo;
    mexeu[i] = mexeu[i]! + passo * CENTAVO;
    falta -= passo;
  }
  return c;
}

/** O recorte: as linhas do período e, com uma factory escolhida, só as dela (a linha de bots não entra). */
export function resumo(gastos: Gastos, { de, ate, factory }: Recorte): Resumo {
  const linhas = gastos.linhas.filter((l) => l.dia >= de && l.dia <= ate && (factory === null || (l.factory === factory && l.papel !== "bot")));
  const soma = (f: (l: Linha) => boolean) => linhas.filter(f).reduce((s, l) => s + l.nano, 0);
  const dentroDe = (papel: Papel) => soma((l) => l.factory !== null && l.papel === papel);
  const dentro = soma((l) => l.factory !== null && l.papel !== "bot");
  const bots = soma((l) => l.papel === "bot");
  const avulsos = soma((l) => l.factory === null && l.papel !== "bot");
  return {
    total: dentro + bots + avulsos,
    dentro,
    bots,
    avulsos,
    porPapel: { supervisor: dentroDe("supervisor"), worker: dentroDe("worker"), juiz: dentroDe("juiz"), agente: dentroDe("agente") },
    chamadas: linhas.reduce((s, l) => s + l.chamadas, 0),
    semPreco: linhas.reduce((s, l) => s + l.semPreco, 0),
    linhas,
  };
}

const outrosDe = (r: Resumo): number => r.porPapel.juiz + r.porPapel.agente;

/**
 * Quanto de cada dólar dentro das factories foi para supervisores e workers, em centavos inteiros (meio para cima).
 * Se arredonda para 100 mas sobra centavo para juízes ou agentes, é 99: nunca se diz "cada centavo" quando não é.
 */
export function parteDeN(r: Resumo): number | null {
  if (r.dentro === 0) return null;
  const pessoas = r.porPapel.supervisor + r.porPapel.worker;
  let n = Math.floor((200 * pessoas + r.dentro) / (2 * r.dentro));
  if (n === 100 && outrosDe(r) > 0) n = 99;
  return n;
}

/** Vale "cada centavo gasto dentro das factories foi para eles": 100 e nenhum juiz ou agente dentro. */
export function todoCentavo(r: Resumo): boolean {
  return parteDeN(r) === 100 && outrosDe(r) === 0;
}

/** Porcentagem de supervisores e workers dentro das factories com especialidade declarada (uma casa); `null` sem gasto deles. */
export function especialidadeDe(r: Resumo): number | null {
  const eles = r.linhas.filter((l) => l.factory !== null && (l.papel === "supervisor" || l.papel === "worker"));
  const total = eles.reduce((s, l) => s + l.nano, 0);
  if (total === 0) return null;
  const declarada = eles.filter((l) => l.quem !== null && !GENERICOS.has(l.quem)).reduce((s, l) => s + l.nano, 0);
  return Math.round((declarada * 1000) / total) / 10;
}
