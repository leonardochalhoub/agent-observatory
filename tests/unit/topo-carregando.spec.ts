// O topo da Tokenomics enquanto o recorte novo não chega: diz Carregando no lugar do número, nunca "sem dado". Dados inventados.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Topo } from "../../src/components/tokenomics/topo";

const desenha = (mais: object) => renderToStaticMarkup(createElement(Topo, {
  f: "", c: { unid: [], dias: [] }, r: null, tokensDoRecorte: null, diasCivis24h: false,
  tempos: { somada: null, ativo: null, aberta: null }, indice: null, ...mais,
} as never));
/** O que o cartão diz: o primeiro `dd`. */
const cartao = (html: string, id: string) => html.split(`data-testid="tokenomics-topo-${id}"`)[1]!.match(/<dd>(.*?)<\/dd>/)![1];
const IDS = ["equivalente", "custo-tarefa", "tokens"];

test("B-1: carregando, os três números do servidor dizem Carregando, sem motivo de falta", () => {
  const html = desenha({ carregando: true });
  expect(IDS.map((id) => cartao(html, id))).toEqual(["Carregando", "Carregando", "Carregando"]);
  expect(html).not.toContain("a conta de tokens não chegou");
});

test("B-2: sem estar carregando, a falta continua sem dado", () => {
  const html = desenha({});
  expect(IDS.map((id) => cartao(html, id))).toEqual(["sem dado", "sem dado", "sem dado"]);
});
