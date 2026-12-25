// Pertença das histórias às sprints: contas puras, sem arquivo e sem banco.
// A base de uma sprint é o que a revisão anterior levou adiante (destino `proxima`); depois, as linhas de entrada e saída da sprint.
// `depois` vale só para a sprint aberta: a entrada é posterior ao início dela. Sem início, nada é marcado.
import { proximaSprint, type SprintRef } from "./sprint";

export interface Membro {
  numero: number;
  /** entrou depois do começo da sprint aberta */
  depois: boolean;
}
/** Uma linha de pertença, sem a factory (a conta já a filtrou). */
export interface LinhaDePertenca {
  tipo: "historia-entrou" | "historia-saiu";
  ano: number;
  numero: number;
  historia: number;
  em: string;
}
/** O que a base precisa de uma revisão: a sprint e as não terminadas com o destino (`proxima` ou `backlog`). */
export interface RevisaoDaBase extends SprintRef {
  naoTerminadas: { numero: number; destino: string }[];
}

/** As histórias que a revisão anterior levou adiante, só se a sprint `alvo` é a seguinte a ela. */
export function levadasPara(ultima: RevisaoDaBase | undefined, alvo: SprintRef): number[] {
  if (ultima === undefined) return [];
  const seguinte = proximaSprint(ultima);
  if (seguinte.ano !== alvo.ano || seguinte.numero !== alvo.numero) return [];
  return ultima.naoTerminadas.filter((h) => h.destino === "proxima").map((h) => h.numero);
}

/**
 * Os membros da sprint `alvo`: a base mais as linhas dela, em ordem de número. Quem já está não muda com outra entrada;
 * quem sai e volta entra de novo com a marca do novo instante.
 */
export function membrosDe(base: number[], alvo: SprintRef, linhas: LinhaDePertenca[], iniciouEm: string | null): Membro[] {
  const quem = new Map<number, boolean>(base.map((n) => [n, false]));
  const inicio = iniciouEm === null ? null : Date.parse(iniciouEm);
  for (const l of linhas) {
    if (l.ano !== alvo.ano || l.numero !== alvo.numero) continue;
    if (l.tipo === "historia-saiu") quem.delete(l.historia);
    else if (!quem.has(l.historia)) quem.set(l.historia, inicio !== null && Date.parse(l.em) > inicio);
  }
  return [...quem].map(([numero, depois]) => ({ numero, depois })).sort((a, b) => a.numero - b.numero);
}
