// A hora da agenda da sprint e a data e hora da leitura da Tokenomics seguem o idioma, no relógio de São Paulo.
import { afterEach, expect, test } from "vitest";
import { diaEHora, horaDoDia } from "../../src/components/format";
import { define } from "../../src/lib/idioma";

afterEach(() => define("pt"));

// 18:55 UTC é 15:55 em São Paulo
const LEITURA = "2026-12-22T18:55:00Z";

test("em inglês: 12 h e mês antes do dia", () => {
  define("en");
  expect([horaDoDia(0), horaDoDia(720), horaDoDia(900)]).toEqual(["12:00 AM", "12:00 PM", "03:00 PM"]);
  expect(diaEHora(LEITURA)).toEqual({ data: "12/22/2026", hora: "03:55:00 PM" });
});

test.each(["pt", "es"] as const)("em %s: 24 h e dia antes do mês", (idioma) => {
  define(idioma);
  expect(horaDoDia(900)).toBe("15:00");
  expect(diaEHora(LEITURA)).toEqual({ data: "22/12/2026", hora: "15:55:00" });
});
