// T308 agentes-desenho: a abreviação dos tokens na lista (src/lib/agentes.ts, abreviaTokens). Os números são inventados; a conta de cada um está ao lado.
import { describe, expect, test } from "vitest";
import { abreviaTokens } from "../../src/lib/agentes";

const PT: [string, string, string] = ["mil", "mi", "bi"];

describe("AD: abreviação dos tokens (A-7 e o desenho da linha)", () => {
  test("AD-1: abaixo de mil, o número inteiro; de mil a bilhão, mil, mi e bi com uma casa", () => {
    expect(abreviaTokens(132, PT, "pt-BR")).toBe("132"); // 100 + 20 + 3 + 4 + 5 = 132 (linha R1 da lista)
    expect(abreviaTokens(1_000, PT, "pt-BR")).toBe("1 mil");
    expect(abreviaTokens(1_500, PT, "pt-BR")).toBe("1,5 mil");
    expect(abreviaTokens(19_400_000, PT, "pt-BR")).toBe("19,4 mi"); // 19,4 milhões
    expect(abreviaTokens(1_278_650_096, PT, "pt-BR")).toBe("1,3 bi"); // conta: 1.278.650.096, de uma execução inventada
  });

  test("AD-2: o arredondamento não deixa sair \"1000 mil\": sobe para a unidade seguinte", () => {
    expect(abreviaTokens(999_999, PT, "pt-BR")).toBe("1 mi"); // 999.999 arredonda para 1.000 mil, então vira 1 mi
  });

  test("AD-3: o separador decimal segue o idioma (pt e es com vírgula, en com ponto)", () => {
    expect(abreviaTokens(1_500, PT, "en-US")).toBe("1.5 mil");
    expect(abreviaTokens(1_500, ["mil", "M", "MM"], "es-ES")).toBe("1,5 mil");
  });
});
