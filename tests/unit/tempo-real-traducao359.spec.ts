import { afterEach, describe, expect, test } from "vitest";
import { define, traduz } from "../../src/lib/idioma";

afterEach(() => define("pt"));

describe("TR: rótulos de tempo real", () => {
  test.each([
    ["Início real", "Inicio real", "Real start"],
    ["Decorrido", "Transcurrido", "Elapsed"],
  ])("traduz %s pelo catálogo real em espanhol e inglês", (chave, espanhol, ingles) => {
    define("es");
    expect(traduz(chave)).toBe(espanhol);
    define("en");
    expect(traduz(chave)).toBe(ingles);
  });
});
