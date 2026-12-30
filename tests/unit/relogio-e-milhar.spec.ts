// Hora de 12 h com AM/PM só em inglês, e número de 4 dígitos sem ponto em espanhol.
import { afterEach, describe, expect, test } from "vitest";
import { textoDosPontos, rotuloMais } from "../../src/lib/conversa";
import { rotuloUsd } from "../../src/lib/dias";
import { datas, define, relogio } from "../../src/lib/idioma";
import { horaDeSaoPaulo } from "../../src/lib/percurso";
import { formatDuration } from "../../src/lib/period";
import { desde } from "../../src/lib/tarefa";
import { comHora } from "../../src/lib/titulo";

afterEach(() => define("pt"));

// São Paulo é UTC-3
const TARDE = "2027-01-02T17:07:09Z";
const AGORA = Date.parse("2027-01-02T20:00:00Z");

describe("relógio", () => {
  test("em inglês: 12 h com AM ou PM, meia-noite e meio-dia são 12", () => {
    define("en");
    expect(relogio("00:00")).toBe("12:00 AM");
    expect(relogio("12:00:05")).toBe("12:00:05 PM");
    expect(datas("21/12 14:07")).toBe("12/21 02:07 PM");
    expect(horaDeSaoPaulo(TARDE)).toBe("02:07:09 PM");
    expect(desde(TARDE, AGORA)).toBe("02:07 PM");
    const nomes = comHora([1, 2].map((id) => ({ id, texto: "worker", inicio: TARDE })));
    expect(nomes.get(1)).toBe("worker · 02:07:09 PM (1)");
  });

  test("o que não é hora não muda", () => {
    define("en");
    for (const texto of ["1 h 05 min", "2027-01-02T14:07:00Z", "24:00", "123:45", "sem hora"]) expect(relogio(texto)).toBe(texto);
  });

  test.each(["pt", "es"] as const)("em %s: segue em 24 h", (idioma) => {
    define(idioma);
    expect(relogio("14:07")).toBe("14:07");
    expect(horaDeSaoPaulo(TARDE)).toBe("14:07:09");
  });
});

describe("milhar em espanhol", () => {
  test("4 dígitos sem ponto, 5 com ponto", () => {
    define("es");
    expect(rotuloUsd(1090, 2000)).toBe("US$ 1090");
    expect(rotuloUsd(10900, 20000)).toBe("US$ 10.900");
    expect(rotuloMais(1090)).toContain("1090");
    expect(textoDosPontos({ origem: "medido", etapas: { xs: 1, s: 0, minutos: 1090 } } as never)).toContain("1090 min");
    expect(formatDuration(1090 * 3_600_000, "es-ES")).toBe("1090 h 00 min");
  });

  test("em português e inglês o milhar continua", () => {
    define("pt");
    expect(rotuloUsd(1090, 2000)).toBe("US$ 1.090");
    define("en");
    expect(rotuloUsd(1090, 2000)).toBe("US$ 1,090");
  });
});
