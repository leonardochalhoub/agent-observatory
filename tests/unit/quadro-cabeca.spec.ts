// Tarefa 341 (eval_1, tipos e unidade): o rótulo do ícone de ordem nos três idiomas e o selo sem o texto "Ordem sua" visível.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { define } from "../../src/lib/idioma";
import { SeloOrdem } from "../../src/components/MoverCartao";

const tabela = JSON.parse(readFileSync(new URL("../../src/i18n/principal.json", import.meta.url), "utf8")) as Record<string, string[]>;
const ROTULO = "Ordem sua. Voltar à ordem automática";

describe("T341 cabeça do quadro", () => {
  test("T341-U1 (B-3): o rótulo 'Ordem sua. Voltar à ordem automática' existe com espanhol e inglês, reusando as traduções que já existem", () => {
    expect(tabela[ROTULO], "chave nova em principal.json: [espanhol, inglês]").toEqual(["Orden manual. Volver al orden automático", "Your order. Back to automatic order"]);
  });

  test("T341-U2 (B-3): com ordem própria, o selo é um ícone de pessoa com o rótulo, e não mostra o texto 'Ordem sua'", () => {
    define("pt");
    const html = renderToStaticMarkup(createElement(SeloOrdem, { automatica: false, volta: () => {}, desfaz: () => {} }));
    expect(html).toContain(`aria-label="${ROTULO}"`);
    expect(html).toContain("<svg");
    expect(html).not.toContain(">Ordem sua<");
  });

  test("T341-U3 (B-4): em repouso automático, o selo é um ícone de robô com rótulo acessível e sem desfazer inline", () => {
    define("pt");
    const html = renderToStaticMarkup(createElement(SeloOrdem, { automatica: true, volta: () => {}, desfaz: () => {} }));
    expect(html).toContain('aria-label="Ordem dos bots"');
    expect(html).toContain("<svg");
    expect(html).not.toContain("Ordem automática");
    expect(html).not.toContain(">Desfazer<");
  });
});
