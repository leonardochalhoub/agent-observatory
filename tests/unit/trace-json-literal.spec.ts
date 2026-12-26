import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Inteiro } from "../../src/components/PassoPainel";
import type { PassosDoTrace } from "../../src/server/trace-passos";

test("TJL-1: o painel formata JSON sem mudar os dígitos do documento", () => {
  const dados: PassosDoTrace = {
    recebeu: null,
    entregou: {
      role: "assistant",
      name: "assistant",
      text: '{"serie":9007199254740993,"escala":1.2300e-20,"etiqueta":"{,}"}',
      truncated: false,
      cutAtBytes: null,
      fonte: "t.jsonl:102",
      segredos: 0,
    },
    contexto: [],
    passos: [],
    total: 0,
    ferramentas: 0,
    erros: 0,
  };
  const html = renderToStaticMarkup(createElement(Inteiro, { run: "1", dados, emAndamento: false }));
  expect(html).toContain('data-formato="json"');
  expect(html).toContain("9007199254740993");
  expect(html).toContain("1.2300e-20");
  expect(html).toContain("{,}");
});
