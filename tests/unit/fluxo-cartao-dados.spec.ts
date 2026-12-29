// o cartão monta o que vem da tarefa e diz o que falta. Dados inventados (Loja Aurora).
import { describe, expect, test } from "vitest";
// @ts-ignore: estes exports ainda não existem na base; até lá a importação falha (vermelho) sem quebrar o tsc do build
import { type EntradaDoCartao, montaCartao } from "../../src/lib/fluxo";

const entrada: EntradaDoCartao = {
  numero: 7,
  sigla: "LAU-7",
  titulo: "Loja Aurora: checkout",
  lugar: "implementa",
  desde: "2026-12-28T15:05:00Z",
  supervisor: "Davi",
  workers: [{ nome: "Nina", especialidade: "especialista-telas", modelo: null }],
  nanoUsd: 2_500_000_000,
  durationMs: 90 * 60_000,
};

describe("montaCartao", () => {
  test("B-1 monta sigla, título, lugar, hora, SUPERVISOR e WORKERS com especialidade", () => {
    const c = montaCartao(entrada);
    expect(c).not.toBeNull();
    expect(c).toMatchObject({ numero: 7, sigla: "LAU-7", titulo: "Loja Aurora: checkout", lugar: "implementa", desde: "2026-12-28T15:05:00Z" });
    expect(c?.supervisor).toEqual({ valor: "Davi", motivo: null });
    expect(c?.workers[0]?.nome).toBe("Nina");
    expect(c?.workers[0]?.especialidade).toEqual({ valor: "especialista-telas", motivo: null });
  });

  test("B-2 custo sem preço é falta com motivo, nunca zero", () => {
    expect(montaCartao({ ...entrada, nanoUsd: null })?.custo).toEqual({ valor: null, motivo: "custo não calculado" });
    expect(montaCartao(entrada)?.custo).toEqual({ valor: 2_500_000_000, motivo: null });
  });

  test("B-3 modelo ausente é 'sem dado'; o tempo sai em milissegundos e sem tempo também é 'sem dado'", () => {
    expect(montaCartao(entrada)?.workers[0]?.modelo).toEqual({ valor: null, motivo: "sem dado" });
    expect(montaCartao(entrada)?.tempo).toEqual({ valor: 5_400_000, motivo: null });
    expect(montaCartao({ ...entrada, durationMs: null })?.tempo).toEqual({ valor: null, motivo: "sem dado" });
  });

  test("B-4 links pela página da tarefa e pela spec; PR nulo sem dado; número inválido não monta cartão", () => {
    expect(montaCartao(entrada)?.links).toEqual({ tarefa: "/tarefas/7", spec: "/tarefas/7?aba=spec", pr: null });
    expect(montaCartao({ ...entrada, numero: 0 })).toBeNull();
  });
});
