// F26 folha tarefas-lista: a ordem dos cartões, o que diz quem ainda não tem execução e as opções de quantas mostrar.
import { describe, expect, it } from "vitest";
import { opcoes, ordena, semExecucao } from "../../src/lib/tarefas-lista";

const t = (numero: number, estado: string | null, atualizadaEm: string | null, criadaEm: string | null = null) => ({ numero, estado, atualizadaEm, criadaEm });

describe("lista de tarefas", () => {
  it("TL-1: por situação, o que espera você vem primeiro; dentro dela, a mexida por último primeiro", () => {
    const lista = [t(1, "done", "2026-12-22T12:00:00Z"), t(2, "planned", "2026-12-22T11:00:00Z"), t(3, "in_progress", "2026-12-20T10:00:00Z"), t(4, "needs_you", "2026-12-01T10:00:00Z"), t(5, "canceled", "2026-12-22T13:00:00Z"), t(6, "waiting", "2026-12-22T09:00:00Z"), t(7, "in_progress", "2026-12-22T10:00:00Z"), t(8, "novo", "2026-12-22T14:00:00Z")];
    expect(ordena(lista, "situacao").map((x) => x.numero)).toEqual([4, 7, 3, 6, 2, 1, 5, 8]);
    expect(lista.map((x) => x.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("TL-2: mais recentes ignora a situação; sem atualização vale a criação, e o empate fica com o número maior", () => {
    const lista = [t(1, "done", null, "2026-12-22T12:00:00Z"), t(2, "needs_you", "2026-12-20T10:00:00Z"), t(3, "done", "2026-12-22T12:00:00Z"), t(4, "done", null)];
    expect(ordena(lista, "recentes").map((x) => x.numero)).toEqual([3, 1, 2, 4]);
  });

  it("TL-3: sem execução, planejada está na fila e a em andamento espera a primeira; as outras não dizem nada", () => {
    expect(["planned", "in_progress", "waiting", "done", null].map(semExecucao)).toEqual(["Na fila", "Esperando a primeira execução", null, null, null]);
  });

  it("TL-4: 10, 25, 50 e tudo, só as opções que mudam alguma coisa", () => {
    expect([0, 10, 11, 25, 26, 65].map(opcoes)).toEqual([[], [], [10, 11], [10, 25], [10, 25, 26], [10, 25, 50, 65]]);
  });
});
