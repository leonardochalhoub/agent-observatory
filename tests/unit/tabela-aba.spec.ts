import { describe, expect, test } from "vitest";
import { TABS } from "../../src/components/RunTabs";

// Ordem e rótulos das abas da página /?run=: Tabela vem depois de Arquitetura e Linha do tempo.
describe("abas da execução", () => {
  test("B-1 Tabela é a terceira aba, depois de Arquitetura e Linha do tempo", () => {
    expect(TABS.map((t) => [t.id, t.label])).toEqual([
      ["arquitetura", "Arquitetura"],
      ["linha", "Linha do tempo"],
      ["tabela", "Tabela"],
    ]);
  });
});
