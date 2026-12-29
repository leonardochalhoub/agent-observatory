// o cartão renderizado no servidor (SSR) mostra os dados da tarefa e diz o que falta. Dados inventados (Loja Aurora).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
// @ts-ignore: o export ainda não existe na base; até lá a importação falha (vermelho) sem quebrar o tsc do build
import { FluxoCartao } from "../../src/components/Fluxo";
// @ts-ignore: o tipo ainda não existe na base; até lá a importação falha (vermelho) sem quebrar o tsc do build
import type { CartaoDaTarefa } from "../../src/lib/fluxo";

const cheio: CartaoDaTarefa = {
  numero: 7,
  sigla: "LAU-7",
  titulo: "Loja Aurora: checkout",
  lugar: "implementa",
  desde: "2026-12-28T15:05:00Z",
  supervisor: { valor: "Davi", motivo: null },
  workers: [{ nome: "Nina", especialidade: { valor: "especialista-telas", motivo: null }, modelo: { valor: "claude-sonnet-5-5", motivo: null } }],
  custo: { valor: 2_500_000_000, motivo: null },
  tempo: { valor: 5_400_000, motivo: null },
  links: { tarefa: "/tarefas/7", spec: "/tarefas/7?aba=spec", pr: null },
};
const html = (c: CartaoDaTarefa) => renderToStaticMarkup(createElement(FluxoCartao, { cartao: c }));

describe("cartão do fluxo", () => {
  test("B-1 mostra sigla, título, lugar, hora, SUPERVISOR, WORKERS com especialidade e modelo, custo e tempo", () => {
    const s = html(cheio);
    for (const texto of ["LAU-7", "Loja Aurora: checkout", "Davi", "Nina", "especialista-telas", "claude-sonnet-5-5"]) expect(s, texto).toContain(texto);
    expect(s).toMatch(/12:05/); // 15:05 UTC são 12:05 em São Paulo
    expect(s).toMatch(/US\$\s?2[.,]50/);
    expect(s).toMatch(/\b90\b|1 ?h ?30/); // 90 minutos
  });

  test("B-2 custo e modelo sem dado aparecem como falta, nunca como zero", () => {
    const s = html({
      ...cheio,
      custo: { valor: null, motivo: "custo não calculado" },
      workers: [{ ...cheio.workers[0]!, modelo: { valor: null, motivo: "sem dado" } }],
    });
    expect(s).toContain("custo não calculado");
    expect(s).toContain("sem dado");
    expect(s).not.toMatch(/US\$\s?0[.,]00/);
  });

  test("B-3 sem PR: links para a tarefa e a spec, e 'sem PR' no lugar do PR", () => {
    const s = html(cheio);
    expect(s).toMatch(/href="\/tarefas\/7"/);
    expect(s).toMatch(/href="\/tarefas\/7\?aba=spec"/);
    expect(s).toContain("sem PR");
  });

  test("B-4 com PR, o link do PR aparece e o 'sem PR' some", () => {
    const s = html({ ...cheio, links: { ...cheio.links, pr: "https://exemplo.invalid/loja-aurora/pull/7" } });
    expect(s).toContain('href="https://exemplo.invalid/loja-aurora/pull/7"');
    expect(s).not.toContain("sem PR");
  });
});
