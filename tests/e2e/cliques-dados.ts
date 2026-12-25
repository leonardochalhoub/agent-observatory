// T-20261222-centavo-cliques: dados INVENTADOS para a tela (CL-0 a CL-13). Nenhum nome, valor ou conversa é real.
// Factories: "Padaria Aurora" (padaria) e "Horta Vizinha" (horta). Bot: "atendimento-vale". Dólar em nano: 1 US$ = 1e9.
// A conta de cada número dos testes está no contrato (cvg/tasks/T-20261222-centavo-cliques.md, seção Testes).
import { DADOS_CENTAVO, GASTOS } from "./centavo-dados";

const usd = (dolares: number): number => Math.round(dolares * 1e9);

/** A medida de chegada da fixture: casos de sobra, para mostrar mediana, p90, p99 e casos (CL-7). */
export const CHEGADA = { casos: 120, mediana: 1.5, p90: 12, p99: 30, maior: 45 };

/** A resposta da aba com `gastos` e chegada; o corte é o da chamada mais nova da lista. */
export const DADOS_CLIQUES = { ...DADOS_CENTAVO, gastos: { ...GASTOS, corte: "2026-12-24T14:55:00Z", chegada: CHEGADA } };

/**
 * Oito bots de US$ 1 a US$ 8 no lugar do bot da fixture, para "outros 2 bots" (CL-3). A conta: fora = 36 US$ de bots
 * mais os 0,10 de avulso; no nível de bots, seis nomeados (bot-8 a bot-3) e "outros 2 bots" (bot-1 e bot-2, 3 US$ juntos).
 */
export const DADOS_CLIQUES_BOTS = {
  ...DADOS_CLIQUES,
  gastos: {
    ...DADOS_CLIQUES.gastos,
    linhas: [
      ...GASTOS.linhas.filter((l) => l.papel !== "bot"),
      ...Array.from({ length: 8 }, (_, i) => ({ dia: "2026-12-23", factory: null, papel: "bot", quem: `bot-${i + 1}`, nano: usd(i + 1), chamadas: 1, semPreco: 0 })),
    ],
  },
};

/** Uma chamada da lista, como a rota devolve (`lado` só existe na fixture, para filtrar). */
export interface Chamada {
  id: number;
  em: string;
  lado: "dentro" | "fora";
  papel: string;
  quem: string | null;
  modelo: string | null;
  nano: number | null;
  trace: number;
}

/** Doze chamadas da mais nova para a mais velha. Dentro: 1, 2, 3, 4, 7, 8, 9, 10, 11 e 12; fora: 5 e 6. */
export const CHAMADAS: Chamada[] = [
  { id: 1, em: "2026-12-24T14:50:00Z", lado: "dentro", papel: "supervisor", quem: "revisao-pedidos", modelo: "modelo-a", nano: usd(0.02), trace: 101 },
  { id: 2, em: "2026-12-24T14:40:00Z", lado: "dentro", papel: "worker", quem: "tela-pedidos", modelo: "modelo-b", nano: usd(0.01), trace: 102 },
  { id: 3, em: "2026-12-24T14:30:00Z", lado: "dentro", papel: "worker", quem: null, modelo: "modelo-b", nano: null, trace: 103 },
  { id: 4, em: "2026-12-24T14:20:00Z", lado: "dentro", papel: "supervisor", quem: "revisao-pedidos", modelo: "modelo-a", nano: usd(0.03), trace: 104 },
  { id: 5, em: "2026-12-24T14:10:00Z", lado: "fora", papel: "bot", quem: "bot atendimento-vale", modelo: "modelo-a", nano: usd(0.05), trace: 105 },
  { id: 6, em: "2026-12-24T14:00:00Z", lado: "fora", papel: "avulso", quem: "general-purpose", modelo: "modelo-c", nano: usd(0.001), trace: 106 },
  { id: 7, em: "2026-12-23T14:00:00Z", lado: "dentro", papel: "supervisor", quem: "revisao-pedidos", modelo: "modelo-a", nano: usd(0.04), trace: 107 },
  { id: 8, em: "2026-12-23T13:00:00Z", lado: "dentro", papel: "supervisor", quem: "revisao-pedidos", modelo: "modelo-a", nano: usd(0.02), trace: 108 },
  { id: 9, em: "2026-12-22T12:00:00Z", lado: "dentro", papel: "worker", quem: "tela-pedidos", modelo: "modelo-b", nano: usd(0.015), trace: 109 },
  { id: 10, em: "2026-12-22T11:00:00Z", lado: "dentro", papel: "worker", quem: null, modelo: "modelo-b", nano: usd(0.005), trace: 110 },
  { id: 11, em: "2026-12-18T10:00:00Z", lado: "dentro", papel: "supervisor", quem: "revisao-pedidos", modelo: "modelo-a", nano: usd(0.03), trace: 111 },
  { id: 12, em: "2026-12-23T10:00:00Z", lado: "dentro", papel: "juiz", quem: "revisor-codigo", modelo: "modelo-a", nano: usd(0.003), trace: 112 },
];

/** A chamada que chega durante a página aberta (CL-8): 0,05 US$ a mais, na mesma factory e papel "worker" de "tela-pedidos". */
export const CHAMADA_NOVA: Chamada = { id: 13, em: "2026-12-24T18:10:00Z", lado: "dentro", papel: "worker", quem: "tela-pedidos", modelo: "modelo-b", nano: usd(0.05), trace: 113 };

/** Os gastos depois que a chamada nova entra: o total sobe exatamente 0,05 US$ (17,60 -> 17,65), e o corte passa a 18h10Z. */
export const DADOS_CLIQUES_NOVO = {
  ...DADOS_CLIQUES,
  gastos: {
    ...DADOS_CLIQUES.gastos,
    corte: "2026-12-24T18:10:00Z",
    linhas: [...GASTOS.linhas, { dia: "2026-12-24", factory: "padaria", papel: "worker", quem: "tela-pedidos", nano: usd(0.05), chamadas: 1, semPreco: 0 }],
  },
};

/**
 * O mock da rota `/api/tokenomics/chamadas`: filtra e corta como a rota real. `corte` (só chamada até ele), `lado`, `papel`,
 * `quem` (ausente = qualquer; vazio = sem especialidade) e `quantas` (5 ou 10). Devolve o formato de `chamadasRecentes`.
 */
export function chamadasDe(url: URL, base: Chamada[] = CHAMADAS): { chamadas: Omit<Chamada, "lado">[]; olhadas: number; parcial: boolean } {
  const p = url.searchParams;
  const corte = Date.parse(p.get("corte") ?? "2999-01-01T00:00:00Z");
  const lado = p.get("lado");
  const papel = p.get("papel");
  const quem = p.get("quem");
  const quantas = Number(p.get("quantas") ?? "5");
  const achadas = base
    .filter((c) => Date.parse(c.em) <= corte)
    .filter((c) => !lado || c.lado === lado)
    .filter((c) => !papel || c.papel === papel)
    .filter((c) => quem === null || (quem === "" ? c.quem === null : c.quem === quem))
    .sort((a, b) => Date.parse(b.em) - Date.parse(a.em));
  const chamadas = achadas.slice(0, quantas).map(({ lado: _l, ...resto }) => resto);
  return { chamadas, olhadas: base.length, parcial: false };
}
