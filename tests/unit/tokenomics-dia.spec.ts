// Folha tokenomics-horas, B-2 e B-3: horas por hora de São Paulo (R-9 dados), horas abertas (R-8 dados) e horas que passaram (R-10).
// Dados inventados (Loja Aurora). Cada número esperado tem a conta ao lado. Funções novas em src/server/tokenomics.ts.
import { describe, expect, test } from "vitest";
import { horasAbertasPorDia, horasQuePassaram, minutosPorHora } from "../../src/server/tokenomics";

// horas de São Paulo: UTC-3. 15/12/2026 10:30 SP = 13:30Z.
describe("tokenomics-horas: minutos por hora (B-2)", () => {
  test("TK-D1 10:30 a 11:30 SP: 30 min na hora 10 e 30 min na hora 11; o dia sai com 24 posições", () => {
    // 13:30Z = 10:30 SP; 14:30Z = 11:30 SP. 30 + 30 = 60 min.
    const r = minutosPorHora([[Date.parse("2026-12-15T13:30:00Z"), Date.parse("2026-12-15T14:30:00Z")]]);
    expect(Object.keys(r)).toEqual(["2026-12-15"]);
    expect(r["2026-12-15"]).toHaveLength(24);
    expect(r["2026-12-15"][10]).toBe(30); // 10:30 a 11:00
    expect(r["2026-12-15"][11]).toBe(30); // 11:00 a 11:30
    expect(r["2026-12-15"].reduce((s, x) => s + x, 0)).toBe(60); // 30 + 30
  });

  test("TK-D2 23:50 a 00:20 SP: 10 min no dia 15 (hora 23) e 20 min no dia 16 (hora 0); total 30", () => {
    // 15/12 23:50 SP = 16/12 02:50Z; 16/12 00:20 SP = 16/12 03:20Z. 10 + 20 = 30 min.
    const r = minutosPorHora([[Date.parse("2026-12-16T02:50:00Z"), Date.parse("2026-12-16T03:20:00Z")]]);
    expect(r["2026-12-15"][23]).toBe(10); // 23:50 a 00:00
    expect(r["2026-12-16"][0]).toBe(20); // 00:00 a 00:20
    const total = Object.values(r).flat().reduce((s, x) => s + x, 0);
    expect(total).toBe(30); // 10 + 20
  });

  test("TK-D3 sem trabalho, nenhum dia sai: a lista vazia dá um objeto vazio, nunca zeros", () => {
    expect(minutosPorHora([])).toEqual({});
  });
});

describe("tokenomics-horas: horas abertas e horas que passaram (B-3)", () => {
  test("TK-D4 execução de 23:00 do dia 15 às 02:00 do dia 16 SP: 1 h no dia 15 e 2 h no dia 16", () => {
    // 15/12 23:00 SP = 16/12 02:00Z; 16/12 02:00 SP = 16/12 05:00Z. Corte à meia-noite: 1 h e 2 h.
    const r = horasAbertasPorDia(Date.parse("2026-12-16T02:00:00Z"), Date.parse("2026-12-16T05:00:00Z"));
    expect(r).toEqual({ "2026-12-15": 1, "2026-12-16": 2 }); // 1 h e 2 h
  });

  test("TK-D5 período de 21/12 a 28/12 com agora em 24/12 às 18h SP: 3 dias e 18 h = 90 h", () => {
    // início 21/12 00:00 SP = 21/12 03:00Z; fim 28/12 00:00 SP = 28/12 03:00Z; agora 24/12 18:00 SP = 24/12 21:00Z.
    // 3 dias (72 h) + 18 h = 90 h.
    const h = horasQuePassaram(Date.parse("2026-12-21T03:00:00Z"), Date.parse("2026-12-28T03:00:00Z"), Date.parse("2026-12-24T21:00:00Z"));
    expect(h).toBe(90); // 90 h
  });

  test("TK-D6 período que começa antes de 12/12 conta a partir de 12/12: 306 h", () => {
    // início 01/12 00:00 SP (01/12 03:00Z), fim 31/12 00:00 SP; agora 24/12 18:00 SP.
    // começo efetivo 12/12 00:00 SP = 12/12 03:00Z. 12/12 a 24/12 00:00 = 12 dias = 288 h; + 18 h = 306 h.
    const h = horasQuePassaram(Date.parse("2026-12-01T03:00:00Z"), Date.parse("2026-12-31T03:00:00Z"), Date.parse("2026-12-24T21:00:00Z"));
    expect(h).toBe(306); // 306 h
  });

  test("TK-D7 período que acaba antes de 12/12 não tem horas que passaram: 0, nunca negativo", () => {
    // 01/12 a 05/12 com agora em 24/12: nada depois de 12/12. Resultado 0.
    const h = horasQuePassaram(Date.parse("2026-12-01T03:00:00Z"), Date.parse("2026-12-05T03:00:00Z"), Date.parse("2026-12-24T21:00:00Z"));
    expect(h).toBe(0); // 0 h
  });
});
