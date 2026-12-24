// F19 finops-barras (unidade): ordem por custo, as 5 maiores com "Outros", e a largura de cada barra.
import { describe, expect, it } from "vitest";
import { largura, maiores, porCusto } from "../../src/lib/barras";
import { tituloDoDespacho } from "../../src/server/metrics";

const linha = (key: string, usd: number | null, missing = 0) => ({ key, metric: { nanoUsd: usd === null ? null : usd * 1e9, missing } }) as any;
const chaves = (l: { key: string }[]) => l.map((x) => x.key);

describe("porCusto", () => {
  it("BU-1: do maior para o menor, nulo no fim, empate pela chave, sem mudar a lista recebida", () => {
    const entrada = [linha("c", 1), linha("sem", null), linha("b", 5), linha("a", 5)];
    expect(chaves(porCusto(entrada))).toEqual(["a", "b", "c", "sem"]);
    expect(chaves(entrada)).toEqual(["c", "sem", "b", "a"]);
  });
});

describe("maiores", () => {
  it("BU-2: as 5 maiores e a soma do resto, com os parciais somados", () => {
    const r = maiores([10, 8, 6, 4, 2, 1, 0.5, 0.25].map((v, i) => linha(`p${i}`, v, i >= 6 ? 2 : 0)));
    expect(chaves(r.itens)).toEqual(["p0", "p1", "p2", "p3", "p4"]);
    expect(r.outros).toEqual({ n: 3, nanoUsd: 1.75e9, missing: 4 });
  });
  it("BU-3: até 6 itens aparecem todos: um 'Outros (1)' não diz nada", () => {
    const seis = maiores([6, 5, 4, 3, 2, 1].map((v, i) => linha(`p${i}`, v)));
    expect(seis.itens).toHaveLength(6);
    expect(seis.outros).toBeNull();
    expect(maiores([]).itens).toEqual([]);
    expect(maiores([]).outros).toBeNull();
  });
  it("BU-4: no resto, custo nulo não vira zero; se todos faltarem, a soma também falta", () => {
    const base = [10, 9, 8, 7, 6].map((v, i) => linha(`p${i}`, v));
    expect(maiores([...base, linha("x", 1), linha("y", null)]).outros).toMatchObject({ n: 2, nanoUsd: 1e9 });
    expect(maiores([...base, linha("x", null), linha("y", null)]).outros).toMatchObject({ n: 2, nanoUsd: null });
  });
});

describe("largura", () => {
  it("BU-5: proporcional à maior, a partir de 0; o que existe nunca some", () => {
    expect(largura(10, 10)).toBe(100);
    expect(largura(2.5, 10)).toBe(25);
    expect(largura(0, 10)).toBe(0);
    expect(largura(null, 10)).toBe(0);
    expect(largura(3, 0)).toBe(0);
    expect(largura(0.0001, 1000)).toBe(1);
    // 1 / 1000 = 0,1%: sobe para o piso de 1%
    expect(largura(1, 1000)).toBe(1);
  });
});

describe("tituloDoDespacho", () => {
  it("BU-6: a linha do papel não é nome: vale o título da tarefa; título próprio continua valendo", () => {
    const item = { title: "Empresa, fase 4: cofre da empresa" };
    for (const title of ["Papel: worker Lia | claude-best-practices-specialist; leia a definição dele e...", "Papel declarado: agentspec genai-architect", ""]) expect(tituloDoDespacho(item, { title }), title).toBe(item.title);
    for (const title of ["Cofre da empresa: telas", "Papelaria: cadastro de produtos"]) expect(tituloDoDespacho(item, { title })).toBe(title);
  });
});
