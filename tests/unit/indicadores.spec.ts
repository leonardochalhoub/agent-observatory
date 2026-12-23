// F13a pagina-inicial: os textos dos indicadores e dos cartões, sem navegador.
import { expect, test } from "vitest";
import { curto, ha, linhaDoAceite, porcento, variacao } from "../../src/lib/indicadores";

test("IN-1 variação: sinal, porcentagem inteira e com o que se compara; sem base não inventa", () => {
  expect(variacao(112, 100, "ontem")).toBe("▲ 12% sobre ontem");
  expect(variacao(75, 100, "a semana anterior")).toBe("▼ 25% sobre a semana anterior");
  expect(variacao(100, 100, "ontem")).toBe("0% sobre ontem");
  expect(variacao(1004, 1000, "ontem")).toBe("0% sobre ontem");
  expect(variacao(25_000, 1_000, "1 a 22/11")).toBe("▲ 2.400% sobre 1 a 22/11");
  expect(variacao(5, 0, "ontem")).toBe("antes: 0");
  expect(variacao(0, 0, "ontem")).toBe("0% sobre ontem");
  expect(variacao(0, 5, "ontem")).toBe("▼ 100% sobre ontem");
  expect(variacao(5, null, "ontem")).toBeNull();
  expect(variacao(null, 5, "ontem")).toBeNull();
  expect(variacao(5, 5, undefined)).toBeNull();
});

test("IN-2 aceite: a conta, o plural e os pontos entre as duas porcentagens da tela", () => {
  expect(porcento({ aceitas: 151, total: 187 })).toBe(81);
  expect(porcento({ aceitas: 0, total: 0 })).toBeNull();
  expect(linhaDoAceite({ aceitas: 151, total: 187 }, { aceitas: 70, total: 142 })).toBe("151 de 187 etapas · ▲ 32 pontos");
  expect(linhaDoAceite({ aceitas: 1, total: 2 }, { aceitas: 51, total: 100 })).toBe("1 de 2 etapas · ▼ 1 ponto");
  expect(linhaDoAceite({ aceitas: 1, total: 1 }, { aceitas: 9, total: 9 })).toBe("1 de 1 etapa · 0 pontos");
  expect(linhaDoAceite({ aceitas: 1, total: 1 }, null)).toBe("1 de 1 etapa");
  expect(linhaDoAceite({ aceitas: 1, total: 1 }, { aceitas: 0, total: 0 })).toBe("1 de 1 etapa");
  expect(linhaDoAceite({ aceitas: 0, total: 0 }, { aceitas: 1, total: 1 })).toBe("nenhuma etapa no período");
  expect(linhaDoAceite({ aceitas: 1500, total: 2000 }, null)).toBe("1.500 de 2.000 etapas");
});

test("IN-3 duração curta: nunca '60 s' nem '1 h 60 min'", () => {
  const s = 1000, min = 60 * s, h = 60 * min;
  expect([0, 45 * s, 59.6 * s, 90 * s, 12 * min, 59.7 * min, h, 65 * min, 99 * h + 59.6 * min, 100 * h, 3174 * h].map(curto)).toEqual(
    ["0 s", "45 s", "1 min", "2 min", "12 min", "1 h", "1 h", "1 h 5 min", "100 h", "100 h", "3.174 h"]);
});

test("IN-4 há quanto tempo: minutos, horas e dias inteiros; relógio adiantado conta como agora", () => {
  const agora = Date.parse("2026-12-22T22:00:00.000Z");
  const antes = (min: number) => new Date(agora - min * 60_000).toISOString();
  expect([-5, 0, 0.9, 1, 59.9, 60, 1439, 1440, 2879, 2880, 14400].map((m) => ha(antes(m), agora))).toEqual(
    ["agora", "agora", "agora", "há 1 min", "há 59 min", "há 1 h", "há 23 h", "há 1 dia", "há 1 dia", "há 2 dias", "há 10 dias"]);
});
