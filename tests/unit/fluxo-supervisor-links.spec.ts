// Tarefa 424 (quadro-supervisor): da faixa do SUPERVISOR se abre cada tarefa que está com ele. Tudo inventado (Loja Aurora).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { FaixaSupervisor } from "../../src/components/Fluxo";
import type { Etapa } from "../../src/lib/fluxo";

const item = (n: number, over: Partial<Etapa["itens"][number]> = {}) => ({
  texto: `Loja Aurora ${n}`, href: `/tarefas/${n}`, worker: null, especialista: null, desde: null, ...over,
});
const etapa = (itens: Etapa["itens"]): Etapa => ({ n: itens.length, parcial: false, itens });
const botao = { type: "button" as const, "data-testid": "fluxo-etapa-supervisor", "aria-expanded": false, "aria-controls": "lista", onClick: () => {} };
const html = (e: Etapa, siglas: Record<string, string> = {}) => renderToStaticMarkup(createElement(FaixaSupervisor, { etapa: e, siglas, botao }));
/** só o botão, do abre até o fecha */
const dentroDoBotao = (s: string) => s.match(/<button[\s\S]*?<\/button>/)?.[0] ?? "";

describe("faixa do SUPERVISOR com links", () => {
  test("cada tarefa vira um link para a página dela, com a sigla quando há", () => {
    const s = html(etapa([item(7), item(8)]), { "7": "LAU-7" });
    expect(s.match(/<a /g)).toHaveLength(2);
    expect(s).toMatch(/<a [^>]*href="\/tarefas\/7"[^>]*>LAU-7<\/a>/);
    expect(s).toMatch(/<a [^>]*href="\/tarefas\/8"[^>]*>8<\/a>/);
    expect(s).toContain('aria-label="LAU-7: Loja Aurora 7"');
    expect(s).toContain('title="8: Loja Aurora 8"');
  });

  test("nenhum link dentro do botão, e o botão mantém o data-testid", () => {
    const s = html(etapa([item(7), item(8)]), { "7": "LAU-7" });
    expect(dentroDoBotao(s)).not.toBe("");
    expect(dentroDoBotao(s)).not.toContain("<a ");
    expect(dentroDoBotao(s)).toContain('data-testid="fluxo-etapa-supervisor"');
  });

  test("sem tarefa, sem link", () => {
    const s = html(etapa([]));
    expect(s).not.toContain("<a ");
    expect(s).toContain('data-testid="fluxo-etapa-supervisor"');
  });

  test("item sem página não vira link", () => {
    const s = html(etapa([item(9, { href: null })]));
    expect(s).not.toContain("<a ");
  });
});
