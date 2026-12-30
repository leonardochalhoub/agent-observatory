// Hora do cabeçalho (pílula ao vivo) e do rodapé no idioma escolhido: AM/PM só em inglês, sempre em São Paulo.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test } from "vitest";
import { AoVivo, horaDaPilula, maiorHora } from "../../src/components/AoVivo";
import { Rodape } from "../../src/components/Rodape";
import { define } from "../../src/lib/idioma";

afterEach(() => define("pt"));

// o Intl separa a hora de AM/PM com um espaço que varia com a versão do ICU
const limpa = (s: string) => s.replace(/\s/g, " ");

// São Paulo é UTC-3
const MEIA_NOITE = Date.parse("2027-01-02T03:00:00Z");
const TARDE = Date.parse("2027-01-02T16:05:09Z");

describe("pílula ao vivo", () => {
  test.each([
    ["en", "12:00:00 AM", "01:05:09 PM"],
    ["pt", "00:00:00", "13:05:09"],
    ["es", "00:00:00", "13:05:09"],
  ] as const)("em %s: meia-noite e tarde de São Paulo", (idioma, meiaNoite, tarde) => {
    define(idioma);
    expect(limpa(horaDaPilula(MEIA_NOITE))).toBe(meiaNoite);
    expect(limpa(horaDaPilula(TARDE))).toBe(tarde);
  });

  test.each([
    ["en", "02:22:22 AM"],
    ["pt", "22:22:22"],
    ["es", "22:22:22"],
  ] as const)("em %s: o medidor reserva a maior hora, e antes da hora chegar não há hora", (idioma, maior) => {
    define(idioma);
    expect(limpa(maiorHora())).toBe(maior);
    const html = limpa(renderToStaticMarkup(createElement(AoVivo)));
    expect(html).toContain(`data-medida-hora="${maior}"`);
    expect(html).not.toContain('class="ao-hora"');
  });
});

describe("rodapé", () => {
  test.each([
    ["en", "01/02/2027, 01:05 PM", "01/02/2027, 12:00 AM"],
    ["pt", "02/01/2027 13:05", "02/01/2027 00:00"],
    ["es", "02/01/2027 13:05", "02/01/2027 00:00"],
  ] as const)("em %s: quando a versão entrou no ar", (idioma, tarde, meiaNoite) => {
    define(idioma);
    const render = (ms: number) => limpa(renderToStaticMarkup(createElement(Rodape, { versao: "0.7.1", atualizadoEm: new Date(ms).toISOString() })));
    // em inglês a vírgula entre a data e a hora sai, como já saía
    expect(render(TARDE)).toContain(tarde.replace(",", ""));
    expect(render(MEIA_NOITE)).toContain(meiaNoite.replace(",", ""));
  });
});
