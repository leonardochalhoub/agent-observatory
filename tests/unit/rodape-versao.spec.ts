import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test } from "vitest";
import { Rodape } from "../../src/components/Rodape";
import { define } from "../../src/lib/idioma";

afterEach(() => define("pt"));

const render = (versao: string) => renderToStaticMarkup(createElement(Rodape, {
  versao,
  atualizadoEm: "2026-12-24T15:00:00.000Z", // 15:00Z = 12h em São Paulo.
}));

test.each(["0.7.0", "0.7.1", "0.7.2"])("RV-1: %s mostra a versão junto do nome da edição e a data de São Paulo", (versao) => {
  define("pt");
  const html = render(versao);
  expect(html.replace(/<[^>]*>/g, "")).toContain(`v${versao} · 0.7 - Revisão dos Mestres`);
  expect(html).not.toContain("em construção");
  expect(html).toContain("atualizado em 24/12/2026 12:00");
});

test.each([
  ["es", "v0.7.0 · 0.7 - Revisión de los Maestros"],
  ["en", "v0.7.0 · 0.7 - Masters' Review"],
] as const)("RV-1: em %s o nome da edição sai traduzido, com a versão ao lado", (idioma, texto) => {
  define(idioma);
  const html = render("0.7.0");
  expect(html.replace(/<[^>]*>/g, "").replaceAll("&#x27;", "'")).toContain(texto);
});

test("RV-2: 0.8.0 sem nome volta ao rótulo padrão", () => {
  define("pt");
  const html = render("0.8.0");
  expect(html.replace(/<[^>]*>/g, "")).toContain("v0.8.0 · em construção");
  expect(html).not.toContain("Revisão dos Mestres");
});
