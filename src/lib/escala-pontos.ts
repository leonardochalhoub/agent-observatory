// Agile, pontos do dono: as três escalas, o tempo de cada número da de 1 a 5, a faixa de cada número e a comparação com o tempo medido.
// Pura: serve no servidor (árvore, rota, painel) e na tela. Valor só vale na escala em que foi dado: não há conversão.
import type { Medida } from "./medidas";

export const ESCALAS = ["fib", "cinco", "fib5"] as const;
export type Escala = (typeof ESCALAS)[number];

/** Os valores de cada escala. `fib` é a atual (a da Factory, `ESCALA` do registro); `cinco` vai de 1 a 5; `fib5` é Fibonacci até 5. */
export const VALORES: Record<Escala, readonly number[]> = {
  fib: [1, 2, 3, 5, 8, 13, 21],
  cinco: [1, 2, 3, 4, 5],
  fib5: [1, 2, 3, 5],
};

/** Dia útil = 8 h = 480 min. A spec não diz a duração; é a proposta das Open Questions 2. */
export const DIA_UTIL = 480;

/** Até quantos minutos vai cada número da escala de 1 a 5: 1 = 30 min; 2 = 4 h (240); 3 = 2 dias úteis (960); 4 = 1 semana, 5 dias (2400); 5 = sprint, 10 dias (4800). */
export const ATE_CINCO: Readonly<Record<number, number>> = { 1: 30, 2: 4 * 60, 3: 2 * DIA_UTIL, 4: 5 * DIA_UTIL, 5: 10 * DIA_UTIL };

export interface Faixa {
  desde: number;
  ate: number;
}
export type Classe = "abaixo" | "dentro" | "acima";
/** Faixas de tamanho da escala atual, pela chave do valor (a da Factory). */
export type Faixas = Record<string, Medida | undefined>;
export interface Comparacao {
  voce: Classe | null;
  nos: Classe | null;
  faixaVoce: Faixa | null;
  faixaNos: Faixa | null;
}

/** O valor existe na escala. Escala desconhecida, texto ou número fora da lista não valem. */
export function valorValido(valor: unknown, escala: unknown): valor is number {
  return ESCALAS.includes(escala as Escala) && typeof valor === "number" && VALORES[escala as Escala].includes(valor);
}

/** A faixa de um número da escala de 1 a 5: começa onde acaba a do número de antes; o 1 começa em zero. */
export function faixaCinco(valor: number): Faixa {
  return { desde: valor === 1 ? 0 : ATE_CINCO[valor - 1]!, ate: ATE_CINCO[valor]! };
}

/** A faixa de um tamanho da escala atual: da mediana ao p90; com menos de dez casos (sem p90), até o maior. */
export function faixaDaMedida(medida: Medida): Faixa {
  return { desde: medida.mediana, ate: medida.p90 ?? medida.maior };
}

/** A faixa de um valor: a da tabela na escala de 1 a 5; nas outras, a das concluídas daquele tamanho. Sem nenhuma, `null`: nunca zero. */
export function faixaDo(valor: number, escala: Escala, faixas: Faixas): Faixa | null {
  if (escala === "cinco") return faixaCinco(valor);
  const medida = faixas[String(valor)];
  return medida ? faixaDaMedida(medida) : null;
}

/** Onde cai o tempo medido: abaixo, dentro (os dois limites valem) ou acima da faixa. */
export function classe(medido: number, faixa: Faixa): Classe {
  if (medido < faixa.desde) return "abaixo";
  if (medido > faixa.ate) return "acima";
  return "dentro";
}

/**
 * A comparação do tempo medido com a faixa do dono e a do nosso. Sem tempo medido ou sem valor do dono, não há comparação (`null`).
 * Sem o nosso, o lado nosso fica `null`. Cada lado sem faixa também fica `null`.
 */
export function comparar(medidoMin: number | null, dono: { valor: number; escala: Escala } | null, nosso: number | null, faixas: Faixas): Comparacao | null {
  if (medidoMin === null || dono === null) return null;
  const faixaVoce = faixaDo(dono.valor, dono.escala, faixas);
  const faixaNos = nosso === null ? null : faixaDo(nosso, "fib", faixas);
  return {
    voce: faixaVoce === null ? null : classe(medidoMin, faixaVoce),
    nos: faixaNos === null ? null : classe(medidoMin, faixaNos),
    faixaVoce,
    faixaNos,
  };
}

/** Acima de 5, ou 5 na escala atual, a história vira épico. Um 5 da escala de 1 a 5 não pede (Open Questions 7). */
export function pedeEpico(valor: number, escala: Escala): boolean {
  return valor > 5 || (valor === 5 && escala === "fib");
}
