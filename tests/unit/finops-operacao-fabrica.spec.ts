// gasto-por-factory: a lista de operações filtra por factory, e o filtro "Factory" tem as opções por nome (sem factory no fim).
// Puro, sem banco.
import { expect, test } from "vitest";
import { filtra, opcoes, SEM_FILTRO, type Filtro, type Operacao } from "../../src/lib/operacoes";

const op = (id: number, x: Partial<Operacao> = {}): Operacao => ({
  id, agente: `a${id}`, titulo: `Tarefa ${id}`, quando: `2026-12-22T10:${String(id).padStart(2, "0")}:00.000Z`, projeto: "loja", factory: "sem-factory", papel: "worker",
  modelos: ["claude-sonnet-5-5"], cobranca: "subscription", tokens: 1000, nanoUsd: 1_000_000 * id, missing: 0, calls: 1, ...x,
});
const ids = (l: Operacao[]) => l.map((o) => o.id);
const LISTA = [
  op(1, { factory: "horta", papel: "supervisor" }),
  op(2, { factory: "horta", papel: "worker" }),
  op(3, { factory: "zeta" }),
  op(4, { factory: "sem-factory" }),
];
const com = (x: Partial<Filtro>): Filtro => ({ ...SEM_FILTRO, ...x });

// OPF-1 (B-2, A-4): escolher uma factory deixa só as operações dela, e junto com os outros filtros
test("OPF-1 o filtro de factory deixa só as operações dela e vale junto com o papel", () => {
  expect(SEM_FILTRO.factory, "vazio é todas").toBe("");
  expect(ids(filtra(LISTA, com({ factory: "horta" })))).toEqual([1, 2]);
  expect(ids(filtra(LISTA, com({ factory: "horta", papel: "worker" })))).toEqual([2]);
  expect(ids(filtra(LISTA, com({ factory: "sem-factory" })))).toEqual([4]);
  expect(ids(filtra(LISTA, com({ factory: "" })))).toEqual([1, 2, 3, 4]);
});

// OPF-2 (A-4): as opções vêm por nome, com "sem-factory" no fim, e só as que têm linha
test("OPF-2 opcoes().factories: por nome, sem factory por último, só as que aparecem", () => {
  const nomes = new Map([["horta", "Horta"], ["zeta", "Zeta"], ["sem-factory", "Sem factory"]]);
  expect(opcoes(LISTA, nomes).factories).toEqual([
    { key: "horta", nome: "Horta" },
    { key: "zeta", nome: "Zeta" },
    { key: "sem-factory", nome: "Sem factory" },
  ]);
  expect(opcoes(LISTA.slice(0, 2), nomes).factories).toEqual([{ key: "horta", nome: "Horta" }]);
  expect(opcoes([], nomes).factories).toEqual([]);
});
