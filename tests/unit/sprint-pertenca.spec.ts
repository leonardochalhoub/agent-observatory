// Tarefa 305, pertença das histórias às sprints: as contas puras de `src/lib/sprint-pertenca.ts`. Dados inventados ("Loja Aurora", histórias 101 a 104).
// Regra: a base é o que a revisão anterior levou adiante (destino "proxima"); depois, as linhas da sprint na ordem do arquivo.
// Entrada depois do começo = linha com instante posterior ao início da sprint (D4). Sem início, nada é marcado.
import { describe, expect, test } from "vitest";
import { levadasPara, membrosDe, type LinhaDePertenca } from "../../src/lib/sprint-pertenca";

const SPRINT_26 = { ano: 2026, numero: 26 };
const SPRINT_27 = { ano: 2026, numero: 27 };
// revisão da Sprint 26: 102 segue adiante, 103 volta ao backlog, 101 foi feita (não entra na conta)
const REVISAO_26 = {
  ano: 2026,
  numero: 26,
  naoTerminadas: [
    { numero: 102, destino: "proxima" },
    { numero: 103, destino: "backlog" },
  ],
};

const entrou = (historia: number, numero: number, em: string): LinhaDePertenca => ({ tipo: "historia-entrou", ano: 2026, numero, historia, em });
const saiu = (historia: number, numero: number, em: string): LinhaDePertenca => ({ tipo: "historia-saiu", ano: 2026, numero, historia, em });

describe("base da sprint: o que a revisão anterior levou adiante", () => {
  test("a próxima sprint recebe só as não terminadas com destino proxima", () => {
    // 102 é "proxima" e a revisão é da 26, então a 27 recebe [102]; 103 foi ao backlog
    expect(levadasPara(REVISAO_26, SPRINT_27)).toEqual([102]);
  });

  test("a própria sprint da revisão não recebe nada, e sem revisão a base é vazia", () => {
    expect(levadasPara(REVISAO_26, SPRINT_26)).toEqual([]);
    expect(levadasPara(undefined, SPRINT_27)).toEqual([]);
  });
});

describe("membros: base mais as linhas da sprint, na ordem do arquivo", () => {
  test("sem linhas, a sprint tem só a base, sem marca de entrada depois do começo", () => {
    expect(membrosDe([102], SPRINT_27, [], null)).toEqual([{ numero: 102, depois: false }]);
  });

  test("entrada antes do começo não é marcada; depois do começo é (A-4, D4)", () => {
    // início 28/12 11:00 UTC; 104 entrou antes (27/12) e 105 entrou depois (28/12 12:00 UTC, uma hora depois)
    const linhas = [entrou(104, 27, "2026-12-27T12:00:00.000Z"), entrou(105, 27, "2026-12-28T12:00:00.000Z")];
    expect(membrosDe([], SPRINT_27, linhas, "2026-12-28T11:00:00.000Z")).toEqual([
      { numero: 104, depois: false },
      { numero: 105, depois: true },
    ]);
  });

  test("entrar de novo na mesma sprint não muda quem já está (sem linha duplicada na conta)", () => {
    const linhas = [entrou(102, 27, "2026-12-28T12:00:00.000Z")];
    expect(membrosDe([102], SPRINT_27, linhas, "2026-12-28T11:00:00.000Z")).toEqual([{ numero: 102, depois: false }]);
  });

  test("tirar e pôr de volta: a história sai da conta e volta com a marca do novo instante", () => {
    // 102 estava na base; saiu e entrou de novo depois do começo: volta marcada
    const linhas = [saiu(102, 27, "2026-12-28T11:30:00.000Z"), entrou(102, 27, "2026-12-28T12:00:00.000Z")];
    expect(membrosDe([102], SPRINT_27, linhas, "2026-12-28T11:00:00.000Z")).toEqual([{ numero: 102, depois: true }]);
  });

  test("linha de outra sprint não conta, e sem início nada é marcado", () => {
    const linhas = [entrou(104, 26, "2026-12-28T12:00:00.000Z")];
    expect(membrosDe([], SPRINT_27, linhas, null)).toEqual([]);
    expect(membrosDe([], SPRINT_26, [entrou(104, 26, "2026-12-28T12:00:00.000Z")], null)).toEqual([{ numero: 104, depois: false }]);
  });
});
