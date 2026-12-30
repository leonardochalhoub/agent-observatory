// F74 listas-em-tres, A-4: números das listas nos três idiomas (int, dolar e duration de format.ts).
// As contas: 999 e 1.000 marcam o limiar do separador (em espanhol só a partir de 10.000 hoje); 1.234 e 12.345 são
// contagens e horas; 3386,14 é o dólar da tela (3386.14 em US$). Horas: h × 3.600.000 ms, então 12.345 h dá "12.345 h 00 min".
import { afterEach, describe, expect, test } from "vitest";
import { define } from "../../src/lib/idioma";
import { dolar, duration, int } from "../../src/components/format";

afterEach(() => define("pt"));

const NUMEROS = [999, 1000, 1234, 12345];
const HORAS = NUMEROS.map((h) => h * 3_600_000);

const CASOS = [
  { idioma: "pt", inteiros: ["999", "1.000", "1.234", "12.345"], dolar: "US$ 3.386,14", horas: ["999 h 00 min", "1.000 h 00 min", "1.234 h 00 min", "12.345 h 00 min"] },
  { idioma: "es", inteiros: ["999", "1000", "1234", "12.345"], dolar: "3386,14\u00a0US$", horas: ["999 h 00 min", "1.000 h 00 min", "1.234 h 00 min", "12.345 h 00 min"] },
  { idioma: "en", inteiros: ["999", "1,000", "1,234", "12,345"], dolar: "US$ 3,386.14", horas: ["999 h 00 min", "1,000 h 00 min", "1,234 h 00 min", "12,345 h 00 min"] },
] as const;

describe("A-4: números das listas nos três idiomas", () => {
  for (const caso of CASOS) {
    test(`${caso.idioma}: contagens, dólar e horas com o separador do idioma`, () => {
      define(caso.idioma);
      expect(NUMEROS.map((n) => int(n))).toEqual([...caso.inteiros]);
      expect(dolar(3386.14)).toBe(caso.dolar);
      expect(HORAS.map((ms) => duration(ms))).toEqual([...caso.horas]);
    });
  }
});
