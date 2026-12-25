// T308 agentes-desenho: 30 agentes inventados (mais uma linha sem especialidade) para medir o começo da tela em 1272, 984 e 390. Nomes "especialidade-NN"; modelos com o nome cru da conta ("claude-haiku-5-5"), como chega do servidor. Números de mentira; a conta de cada número está ao lado.
import type { LinhaDoAgente } from "../../src/server/agentes";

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

// 28 agentes com chamadas (389 a 92), 2 nunca chamados (os de número 29 e 30)
const linhas: LinhaDoAgente[] = [];
for (let i = 1; i <= 30; i++) {
  const nunca = i > 28;
  const chamadas = nunca ? 0 : 400 - i * 11; // 389 (i=1) até 92 (i=28)
  const papel = nunca ? null : i % 3 === 0 ? "supervisor" : "worker";
  linhas.push(
    L({
      especialidade: `especialidade-${String(i).padStart(2, "0")}`,
      papel,
      origem: "biblioteca",
      chamadas,
      chamadasModelo: chamadas,
      // tokens: total = entrada + saída + cache (1.000 · i + 100 · i + 10 · i = 1.110 · i)
      tokens: { input: 1000 * i, output: 100 * i, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 10 * i },
      nanoUsd: nunca ? null : 2_000_000_000 * i,
      semPreco: 0,
      // dois modelos quando o número é par (no máximo dois: a linha não mostra "+N" nesta fixture)
      modelos: nunca
        ? []
        : i % 2 === 0
          ? [
              { modelo: "claude-haiku-5-5", chamadas: chamadas - 3, nanoUsd: null, semPreco: 0 },
              { modelo: "claude-sonnet-5-6", chamadas: 3, nanoUsd: null, semPreco: 0 },
            ]
          : [{ modelo: "claude-haiku-5-5", chamadas, nanoUsd: null, semPreco: 0 }],
      temperaturas: nunca ? [] : [{ temperatura: "low", chamadas, nanoUsd: null }],
      ultimaVez: nunca ? null : "2026-12-24T12:00:00.000Z",
      tempo: nunca ? null : { casos: 12, mediana: 600, p90: 1200, p99: 1800, maior: 1800 },
    }),
  );
}
// linha sem especialidade: 41 execuções, fora dos agentes e à parte na lista
linhas.push(
  L({
    especialidade: null,
    semEspecialidade: true,
    papel: "worker",
    chamadas: 41,
    chamadasModelo: 41,
    tokens: { input: 1000, output: 100, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0 },
    nanoUsd: 2_000_000_000,
    modelos: [{ modelo: "claude-haiku-5-5", chamadas: 41, nanoUsd: 2_000_000_000, semPreco: 0 }],
    temperaturas: [{ temperatura: "low", chamadas: 41, nanoUsd: 2_000_000_000 }],
    ultimaVez: "2026-12-24T09:00:00.000Z",
    tempo: { casos: 38, mediana: 1140, p90: 3300, p99: 5880, maior: 6600 },
  }),
);

export const MUITOS: LinhaDoAgente[] = linhas;
/** Os 30 agentes com especialidade: 28 chamados e 2 nunca chamados (contagem da linha-resumo). */
export const AGENTES_MUITOS = 30;
