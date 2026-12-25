// T-20261225-centavo-primeiro-nivel: `gastos` INVENTADO para a tela (CP-1 a CP-6). Nenhum nome, valor ou conversa é real.
// Factories: "Padaria Aurora" (padaria) e "Horta Vizinha" (horta). Bot: "atendimento-vale". Dólar em nano: 1 US$ = 1e9.
// A conta de cada número dos testes está no contrato (cvg/tasks/T-20261225-centavo-primeiro-nivel.md, seção Testes).
import { DADOS, JANELA } from "./tokenomics-dados";

const usd = (dolares: number): number => Math.round(dolares * 1e9);

export const GASTOS = {
  corte: "2026-12-24T11:55:00-03:00",
  linhas: [
    { dia: "2026-12-18", factory: "padaria", papel: "supervisor", quem: "revisao-pedidos", nano: usd(3), chamadas: 30, semPreco: 0 },
    { dia: "2026-12-22", factory: "padaria", papel: "supervisor", quem: "revisao-pedidos", nano: usd(4), chamadas: 40, semPreco: 0 },
    { dia: "2026-12-22", factory: "padaria", papel: "worker", quem: "tela-pedidos", nano: usd(1.5), chamadas: 15, semPreco: 0 },
    { dia: "2026-12-22", factory: "padaria", papel: "worker", quem: null, nano: usd(0.5), chamadas: 5, semPreco: 1 },
    { dia: "2026-12-23", factory: "horta", papel: "supervisor", quem: "revisao-pedidos", nano: usd(2), chamadas: 20, semPreco: 0 },
    { dia: "2026-12-23", factory: "horta", papel: "juiz", quem: "revisor-codigo", nano: usd(0.3), chamadas: 3, semPreco: 0 },
    { dia: "2026-12-23", factory: "horta", papel: "agente", quem: "general-purpose", nano: usd(0.2), chamadas: 2, semPreco: 0 },
    { dia: "2026-12-23", factory: null, papel: "bot", quem: "bot atendimento-vale", nano: usd(5), chamadas: 50, semPreco: 0 },
    { dia: "2026-12-24", factory: "padaria", papel: "worker", quem: "tela-pedidos", nano: usd(1), chamadas: 10, semPreco: 0 },
    { dia: "2026-12-24", factory: null, papel: "agente", quem: "general-purpose", nano: usd(0.1), chamadas: 1, semPreco: 0 },
  ],
  chegada: null,
};

/** A resposta da aba com o campo novo. A janela é a de `tokenomics-dados.ts` (18/12 a 24/12). */
export const DADOS_CENTAVO = { ...DADOS, janela: JANELA, gastos: GASTOS };
