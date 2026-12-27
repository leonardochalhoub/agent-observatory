import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test } from "vitest";
import { Medicao } from "../../src/components/MudaHistoria";
import { define } from "../../src/lib/idioma";
import { medidas } from "../../src/lib/medidas";

afterEach(() => define("pt"));

test.each([
  { casos: 9, mediana: 50, cauda: "maior 1 h 30 min", omitido: "p90" },
  { casos: 10, mediana: 55, cauda: "p90 1 h 31 min · p99 1 h 39 min", omitido: "maior" },
])("A-11: a faixa de uma história apresenta as medidas de $casos prontas", ({ casos, mediana, cauda, omitido }) => {
  define("pt");
  const valores = Array.from({ length: casos }, (_, indice) => (indice + 1) * 10);
  const html = renderToStaticMarkup(createElement(Medicao, {
    medido: 45,
    comparacao: null,
    dono: { valor: 3, escala: "fib" },
    nosso: null,
    faixas: { "3": medidas(valores)! },
  }));
  expect(html).toContain(`${casos} prontas do tamanho 3: mediana ${mediana} min · ${cauda}`);
  expect(html).not.toContain(omitido);
});
