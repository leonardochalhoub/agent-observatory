// Tarefa 418: os números resumidos de Tokenomics e Agile levam mediana, cauda (p90 e p99, ou o maior) e o número de casos.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test } from "vitest";
import { Medicao } from "../../src/components/MudaHistoria";
import { Como } from "../../src/components/tokenomics/como";
import { Onde } from "../../src/components/tokenomics/onde";
import { Saiu } from "../../src/components/tokenomics/saiu";
import { define } from "../../src/lib/idioma";
import { medidas } from "../../src/lib/medidas";
import { calc, type ContasJson, type Tarefa } from "../../src/lib/tokenomics";
import { DADOS } from "../e2e/tokenomics-dados";

afterEach(() => define("pt"));

const abre = () => {};
const conta = (dados: ContasJson) => calc(dados, {}, { de: dados.janela.de, ate: dados.janela.ate, f: "", t: null });

describe.each([
  { casos: 9, cauda: /maior/, ausente: /p90|p99/, quantos: /n=9\b/ },
  { casos: 10, cauda: /p90.*p99/, ausente: /maior/, quantos: /\b10 casos\b/ },
])("R-11 em Tokenomics com $casos casos", ({ casos, cauda, ausente, quantos }) => {
  const confere = (html: string) => {
    expect(html).toMatch(/mediana/i);
    expect(html).toMatch(quantos);
    expect(html).toMatch(cauda);
    expect(html).not.toMatch(ausente);
  };

  test("cartão de espera: tempo ausente não entra na conta", () => {
    define("pt");
    const modelo: Tarefa = { ...DADOS.tarefas[0]!, situacao: "espera", fora: null, paradas: null, esperaDono: true, refaz: null };
    const tarefas = Array.from({ length: casos }, (_, i) => ({ ...modelo, n: i + 1, esperaMin: 60 * (i + 1) }));
    const dados: ContasJson = { ...DADOS, tarefas: [...tarefas, { ...modelo, n: casos + 1, esperaMin: null }] };
    const html = renderToStaticMarkup(createElement(Onde, { c: conta(dados), dados, abre }));
    const cartao = html.split(/<div class="card sug">/).find((x) => x.includes("Responda o que está esperando agora"))!;
    expect(cartao).toContain(`Ver ${casos + 1} tarefas de origem`);
    confere(cartao);
  });

  const modelo: Tarefa = { ...DADOS.tarefas[0]!, situacao: "concluida", fora: null };
  const tarefas = Array.from({ length: casos }, (_, i) => ({
    ...modelo,
    n: i + 1,
    relogioMin: 60 * (i + 1),
    pessoa: { baixo: 2, provavel: 10, alto: 20, a: [2, 10, 20], b: [2, 10 + i, 20] },
  }));
  const dados: ContasJson = { ...DADOS, tarefas: [...tarefas, { ...modelo, n: casos + 1, relogioMin: null, pessoa: null }] };

  test("tempo de relógio da tarefa típica", () => {
    define("pt");
    confere(renderToStaticMarkup(createElement(Saiu, { c: conta(dados), factories: dados.factories, semFactoryForaDoFiltro: false, abre })));
  });

  test("diferença entre as estimativas", () => {
    define("pt");
    confere(renderToStaticMarkup(createElement(Como, { c: conta(dados), dados, fontes: [], horasUteis: 8, abre })));
  });
});

test.each([
  { casos: 9, mediana: "50 min", cauda: "maior 1 h 30 min", omitido: "p90" },
  { casos: 10, mediana: "55 min", cauda: "p90 1 h 31 min · p99 1 h 39 min", omitido: "maior" },
])("a faixa da história com $casos prontas", ({ casos, mediana, cauda, omitido }) => {
  define("pt");
  const valores = Array.from({ length: casos }, (_, i) => (i + 1) * 10);
  const html = renderToStaticMarkup(
    createElement(Medicao, { medido: 45, comparacao: null, dono: { valor: 3, escala: "fib" }, nosso: null, faixas: { "3": medidas(valores)! } }),
  );
  expect(html).toContain(`${casos} prontas do tamanho 3: mediana ${mediana} · ${cauda}`);
  expect(html).not.toContain(omitido);
});
