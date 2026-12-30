// Tarefa 418: a comparação com o mesmo grupo segue a regra da cauda, e os três tempos do cabeçalho têm fonte com regra própria.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { join } from "node:path";
import { afterAll, expect, test } from "vitest";
import { Medidas } from "../../src/components/ComparacaoDoGrupo";
import { openDb } from "../../src/server/db";
import { sources } from "../../src/server/metrics";
import { tmp } from "./helpers";

const db = openDb(join(tmp(), "comparacao-procedencia-418.db"));
afterAll(() => db.close());

const par = (min: number) => ({ trabalhoMs: min * 60_000, esperaMs: min * 60_000 });
const html = (casos: number) =>
  renderToStaticMarkup(
    createElement(Medidas, {
      trabalhoMs: null,
      c: { casos, mediana: par(5), maior: par(9), p90: casos < 10 ? null : par(7), p99: casos < 10 ? null : par(8), href: "/desempenho" },
    }),
  );

test.each([8, 9])("com %i casos, mostra o maior e não p90 nem p99", (casos) => {
  expect(html(casos)).toContain("Maior trabalho");
  expect(html(casos)).toContain("Maior espera");
  expect(html(casos)).not.toMatch(/p90|p99/);
});

test.each([10, 19, 20])("com %i casos, mostra p90 e p99 e não o maior", (casos) => {
  expect(html(casos)).toMatch(/p90 trabalho.*p99 espera/);
  expect(html(casos)).not.toContain("Maior");
});

test.each([
  ["trabalho-resumo", "União dos trechos de trabalho das execuções da árvore"],
  ["espera-resumo", "Tempo decorrido menos trabalho"],
  ["agente-horas-resumo", "Soma das vidas dos agentes da árvore, sem unir sobreposições"],
])("a fonte de %s diz a regra", (field, regra) => {
  expect(sources(db, { field, runs: [1] }).rule).toBe(regra);
});
