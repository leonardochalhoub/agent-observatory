import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test } from "vitest";
import { Onde } from "@/components/tokenomics/onde";
import { define } from "@/lib/idioma";
import { calc, type ContasJson, type Tarefa } from "@/lib/tokenomics";
import { DADOS } from "../e2e/tokenomics-dados";

afterEach(() => define("pt"));

test.each([
  { casos: 9, cauda: /maior/, ausente: /p90|p99/ },
  { casos: 10, cauda: /p90.*p99/, ausente: /maior/ },
])("R-11 no cartão de espera com $casos tempos válidos", ({ casos, cauda, ausente }) => {
  define("pt");
  const modelo: Tarefa = {
    ...DADOS.tarefas[0]!,
    situacao: "espera",
    fora: null,
    paradas: null,
    esperaDono: true,
    refaz: null,
  };
  const tarefas = Array.from({ length: casos }, (_, indice) => ({
    ...modelo,
    n: indice + 1,
    esperaMin: 60 * (indice + 1),
  }));
  const dados: ContasJson = {
    ...DADOS,
    tarefas: [...tarefas, { ...modelo, n: casos + 1, esperaMin: null }],
  };
  const c = calc(dados, {}, { de: dados.janela.de, ate: dados.janela.ate, f: "", t: null });
  const html = renderToStaticMarkup(createElement(Onde, { c, dados, abre: () => {} }));
  const esperaAtual = html.split(/<div class="card sug">/).find((cartao) => cartao.includes("Responda o que está esperando agora"));

  expect(esperaAtual).toBeDefined();
  expect(esperaAtual).toContain(`Ver ${casos + 1} tarefas de origem`);
  expect(esperaAtual).toMatch(new RegExp(`\\b${casos} casos\\b`));
  expect(esperaAtual).toMatch(/mediana/i);
  expect(esperaAtual).toMatch(cauda);
  expect(esperaAtual).not.toMatch(ausente);
});
