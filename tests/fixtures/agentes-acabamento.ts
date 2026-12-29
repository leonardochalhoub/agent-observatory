// Acabamento da lista de Agentes (tarefa 389): linhas inventadas na forma de SessaoAgentes. Nomes, tarefas e projetos são de mentira ("Loja Aurora").
import type { SessaoAgentes } from "../../src/server/agentes";

const sessao = (o: Partial<SessaoAgentes> & Pick<SessaoAgentes, "sessaoId">): SessaoAgentes => ({
  nome: null, papel: "worker", especialidade: null, modelos: [], esforcos: [], nanoUsd: 0, tarefas: [], ...o,
});

// especialidade com nome curto: `agentspec:architect:genai-architect` aparece como `genai-architect`
export const ARI = sessao({
  sessaoId: "fixture-ari", nome: "Ari da Loja Aurora", papel: "worker",
  especialidade: "agentspec:architect:genai-architect", modelos: ["Haiku 5.5"], esforcos: ["high"],
  nanoUsd: 1_000_000_000, tarefas: [{ numero: 701, titulo: "Vitrine Aurora" }],
});
export const BIA = sessao({
  sessaoId: "fixture-bia", nome: "Bia da Loja Aurora", papel: "executor",
  especialidade: "agentspec:test:test-generator", modelos: ["Sonnet 5.6"], esforcos: ["medium"],
  nanoUsd: 0, tarefas: [{ numero: 702, titulo: "Estoque Aurora" }],
});

// o gênero do papel vem do primeiro nome: Elisa é feminina, Davi é masculino
export const ELISA = sessao({ sessaoId: "fixture-elisa", nome: "Elisa da Loja Aurora", papel: "supervisor" });
export const DAVI = sessao({ sessaoId: "fixture-davi", nome: "Davi da Loja Aurora", papel: "supervisor" });

/** n agentes inventados ("Agente 001 da Loja Aurora"): com 650, a página mostra "1–20 de 650". */
export function agentesInventados(n: number): SessaoAgentes[] {
  return Array.from({ length: n }, (_, i) => {
    const k = String(i + 1).padStart(3, "0");
    return sessao({
      sessaoId: `fixture-${k}`, nome: `Agente ${k} da Loja Aurora`, papel: "worker",
      especialidade: i % 2 ? "agentspec:test:test-generator" : "agentspec:architect:genai-architect",
      modelos: ["Haiku 5.5"], esforcos: ["medium"], nanoUsd: 1_000_000_000,
      tarefas: [{ numero: 1000 + i, titulo: `Tarefa ${k} Aurora` }],
    });
  });
}
