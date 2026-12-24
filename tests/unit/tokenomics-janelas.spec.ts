// Folha tokenomics-horas, B-1: a regra das pausas com janelas de comando (R-7). Dados inventados (Loja Aurora).
// Cada número esperado tem a conta ao lado. Função nova: contaIntervalos (src/server/tokenomics.ts).
import { describe, expect, test } from "vitest";
import { contaIntervalos, somaMs } from "../../src/server/tokenomics";

const MIN = 60_000;
const SEG = 1_000;
// 15/12/2026 10:00 em São Paulo (UTC-3)
const B = Date.parse("2026-12-15T10:00:00-03:00");
const m = (min: number) => B + min * MIN;

describe("tokenomics-horas: pausas e janelas de comando (B-1, R-7)", () => {
  test("TK-J1 comando de 25 min conta 25: a pausa de 25 min cabe inteira numa janela Bash de 25 min", () => {
    // instantes 0 e 25 min; janela Bash de 0 a 25 min (25 > 10 min). Pausa 25 min > 10 min, mas coberta: conta.
    // soma = 25 min = 1.500.000 ms
    const l = contaIntervalos([m(0), m(25)], [{ de: m(0), ate: m(25), ferramenta: "Bash" }]);
    expect(somaMs(l)).toBe(25 * MIN); // 25 min
  });

  test("TK-J2 pergunta de 3 h conta zero: AskUserQuestion cobre a pausa", () => {
    // instantes 0 e 180 min; janela AskUserQuestion de 0 a 180 min. Cobre a pausa: não conta.
    // soma = 0 min
    const l = contaIntervalos([m(0), m(180)], [{ de: m(0), ate: m(180), ferramenta: "AskUserQuestion" }]);
    expect(somaMs(l)).toBe(0); // 0 min
  });

  test("TK-J3 espera ScheduleWakeup não conta, mesmo longa", () => {
    // instantes 0 e 120 min; janela ScheduleWakeup de 0 a 120 min. Não conta.
    // soma = 0 min
    const l = contaIntervalos([m(0), m(120)], [{ de: m(0), ate: m(120), ferramenta: "ScheduleWakeup" }]);
    expect(somaMs(l)).toBe(0); // 0 min
  });

  test("TK-J4 pausa de 25 min sem janela não conta e separa os dois trechos", () => {
    // instantes 0 e 25 min, sem janela. Pausa 25 > 10 e sem cobertura: dois trechos de tamanho zero.
    // soma = 0 min
    const l = contaIntervalos([m(0), m(25)], []);
    expect(somaMs(l)).toBe(0); // 0 min
    expect(l).toHaveLength(2); // dois trechos: 0 e 25
  });

  test("TK-J5 limite de 10 min: 10 min exatos contam sem janela; 10 min e 1 s não", () => {
    // 10 min = 600 s, incluído (<= 600 s). 10 min + 1 s = 601 s: fora.
    // soma 10 min = 600.000 ms; soma 0 ms
    expect(somaMs(contaIntervalos([m(0), m(10)], []))).toBe(10 * MIN); // 10 min
    expect(somaMs(contaIntervalos([m(0), m(10) + SEG], []))).toBe(0); // 0 min
  });

  test("TK-J6 janela de 9 min não é janela de comando: a pausa de 25 min não conta", () => {
    // janela Bash de 0 a 9 min (9 <= 10 min): não serve para cobrir. Pausa de 25 min sem cobertura.
    // soma = 0 min
    const l = contaIntervalos([m(0), m(25)], [{ de: m(0), ate: m(9), ferramenta: "Bash" }]);
    expect(somaMs(l)).toBe(0); // 0 min
  });

  test("TK-J7 folga de 1 s: a janela que começa e termina 1 s dentro da pausa ainda cobre", () => {
    // instantes 0 e 25 min; janela Bash de 0+1 s a 25 min-1 s (1.498 s > 600 s). Dentro da folha de 1 s: conta.
    // soma = 25 min = 1.500.000 ms
    const l = contaIntervalos([m(0), m(25)], [{ de: m(0) + SEG, ate: m(25) - SEG, ferramenta: "Bash" }]);
    expect(somaMs(l)).toBe(25 * MIN); // 25 min
  });
});
