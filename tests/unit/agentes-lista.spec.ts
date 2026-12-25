// T308 agentes-lista: as funções puras da lista (src/lib/agentes.ts). Dados inventados em tests/fixtures/agentes-lista.ts; a conta de cada número está ao lado.
import { describe, expect, test } from "vitest";
import { dataCurta } from "../../src/components/format";
import { exibe, filtra, ordena, rotuloPapel, separa, tokensTotal } from "../../src/lib/agentes";
import { LINHAS, R1, R2, R3, R4, R5 } from "../fixtures/agentes-lista";

const nomes = (l: { especialidade: string | null }[]) => l.map((x) => x.especialidade);

describe("AL: ordem", () => {
  test("AL-1: custo nos dois sentidos, e o sem dado sempre no fim", () => {
    // custo em US$: R1 90, R3 1, R4 0, R2 sem dado. Desc: 90, 1, 0, sem dado. Asc: 0, 1, 90, sem dado.
    expect(ordena([R1, R2, R3, R4], "custo", -1)).toEqual([R1, R3, R4, R2]);
    expect(ordena([R1, R2, R3, R4], "custo", 1)).toEqual([R4, R3, R1, R2]);
  });
  test("AL-2: empate segue a ordem do servidor, nos dois sentidos", () => {
    // tarefas: R1 2, R2 0, R3 1, R4 0. R2 vem antes de R4 no servidor, então empata primeiro com ele.
    expect(ordena([R1, R2, R3, R4], "tarefas", -1)).toEqual([R1, R3, R2, R4]);
    expect(ordena([R1, R2, R3, R4], "tarefas", 1)).toEqual([R2, R4, R3, R1]);
  });
  test("AL-3: nome em ordem de português (localeCompare pt-BR)", () => {
    // especialidades: dados, frontend, revisão de código, segurança
    expect(nomes(ordena([R1, R2, R3, R4], "nome", 1))).toEqual(["dados", "frontend", "revisão de código", "segurança"]);
    expect(nomes(ordena([R1, R2, R3, R4], "nome", -1))).toEqual(["segurança", "revisão de código", "frontend", "dados"]);
  });
});

describe("AL: busca", () => {
  test("AL-4: cada palavra tem de aparecer (modelo, temperatura e número de tarefa)", () => {
    expect(filtra(LINHAS, "haiku sonnet")).toEqual([R1]); // R1 tem Haiku 5.5 e Sonnet 5.6; R2 e R5 só Haiku
    expect(filtra(LINHAS, "haiku")).toEqual([R1, R2, R5]); // 140 + 71 + 41 chamadas com Haiku
    expect(filtra(LINHAS, "medium")).toEqual([R1, R3, R5]); // temperatura medium: R1 com 88, R3 com 5, R5 com 11; R2 só tem low
    expect(filtra(LINHAS, "117")).toEqual([R3]); // a tarefa 117 só existe em R3
  });
  test("AL-5: sem acento, sem caixa; título de tarefa; sem especialidade; factory e catálogo", () => {
    expect(filtra(LINHAS, "REVISAO carrinho")).toEqual([R3]); // "Revisão do carrinho" é tarefa de R3; R1 tem carrinho mas não revisão
    expect(filtra(LINHAS, "sem especialidade")).toEqual([R5]);
    expect(filtra(LINHAS, "loja aurora")).toEqual([R1, R2]); // R1 pela factory; R2 pelo catálogo de origem
  });
});

describe("AL: números e estados", () => {
  test("AL-6: total de tokens é a soma dos cinco campos; um campo sem dado deixa o total sem dado", () => {
    expect(tokensTotal(R1.tokens)).toBe(132); // 100 + 20 + 3 + 4 + 5
    expect(tokensTotal(R2.tokens)).toBe(15); // 10 + 5
    expect(tokensTotal({ input: 1, output: 1, cacheWriteShort: null, cacheWriteLong: 0, cacheRead: 0 })).toBe(null);
    expect(tokensTotal(null)).toBe(null);
  });
  test("AL-7: nunca chamado (zero provado) e sem dado (falta) são estados diferentes", () => {
    for (const campo of ["tokens", "custo", "modelos", "temperaturas", "mediana", "ultima"] as const) expect(exibe(R4, campo), campo).toBe("nunca");
    expect(exibe(R4, "chamadas")).toBe("valor"); // 0 chamadas é a contagem, não falta
    expect(exibe(R2, "custo")).toBe("sem"); // 71 chamadas sem preço: sem dado, nunca zero
    expect(exibe(R1, "custo")).toBe("valor");
  });
  test("AL-8: sem especialidade fica à parte e não entra na soma dos agentes", () => {
    const { agentes, semEspecialidade } = separa(LINHAS);
    expect(agentes).toEqual([R1, R2, R3, R4]);
    expect(semEspecialidade).toEqual([R5]);
    // chamadas dos agentes: 214 + 71 + 9 + 0 = 294; com a sem especialidade (41): 335
    expect(agentes.reduce((s, x) => s + x.chamadas, 0)).toBe(294);
    expect(agentes.reduce((s, x) => s + x.chamadas, 0) + semEspecialidade[0]!.chamadas).toBe(335);
  });
});

describe("AL: textos", () => {
  test("AL-9: papel em maiúsculas, com o nome da Factory", () => {
    expect(rotuloPapel("sub-worker")).toBe("SUB-WORKER");
    expect(rotuloPapel("supervisor")).toBe("SUPERVISOR");
    expect(rotuloPapel(null)).toBe(null);
  });
  test("AL-10: última vez na hora de São Paulo", () => {
    // 2026-12-25 01:00 UTC é 24/12 às 22:00 em São Paulo (UTC-3)
    expect(dataCurta("2026-12-25T01:00:00.000Z")).toBe("24/12 22:00");
  });
});
