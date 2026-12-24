// Tarefa 243, parte 3 (faixa-da-factory): as duas funções puras da faixa, exportadas de FactoryNoTopo.tsx.
import { describe, expect, test } from "vitest";
import { enderecoDaFactory, ordemDaLista } from "../../src/components/FactoryNoTopo";

const comoObjeto = (endereco: string) => Object.fromEntries(new URLSearchParams(endereco));

describe("U-1 (B-6, R-11): a escolha troca só a factory no endereço", () => {
  test("mantém o período e os filtros; tira tarefa, run, id e offset (são da factory anterior)", () => {
    const novo = enderecoDaFactory("?periodo=mes&busca=canteiro&tarefa=3&run=9&id=4&offset=50&factory=velha", "nova");
    expect(comoObjeto(novo)).toEqual({ periodo: "mes", busca: "canteiro", factory: "nova" });
  });

  test("escolher 'Todas as factories' (null) tira o parâmetro e mantém o resto", () => {
    expect(comoObjeto(enderecoDaFactory("?factory=velha&periodo=mes", null))).toEqual({ periodo: "mes" });
  });

  test("sem nada no endereço, a factory é o único parâmetro", () => {
    expect(comoObjeto(enderecoDaFactory("", "nova"))).toEqual({ factory: "nova" });
  });
});

describe("U-2 (B-4, R-6): a ordem da lista", () => {
  test("Todas as factories no alto, as factories na ordem dada e Sem factory no fim", () => {
    expect(ordemDaLista(["fabrica-b", "fabrica-a"])).toEqual(["todas", "fabrica-b", "fabrica-a", "sem-factory"]);
  });

  test("sem nenhuma factory declarada, a lista tem só Todas e Sem factory", () => {
    expect(ordemDaLista([])).toEqual(["todas", "sem-factory"]);
  });
});
