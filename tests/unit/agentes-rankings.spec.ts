// T308 agentes-rankings: as contas dos três rankings (src/lib/rankings.ts) com as linhas inventadas de tests/fixtures/agentes-rankings.ts. A conta de cada número está ao lado.
import { describe, expect, test } from "vitest";
import { ranking, type Grupo } from "../../src/lib/rankings";
import { LINHAS_RANK, R4, S2, TOTAL } from "../fixtures/agentes-rankings";

const GRUPOS: Grupo[] = ["papel", "supervisor", "worker"];

describe("RK: os três rankings", () => {
  test("RK-U1: papéis mais chamados, pelo número de chamadas, com posição", () => {
    // conta: worker 214 + 71 + 9 + 41 = 335 (a sem especialidade conta como worker); supervisor 30 + 30 = 60
    const papel = ranking(LINHAS_RANK, "papel");
    expect(papel.itens.map((i) => i.chave)).toEqual(["worker", "supervisor"]);
    expect(papel.itens.map((i) => i.chamadas)).toEqual([335, 60]);
    expect(papel.itens.map((i) => i.posicao)).toEqual([1, 2]);
  });

  test("RK-U2: supervisores e workers por especialidade; empate segue a ordem do servidor; sem especialidade sem posição", () => {
    // supervisores: planejamento e arquitetura empatam em 30; S1 vem antes de S2 no servidor, então fica em 1.º
    const sup = ranking(LINHAS_RANK, "supervisor");
    expect(sup.itens.map((i) => i.chave)).toEqual(["planejamento", "arquitetura"]);
    expect(sup.itens.map((i) => i.posicao)).toEqual([1, 2]);
    expect(sup.semEspecialidade).toBe(0);
    // workers: frontend 214, dados 71, revisão 9; a sem especialidade (41 execuções) fica no fim, sem posição, e a conta diz quantas
    const work = ranking(LINHAS_RANK, "worker");
    expect(work.itens.map((i) => i.chave)).toEqual(["frontend", "dados", "revisão de código", null]);
    expect(work.itens.map((i) => i.posicao)).toEqual([1, 2, 3, null]);
    expect(work.semEspecialidade).toBe(41);
  });

  test("RK-U3: a soma de cada ranking de papéis bate com o total da lista (B-15 da lista)", () => {
    // conta: chamadas 214 + 71 + 9 + 41 + 30 + 30 = 395; tokens 2.109; custo 105 US$ com 101 sem preço (TOTAL, em agentes-rankings.ts)
    const itens = ranking(LINHAS_RANK, "papel").itens;
    expect(itens.reduce((s, i) => s + i.chamadas, 0)).toBe(TOTAL.chamadas);
    expect(itens.reduce((s, i) => s + (i.tokens ?? 0), 0)).toBe(TOTAL.tokens);
    expect(itens.reduce((s, i) => s + (i.nanoUsd ?? 0), 0)).toBe(TOTAL.nanoUsd);
    expect(itens.reduce((s, i) => s + i.semPreco, 0)).toBe(TOTAL.semPreco);
  });

  test("RK-U4: custo sem preço é nulo, nunca zero; parcial conta as chamadas sem preço", () => {
    // dados (71 chamadas, sem preço) e arquitetura (30, sem preço): custo nulo
    const work = ranking(LINHAS_RANK, "worker");
    expect(work.itens.find((i) => i.chave === "dados")!.nanoUsd).toBeNull();
    expect(work.itens.find((i) => i.chave === "dados")!.semPreco).toBe(71);
    const sup = ranking(LINHAS_RANK, "supervisor");
    expect(sup.itens.find((i) => i.chave === "arquitetura")!.nanoUsd).toBeNull();
    // worker na visão de papéis: 90 + 1 + 2 = 93 US$, parcial com 71 sem dado
    const worker = ranking(LINHAS_RANK, "papel").itens.find((i) => i.chave === "worker")!;
    expect(worker.nanoUsd).toBe(93_000_000_000);
    expect(worker.semPreco).toBe(71);
  });

  test("RK-U5: nunca chamado fica fora dos três rankings e é contado à parte", () => {
    // R4 (segurança) tem 0 chamadas: 1 nunca chamado, em qualquer ranking; nenhum item tem 0 chamadas
    for (const g of GRUPOS) {
      const r = ranking(LINHAS_RANK, g);
      expect(r.naoChamados).toBe(1);
      expect(r.itens.every((i) => i.chamadas > 0)).toBe(true);
      expect(r.itens.flatMap((i) => i.linhas)).not.toContain(R4);
    }
    // S2 (arquitetura) não tem preço: o custo dela é sem dado, mas as 30 chamadas contam no ranking
    expect(ranking(LINHAS_RANK, "supervisor").itens.flatMap((i) => i.linhas)).toContain(S2);
  });
});
