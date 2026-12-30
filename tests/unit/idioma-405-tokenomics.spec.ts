// Faixa vinda da configuração e singular de uma hora na Tokenomics, nos três idiomas (tarefa 405).
import { afterEach, describe, expect, test } from "vitest";
import { fraseDasSuasHoras } from "../../src/components/tokenomics/engenheiro";
import { faixaNaTela } from "../../src/components/tokenomics/risco";
import { define } from "../../src/lib/idioma";

afterEach(() => define("pt"));

describe("faixa da configuração", () => {
  test.each([
    ["pt", "6 a 7", "½ a 2"],
    ["es", "6 a 7", "½ a 2"],
    ["en", "6 to 7", "½ to 2"],
  ] as const)("em %s", (idioma, meses, salarios) => {
    define(idioma);
    expect(faixaNaTela("6 a 7")).toBe(meses);
    expect(faixaNaTela("½ a 2")).toBe(salarios);
    expect(faixaNaTela("12")).toBe("12");
  });
});

describe("as suas horas", () => {
  test.each([
    ["pt", "A sua 1 hora vale", "As suas 2 horas valem"],
    ["es", "Tu 1 hora vale", "Tus 2 horas valen"],
    ["en", "Your 1 hour is worth", "Your 2 hours are worth"],
  ] as const)("em %s: uma no singular, duas no plural", (idioma, uma, duas) => {
    define(idioma);
    expect(fraseDasSuasHoras(1.2, 287)).toContain(uma);
    expect(fraseDasSuasHoras(2, 574)).toContain(duas);
  });
});
