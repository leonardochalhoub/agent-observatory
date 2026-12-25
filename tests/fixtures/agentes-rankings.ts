// T308 agentes-rankings: linhas inventadas da conta de agentes para os três rankings. As cinco da lista (R1 a R5) vêm de agentes-lista.ts; S1 e S2 são os supervisores novos. Dados de mentira ("Loja Aurora", "Painel Aurora"); a conta de cada número está ao lado.
import type { LinhaDoAgente } from "../../src/server/agentes";
import { R1, R2, R3, R4, R5 } from "./agentes-lista";

export { R1, R2, R3, R4, R5 };

const VAZIA: LinhaDoAgente = {
  especialidade: null,
  papel: null,
  semEspecialidade: false,
  chamadas: 0,
  chamadasModelo: 0,
  tarefas: [],
  tokens: { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0 },
  nanoUsd: 0,
  semPreco: 0,
  modelos: [],
  temperaturas: [],
  ultimaVez: null,
  tempo: null,
  formas: [],
  descricao: null,
  origem: null,
  projetos: [],
  factories: [],
};
const L = (o: Partial<LinhaDoAgente>): LinhaDoAgente => ({ ...VAZIA, ...o });

// supervisor, 30 chamadas, 560 tokens (500 + 50 + 10 de leitura de cache), 12 US$ com preço em tudo
export const S1 = L({
  especialidade: "planejamento",
  papel: "supervisor",
  origem: "biblioteca",
  chamadas: 30,
  chamadasModelo: 30,
  tarefas: [{ numero: 120, titulo: "Plano da semana" }],
  tokens: { input: 500, output: 50, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 10 },
  nanoUsd: 12_000_000_000,
  modelos: [{ modelo: "Sonnet 5.6", chamadas: 30, nanoUsd: 12_000_000_000, semPreco: 0 }],
  temperaturas: [{ temperatura: "high", chamadas: 30, nanoUsd: 12_000_000_000 }],
  ultimaVez: "2026-12-24T18:00:00.000Z",
  tempo: { casos: 25, mediana: 1500, p90: 3600, p99: 6000, maior: 6600 },
  projetos: ["Loja Aurora"],
  factories: ["Loja Aurora"],
});

// supervisor, 30 chamadas, mesmo número de S1: empate, a ordem do servidor decide (S1 antes). Sem preço: custo sem dado, nunca zero.
export const S2 = L({
  especialidade: "arquitetura",
  papel: "supervisor",
  origem: "biblioteca",
  chamadas: 30,
  chamadasModelo: 30,
  tokens: { input: 290, output: 10, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0 }, // 300
  nanoUsd: null,
  semPreco: 30,
  modelos: [{ modelo: "Haiku 5.5", chamadas: 30, nanoUsd: null, semPreco: 30 }],
  temperaturas: [{ temperatura: "low", chamadas: 30, nanoUsd: null }],
  ultimaVez: "2026-12-23T09:00:00.000Z",
  tempo: { casos: 4, mediana: 720, p90: null, p99: null, maior: 900 },
  projetos: ["Painel Aurora"],
  factories: ["Painel Aurora"],
});

/** Ordem do servidor: R1, R2, R3, R4 (nunca chamada), R5 (sem especialidade), S1, S2. */
export const LINHAS_RANK: LinhaDoAgente[] = [R1, R2, R3, R4, R5, S1, S2];

/** Conta dos totais (a lista de agentes soma a mesma coisa em B-15, com a sem especialidade):
 *  chamadas: workers 214 + 71 + 9 + 41 = 335; supervisores 30 + 30 = 60; total 395.
 *  tokens: 132 + 15 + 2 + 1.100 + 560 + 300 = 2.109.
 *  custo: 90 + 1 + 2 + 12 = 105 US$, com 101 chamadas sem preço (71 de workers e 30 de supervisor). */
export const TOTAL = { chamadas: 395, tokens: 2109, nanoUsd: 105_000_000_000, semPreco: 101 };
