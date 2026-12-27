import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test } from "vitest";
import { Como } from "@/components/tokenomics/como";
import { Saiu } from "@/components/tokenomics/saiu";
import { define } from "@/lib/idioma";
import { calc, type ContasJson, type Tarefa } from "@/lib/tokenomics";
import { DADOS } from "../e2e/tokenomics-dados";

afterEach(() => define("pt"));

describe.each([
  { casos: 9, cauda: /maior/, ausente: /p90|p99/ },
  { casos: 10, cauda: /p90.*p99/, ausente: /maior/ },
])("R-11 em Tokenomics com $casos casos válidos", ({ casos, cauda, ausente }) => {
  const modelo: Tarefa = { ...DADOS.tarefas[0]!, situacao: "concluida", fora: null };
  const tarefas = Array.from({ length: casos }, (_, indice) => ({
    ...modelo,
    n: indice + 1,
    relogioMin: 60 * (indice + 1),
    pessoa: { baixo: 2, provavel: 10, alto: 20, a: [2, 10, 20], b: [2, 10 + indice, 20] },
  }));
  const dados: ContasJson = {
    ...DADOS,
    tarefas: [...tarefas, { ...modelo, n: casos + 1, relogioMin: null, pessoa: null }],
  };
  const c = calc(dados, {}, { de: dados.janela.de, ate: dados.janela.ate, f: "", t: null });
  const abre = () => {};
  const confere = (html: string) => {
    expect(html).toMatch(new RegExp(`\\b${casos} casos\\b`));
    expect(html).toMatch(/mediana/i);
    expect(html).toMatch(cauda);
    expect(html).not.toMatch(ausente);
  };

  test("relógio da tarefa típica", () => {
    define("pt");
    confere(renderToStaticMarkup(createElement(Saiu, { c, factories: dados.factories, abre })));
  });

  test("diferença típica entre estimativas", () => {
    define("pt");
    confere(renderToStaticMarkup(createElement(Como, { c, dados, fontes: [], horasUteis: 8, abre })));
  });
});
