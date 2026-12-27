// Teste Simples (tarefa 420c): o link "Ver resposta" do mapa só existe com resposta registrada; sem ela, a linha é a de sempre.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { PercursoPergunta } from "../../src/components/PercursoPergunta";
import type { RegistroTesteSimples } from "../../src/server/teste-simples";

// o Fluxo lê a URL pelo Next; sem o roteador no render do servidor, a leitura devolve URL vazia (como nos outros testes)
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));

// dados inventados (Loja Aurora), sem nada real
const concluido: RegistroTesteSimples = {
  id: "aurora-0001",
  em: "2026-12-27T15:00:00.000Z",
  pergunta: "Qual o prazo da entrega da Loja Aurora?",
  resposta: "Três dias úteis.",
  estado: "concluido",
  motivo: null,
  supervisor: { dispatch: "despacho-1", especialista: "Planejador" },
  worker: { dispatch: "despacho-2", especialista: "Desenvolvedor" },
  tempos: { supervisorMs: 1200, primeiroWorkerMs: 5400, respostaMs: 9800 },
};

const html = (registro: RegistroTesteSimples) => renderToStaticMarkup(createElement(PercursoPergunta, { registro }));

test("TSL-1 com resposta registrada, o link leva à âncora do cartão da resposta", () => {
  const marcado = html(concluido);
  expect(marcado).toContain('href="#resposta-aurora-0001"');
  expect(marcado).toContain("Ver resposta");
  expect(marcado).toContain('data-testid="percurso-resposta"');
});

test("TSL-2 sem resposta registrada (respostaMs null), não há link nem o texto dele", () => {
  const marcado = html({ ...concluido, tempos: { ...concluido.tempos, respostaMs: null } });
  expect(marcado).not.toContain("percurso-ver");
  expect(marcado).not.toContain("Ver resposta");
  expect(marcado).toContain('data-testid="percurso-ultimo"');
});
