// Periodo factories-desempenho (ajudantes): os nomes de tests/e2e/periodo-tela.ts batem com a tabela de textos da tela, em es e en.
// Assim os testes e2e em pt, es e en procuram o nome que a tela mostra. Na base (b69fba03) passa: os textos já estão nas tabelas.
// Guarda contra a deriva: se a tabela mudar um nome, o e2e deixa de achar o botão e este teste aponta a causa.
import { expect, test } from "vitest";
import { NOMES, ORDEM, type Lingua } from "../e2e/periodo-tela";
import { TEXTOS } from "../../src/lib/idioma";

// [texto em português (chave da tabela), nome do ajudante] para cada língua estrangeira
const pares = (l: Exclude<Lingua, "pt">): [string, string][] => {
  const n = NOMES[l];
  return [
    ["Período", n.grupo],
    ["Últimas 24 horas", n.botoes["24h"]],
    ["Ontem", n.botoes.ontem],
    ["12 meses", n.botoes["12meses"]],
    ["Geral", n.botoes.geral],
    ["Hoje", n.botoes.dia],
    ["Semana", n.botoes.semana],
    ["Mês", n.botoes.mes],
    ["6 meses", n.botoes["6meses"]],
    ["Personalizado", n.botoes.intervalo],
    ["De", n.de],
    ["Até", n.ate],
    ["Aplicar", n.aplicar],
  ];
};

const tabela = TEXTOS as Record<string, string[]>;

test("NT-1 cada nome do grupo, dos botões e do painel é o texto que a tabela da tela traz, em espanhol e inglês (B-1, B-13)", () => {
  for (const [texto, es] of pares("es")) expect(tabela[texto]?.[0], `es: ${texto}`).toBe(es);
  for (const [texto, en] of pares("en")) expect(tabela[texto]?.[1], `en: ${texto}`).toBe(en);
});

test("NT-2 o ajudante do português é o próprio texto: os nove botões seguem a ordem da amostra (B-1)", () => {
  expect(ORDEM("pt")).toEqual(["Últimas 24 horas", "Hoje", "Ontem", "Semana", "Mês", "6 meses", "12 meses", "Geral", "Personalizado"]);
});
