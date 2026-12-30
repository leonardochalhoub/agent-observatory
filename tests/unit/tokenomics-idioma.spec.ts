// Tarefa 405: as frases da Tokenomics escrevem número com os separadores do idioma da tela. Dados inventados.
import { afterEach, expect, test } from "vitest";
import { define } from "../../src/lib/idioma";
import { custoFactory, type Conta, type Tarefa } from "../../src/lib/tokenomics";

afterEach(() => define("pt"));

/** O trecho de custo de duas tarefas, uma delas com `usd` e a outra sem. */
const trecho = (usd: number | null) => {
  const base = [{ usd }, { usd: null }] as unknown as Tarefa[];
  return custoFactory({ um: null, dias: [], base } as unknown as Conta, { brlPorUsd: 5 }).lig;
};

test.each([
  ["pt", "US$ 1.234,50", "R$ 6.173"],
  ["es", "US$ 1234,50", "R$ 6173"],
  ["en", "US$ 1,234.50", "R$ 6,173"],
] as const)("em %s: milhar e decimal do idioma", (idioma, dolar, real) => {
  define(idioma);
  // o custo dos dias passa o ligado, então o trecho é o do "Desse total"
  const frase = custoFactory(
    { um: null, dias: [{ usd: 2000 }], base: [{ usd: 1234.5 }] as unknown as Tarefa[] } as unknown as Conta,
    { brlPorUsd: 5 },
  ).lig;
  expect(frase).toContain(dolar);
  expect(frase).toContain(real);
});

test("sem número continua sem dado", () => {
  define("en");
  expect(trecho(null)).toContain("sem dado");
});
