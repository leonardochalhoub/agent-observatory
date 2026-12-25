// T308 agentes-lista: linhas inventadas da conta de agentes (a forma de LinhaDoAgente). Dados de mentira ("Loja Aurora", "Painel Aurora"); a conta de cada número está ao lado.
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

// custo em nano dólar: 1 US$ = 1.000.000.000. Modelos somam 90 US$ (60 + 30); temperaturas somam 90 US$ (40 + 35 + 15).
export const R1 = L({
  especialidade: "frontend",
  papel: "worker",
  origem: "biblioteca",
  chamadas: 214, // 214 = 140 + 74 (modelos) = 96 + 88 + 30 (temperaturas)
  chamadasModelo: 214,
  tarefas: [{ numero: 101, titulo: "Carrinho com frete" }, { numero: 102, titulo: "Vitrine" }], // 2 tarefas
  tokens: { input: 100, output: 20, cacheWriteShort: 3, cacheWriteLong: 4, cacheRead: 5 }, // 100 + 20 + 3 + 4 + 5 = 132; cache = 3 + 4 + 5 = 12
  nanoUsd: 90_000_000_000, // 90 US$
  modelos: [
    { modelo: "Haiku 5.5", chamadas: 140, nanoUsd: 60_000_000_000, semPreco: 0 },
    { modelo: "Sonnet 5.6", chamadas: 74, nanoUsd: 30_000_000_000, semPreco: 0 },
  ],
  temperaturas: [
    { temperatura: "low", chamadas: 96, nanoUsd: 40_000_000_000 },
    { temperatura: "medium", chamadas: 88, nanoUsd: 35_000_000_000 },
    { temperatura: "high", chamadas: 30, nanoUsd: 15_000_000_000 },
  ],
  ultimaVez: "2026-12-24T22:58:00.000Z",
  tempo: { casos: 201, mediana: 1080, p90: 3120, p99: 5760, maior: 9000 }, // segundos: 18 min; p90 52 min; p99 96 min (1 h 36)
  projetos: ["Loja Aurora"],
  factories: ["Loja Aurora"],
});

// sem preço: os 71 chamadas não têm preço, então o custo é sem dado (nunca zero)
export const R2 = L({
  especialidade: "dados",
  papel: "worker",
  origem: "Loja Aurora",
  chamadas: 71,
  chamadasModelo: 71,
  tokens: { input: 10, output: 5, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0 }, // 15
  nanoUsd: null,
  semPreco: 71,
  modelos: [{ modelo: "Haiku 5.5", chamadas: 71, nanoUsd: null, semPreco: 71 }],
  temperaturas: [{ temperatura: "low", chamadas: 71, nanoUsd: null }],
  ultimaVez: "2026-12-23T11:36:00.000Z",
  tempo: { casos: 66, mediana: 960, p90: 2640, p99: 4740, maior: 6000 }, // mediana 16 min
  projetos: ["Loja Aurora"],
  factories: ["Loja Aurora"],
});

// 9 chamadas; 4 casos de tempo (menos de 10: mostra o maior, não p90 nem p99)
export const R3 = L({
  especialidade: "revisão de código",
  papel: "worker",
  origem: "biblioteca",
  chamadas: 9,
  chamadasModelo: 9,
  tarefas: [{ numero: 117, titulo: "Revisão do carrinho" }],
  tokens: { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0 }, // 2
  nanoUsd: 1_000_000_000, // 1 US$
  modelos: [{ modelo: "Sonnet 5.6", chamadas: 9, nanoUsd: 1_000_000_000, semPreco: 0 }],
  temperaturas: [
    { temperatura: "medium", chamadas: 5, nanoUsd: 600_000_000 },
    { temperatura: "high", chamadas: 4, nanoUsd: 400_000_000 },
  ],
  ultimaVez: "2026-12-20T14:00:00.000Z",
  tempo: { casos: 4, mediana: 600, p90: null, p99: null, maior: 900 }, // maior 15 min
  projetos: ["Painel Aurora"],
  factories: ["Painel Aurora"],
});

// nunca chamado: catálogo sem execução no período (zero provado); papel e última vez não existem
export const R4 = L({ especialidade: "segurança", origem: "biblioteca" });

// sem especialidade: falha de registro, fora dos agentes
export const R5 = L({
  especialidade: null,
  semEspecialidade: true,
  papel: "worker",
  chamadas: 41,
  chamadasModelo: 41,
  tokens: { input: 1000, output: 100, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0 }, // 1.100
  nanoUsd: 2_000_000_000, // 2 US$
  modelos: [{ modelo: "Haiku 5.5", chamadas: 41, nanoUsd: 2_000_000_000, semPreco: 0 }],
  temperaturas: [
    { temperatura: "low", chamadas: 30, nanoUsd: 1_400_000_000 },
    { temperatura: "medium", chamadas: 11, nanoUsd: 600_000_000 },
  ],
  ultimaVez: "2026-12-24T21:30:00.000Z",
  tempo: { casos: 38, mediana: 1140, p90: 3300, p99: 5880, maior: 6600 },
});

/** Ordem do servidor (B-14 da conta): chamadas maior primeiro; a tela usa esta lista como ordem de empate. */
export const LINHAS: LinhaDoAgente[] = [R1, R2, R3, R4, R5];

/** Somas da lista, conferidas à mão: chamadas dos agentes 214 + 71 + 9 + 0 = 294; com a sem especialidade 335.
 *  Tokens de todas as linhas: 132 + 15 + 2 + 0 + 1.100 = 1.249. Custo: 90 + (sem dado) + 1 + 0 + 2 = 93 US$, 1 sem dado fora da soma. */
