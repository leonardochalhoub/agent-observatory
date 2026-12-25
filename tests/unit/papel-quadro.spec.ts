// Tarefa 305, visão por papel do quadro: as contas de `src/lib/papel-quadro.ts`, sem DOM e sem banco. Dados inventados ("Loja Aurora").
// Cancelada (coluna null) nunca conta; falta de dado não vira zero: custo ou pontos ausentes aparecem como `falta`.
import { describe, expect, test } from "vitest";
import { diasNaColuna, diasUteisRestantes, sinaisDoPapel, type CartaoDoPapel } from "../../src/lib/papel-quadro";

// cinco cartões da sprint (E é cancelada e não conta em nada)
const A: CartaoDoPapel = { coluna: "andamento", dias: 3, esperaVoce: false, epico: "EP-1", pontos: 3, seu: null, custo: 1_000_000 };
const B: CartaoDoPapel = { coluna: "esperando", dias: 1, esperaVoce: true, epico: "EP-2", pontos: 5, seu: 3, custo: null };
const C: CartaoDoPapel = { coluna: "erro", dias: 0, esperaVoce: false, epico: null, pontos: null, seu: null, custo: 2_000_000 };
const D: CartaoDoPapel = { coluna: "concluida", dias: 4, esperaVoce: false, epico: "EP-1", pontos: 2, seu: 2, custo: 500_000 };
const E: CartaoDoPapel = { coluna: null, dias: 9, esperaVoce: false, epico: "EP-2", pontos: 8, seu: null, custo: null };
const SPRINT = [A, B, C, D, E];

describe("dias úteis restantes: segunda a sexta, depois de hoje até o fim (inclusive)", () => {
  test("quinta para sexta: só a sexta", () => {
    expect(diasUteisRestantes("2026-12-24", "2026-12-25")).toBe(1);
  });

  test("terça para sexta: quarta, quinta e sexta", () => {
    // 23 (qua), 24 (qui), 25 (sex) = 3
    expect(diasUteisRestantes("2026-12-22", "2026-12-25")).toBe(3);
  });

  test("atravessa o ano: 28 a 31 de dezembro (4), 1º de janeiro (1) e 4 a 8 de janeiro (5) = 10", () => {
    expect(diasUteisRestantes("2026-12-25", "2027-01-08")).toBe(10);
  });

  test("hoje é o último dia, ou já passou: zero", () => {
    expect(diasUteisRestantes("2026-12-25", "2026-12-25")).toBe(0);
    expect(diasUteisRestantes("2026-12-28", "2026-12-25")).toBe(0);
  });
});

describe("idade na coluna: dias corridos inteiros desde o instante, nunca negativo", () => {
  test("3 dias e 23 horas dão 3", () => {
    // de 20/12 12:00 UTC até 24/12 11:00 UTC = 3 dias e 23 horas
    expect(diasNaColuna("2026-12-20T12:00:00.000Z", new Date("2026-12-24T11:00:00.000Z"))).toBe(3);
  });

  test("instante no futuro não vira negativo", () => {
    expect(diasNaColuna("2026-12-25T12:00:00.000Z", new Date("2026-12-24T11:00:00.000Z"))).toBe(0);
  });
});

describe("sinais por papel: o que cada um olha na sprint", () => {
  test("Scrum Master: paradas há três dias ou mais (A), esperando você (B), com erro (C); D e E não contam", () => {
    // paradas: abertas com dias >= 3, só A (3); D está concluída; E é cancelada
    expect(sinaisDoPapel("sm", SPRINT, null)).toEqual([
      { id: "paradas", n: 1 },
      { id: "esperando", n: 1 },
      { id: "erro", n: 1 },
    ]);
  });

  test("Product Owner: abertas sem os seus pontos (A e C; B tem 3) e épicos distintos na sprint (EP-1 e EP-2, sem o nulo)", () => {
    // abertas = A, B, C; sem seus pontos: A (seu null) e C (seu null) = 2; épicos: EP-1 (A, D), EP-2 (B) = 2; E cancelada não entra
    expect(sinaisDoPapel("po", SPRINT, null)).toEqual([
      { id: "semSeusPontos", n: 2 },
      { id: "epicos", n: 2 },
    ]);
  });

  test("Project Manager: dias úteis restantes, pontos abertos (3 + 5 = 8, C sem pontos falta 1), custo somado (1 M + 2 M + 0,5 M = 3,5 M, B sem custo falta 1)", () => {
    // pontos abertos: A 3 + B 5, C tem pontos null (falta 1); custo: A, C e D (E cancelada); B sem custo (falta 1)
    expect(sinaisDoPapel("pm", SPRINT, 1)).toEqual([
      { id: "diasRestantes", n: 1 },
      { id: "pontosAbertos", n: 8, falta: 1 },
      { id: "custo", n: 3_500_000, falta: 1 },
    ]);
  });

  test("sem sprint aberta ou planejada, os dias restantes não aparecem: o sinal é ausente, nunca zero", () => {
    expect(sinaisDoPapel("pm", SPRINT, null).map((s) => s.id)).toEqual(["pontosAbertos", "custo"]);
  });
});
