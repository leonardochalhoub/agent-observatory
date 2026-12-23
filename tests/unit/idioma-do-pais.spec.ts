// F55: na primeira visita o site abre no idioma esperado do país do usuário, lido do fuso do computador, sem perguntar nada fora dele.
import { describe, expect, test } from "vitest";
import { lerIdioma } from "../../src/lib/idioma";
import { idiomaDoFuso } from "../../src/server/pais";

const PT = ["America/Sao_Paulo", "America/Manaus", "America/Rio_Branco", "America/Noronha", "America/Bahia", "Europe/Lisbon", "Atlantic/Azores", "Atlantic/Madeira", "Africa/Luanda", "Africa/Maputo", "Atlantic/Cape_Verde", "Africa/Bissau", "Africa/Sao_Tome", "Asia/Dili"];
const ES = ["Europe/Madrid", "Atlantic/Canary", "Africa/Ceuta", "America/Caracas", "America/Bogota", "America/Mexico_City", "America/Tijuana", "America/Buenos_Aires", "America/Argentina/Buenos_Aires", "America/Argentina/San_Luis", "America/Santiago", "America/Punta_Arenas", "America/Lima", "America/La_Paz", "America/Montevideo", "America/Asuncion", "America/Havana", "America/Santo_Domingo", "America/Puerto_Rico", "Africa/Malabo"];
const EN = ["America/New_York", "America/Los_Angeles", "America/Toronto", "Europe/London", "Europe/Paris", "Europe/Berlin", "Asia/Tokyo", "Asia/Calcutta", "Australia/Sydney", "Africa/Johannesburg"];

describe("PA-1: o idioma do país", () => {
  test.each([["pt", PT], ["es", ES], ["en", EN]] as const)("%s", (idioma, fusos) => {
    expect(fusos.map((f) => [f, idiomaDoFuso(f)])).toEqual(fusos.map((f) => [f, idioma]));
  });
  test("todo fuso do Brasil e de Portugal é português, e todo fuso da Espanha e do México é espanhol", () => {
    const fusos = (pais: string) => (new Intl.Locale(`und-${pais}`) as Intl.Locale & { getTimeZones(): string[] }).getTimeZones();
    for (const pais of ["BR", "PT"]) expect(new Set(fusos(pais).map(idiomaDoFuso)), pais).toEqual(new Set(["pt"]));
    for (const pais of ["ES", "MX"]) expect(new Set(fusos(pais).map(idiomaDoFuso)), pais).toEqual(new Set(["es"]));
  });
  test("fuso sem país fica em português, a língua em que o painel é escrito", () => {
    for (const f of ["UTC", "GMT", "Etc/UTC", "Etc/GMT+3", ""]) expect(idiomaDoFuso(f), f).toBe("pt");
  });
});

test("PA-2: a escolha do usuário vence o país; valor desconhecido fica no idioma do país", () => {
  for (const pais of ["pt", "es", "en"] as const) {
    for (const escolha of ["pt", "es", "en"] as const) expect(lerIdioma(escolha, pais)).toBe(escolha);
    for (const v of [undefined, "", "fr", "EN", "constructor"]) expect(lerIdioma(v, pais), String(v)).toBe(pais);
  }
});
