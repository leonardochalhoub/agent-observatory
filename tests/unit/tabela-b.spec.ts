// Tabela: ordenação por coluna, aria-sort, ausente no fim e limite de 30 à vista. Um teste por célula da tabela de casos.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { ariaSort, celulas, COLUNAS, type ColunaId, ordenar, proximaOrdem, Tabela, VISIVEIS } from "../../src/components/Tabela";

const NOW = Date.parse("2026-12-14T12:00:00.000Z");
const tokens = (over: Record<string, number | null> = {}) => ({ input: 100, output: 20, cacheWriteShort: 5, cacheWriteLong: 0, cacheRead: 300, reasoning: null, total: 425, ...over });
const metric = (over: Record<string, any> = {}) => ({
  tokens: tokens(), nanoUsd: 1_500_000_000, missing: 0, calls: 1, agents: 1,
  startedAt: "2026-12-14T10:00:00.000Z", endedAt: "2026-12-14T10:05:00.000Z", durationMs: 300_000,
  ...over,
});
const agente = (over: Record<string, any> = {}, own: Record<string, any> = {}) => ({
  id: 1, externalId: "a1", name: "agente um", role: "worker", papel: "worker", especialista: "x", catalogo: "outro", status: "done", statusInferred: false,
  model: "claude-sonnet-5-5", source: "claude-code", maxContext: 50_000, judgment: null,
  own: metric(own), ...over,
}) as any;
const linha = (id: number, over: Record<string, any> = {}, own: Record<string, any> = {}) => ({ id, celulas: celulas(agente({ id, name: `agente ${id}`, ...over }, own), NOW) });
const ids = (ls: { id: number }[]) => ls.map((l) => l.id);

describe("ciclo de clique no cabeçalho (B-1)", () => {
  test("T-clique: inativa → asc; asc → desc; desc → nenhuma; outra coluna começa em asc", () => {
    expect(proximaOrdem(null, "custo")).toEqual({ coluna: "custo", direcao: "asc" });
    expect(proximaOrdem({ coluna: "custo", direcao: "asc" }, "custo")).toEqual({ coluna: "custo", direcao: "desc" });
    expect(proximaOrdem({ coluna: "custo", direcao: "desc" }, "custo")).toBeNull();
    expect(proximaOrdem({ coluna: "custo", direcao: "asc" }, "entrada")).toEqual({ coluna: "entrada", direcao: "asc" });
  });
});

describe("aria-sort (B-2)", () => {
  test("T-aria-sort: ascending, descending na coluna ativa; none nas outras", () => {
    expect(ariaSort(null, "custo")).toBe("none");
    expect(ariaSort({ coluna: "custo", direcao: "asc" }, "custo")).toBe("ascending");
    expect(ariaSort({ coluna: "custo", direcao: "desc" }, "custo")).toBe("descending");
    expect(ariaSort({ coluna: "custo", direcao: "asc" }, "entrada")).toBe("none");
  });

  test("T-aria-sort no DOM: um th com descending e os outros com none", () => {
    const html = renderToStaticMarkup(createElement(Tabela, { nodes: [agente()], sort: { coluna: "custo", direcao: "desc" } }));
    expect(html.match(/aria-sort="descending"/g)).toHaveLength(1);
    expect(html.match(/aria-sort="none"/g)).toHaveLength(COLUNAS.length - 1);
  });
});

describe("ordenação por tipo de coluna (tabela de casos)", () => {
  test("T-texto: papel asc e desc", () => {
    const linhas = [linha(1, { papel: "sub-worker" }), linha(2, { papel: "agente" }), linha(3, { papel: "supervisor" })];
    expect(ids(ordenar(linhas, "papel", "asc"))).toEqual([2, 1, 3]);
    expect(ids(ordenar(linhas, "papel", "desc"))).toEqual([3, 1, 2]);
  });

  test("T-número: entrada asc e desc, ausente por último", () => {
    const linhas = [linha(1, {}, { tokens: tokens({ input: 20 }) }), linha(2, {}, { tokens: tokens({ input: 100 }) }), linha(3, {}, { tokens: tokens({ input: null }) }), linha(4, {}, { tokens: tokens({ input: 0 }) })];
    expect(ids(ordenar(linhas, "entrada", "asc"))).toEqual([4, 1, 2, 3]);
    expect(ids(ordenar(linhas, "entrada", "desc"))).toEqual([2, 1, 4, 3]);
  });

  test("T-número com dinheiro: custo asc e desc, sem dado por último", () => {
    const linhas = [linha(1, {}, { nanoUsd: 2_000_000_000 }), linha(2, {}, { nanoUsd: null }), linha(3, {}, { nanoUsd: 1_000_000_000 })];
    expect(ids(ordenar(linhas, "custo", "asc"))).toEqual([3, 1, 2]);
    expect(ids(ordenar(linhas, "custo", "desc"))).toEqual([1, 3, 2]);
  });

  test("T-data: inicio asc e desc, ausente por último", () => {
    const linhas = [
      linha(1, {}, { startedAt: "2026-12-14T09:00:00.000Z" }),
      linha(2, {}, { startedAt: "2026-12-14T08:00:00.000Z" }),
      linha(3, {}, { startedAt: null }),
    ];
    expect(ids(ordenar(linhas, "inicio", "asc"))).toEqual([2, 1, 3]);
    expect(ids(ordenar(linhas, "inicio", "desc"))).toEqual([1, 2, 3]);
  });

  test("T-duração: duracao asc e desc; em andamento (sem fim) por último", () => {
    const linhas = [
      linha(1, {}, { durationMs: 300_000 }),
      linha(2, {}, { durationMs: 60_000 }),
      linha(3, {}, { endedAt: null, durationMs: null }),
    ];
    expect(ids(ordenar(linhas, "duracao", "asc"))).toEqual([2, 1, 3]);
    expect(ids(ordenar(linhas, "duracao", "desc"))).toEqual([1, 2, 3]);
  });
});

describe("valor ausente vai sempre para o fim (B-5)", () => {
  // um agente com o campo ausente; o outro tem valor em tudo. Ausente fica por último nos dois sentidos.
  const AUSENTE: Partial<Record<ColunaId, [Record<string, any>, Record<string, any>]>> = {
    especialista: [{ especialista: null, catalogo: null }, {}],
    modelo: [{ model: null }, {}],
    temperatura: [{ model: null }, {}],
    inicio: [{}, { startedAt: null }],
    fim: [{}, { endedAt: null, durationMs: null }],
    duracao: [{}, { endedAt: null, durationMs: null }],
    entrada: [{}, { tokens: tokens({ input: null }) }],
    saida: [{}, { tokens: tokens({ output: null }) }],
    cacheEscrita: [{}, { tokens: tokens({ cacheWriteShort: null, cacheWriteLong: null }) }],
    cacheLeitura: [{}, { tokens: tokens({ cacheRead: null }) }],
    custo: [{}, { nanoUsd: null }],
    contexto: [{ maxContext: null }, {}],
  };

  for (const c of COLUNAS) {
    // "estado" não tem ausente: o status é sempre preenchido
    if (!AUSENTE[c.id]) continue;
    test(`T-ausente · ${c.id}: vai ao fim em asc e em desc`, () => {
      const [over, own] = AUSENTE[c.id]!;
      const linhas = [linha(1, { role: "worker" }), linha(2, over, own)];
      expect(ids(ordenar(linhas, c.id, "asc"))).toEqual([1, 2]);
      expect(ids(ordenar(linhas, c.id, "desc"))).toEqual([1, 2]);
    });
  }
});

describe("mais de 30 agentes (B-7)", () => {
  test("T-mais de 30: 30 à vista, 'Mais 1 itens', e a ordem vale para os 31", () => {
    expect(VISIVEIS).toBe(30);
    const nodes = Array.from({ length: 31 }, (_, i) => agente({ id: i + 1, name: `agente ${i + 1}` }, { tokens: tokens({ input: 1000 - i }) }));
    const html = renderToStaticMarkup(createElement(Tabela, { nodes }));
    expect(html.match(/data-testid="linha-agente"/g)).toHaveLength(31);
    expect(html).toContain("Mais 1 itens");
    const linhas = nodes.map((no) => ({ id: no.id, celulas: celulas(no, NOW) }));
    expect(ids(ordenar(linhas, "entrada", "asc"))[0]).toBe(31);
  });
});

describe("juiz e execução de 1 agente (tabela de casos)", () => {
  test("T-juiz: papel mostra 'juiz Bruno' e ordena com os demais papéis", () => {
    const juiz = linha(2, { role: "judge", papel: "juiz", name: "Bruno" });
    expect(juiz.celulas.papel.texto).toBe("juiz Bruno");
    const linhas = [linha(1), juiz, linha(3, { papel: "agente" })];
    expect(ids(ordenar(linhas, "papel", "asc"))).toEqual([3, 2, 1]);
  });

  test("T-execução de 1 agente: uma linha; ordenar e renderizar em toda coluna não quebram", () => {
    const linhas = [linha(1)];
    for (const c of COLUNAS) {
      expect(ordenar(linhas, c.id, "asc")).toHaveLength(1);
      expect(ordenar(linhas, c.id, "desc")).toHaveLength(1);
      const html = renderToStaticMarkup(createElement(Tabela, { nodes: [agente()], sort: { coluna: c.id, direcao: "asc" } }));
      expect(html.match(/data-testid="linha-agente"/g)).toHaveLength(1);
    }
  });

  test("T-colisão: dois agentes com o mesmo nome e mesmo papel ficam os dois, na ordem da lista", () => {
    const linhas = [linha(1, { role: null, name: "x" }), linha(2, { role: null, name: "x" })];
    expect(ids(ordenar(linhas, "papel", "asc"))).toEqual([1, 2]);
  });
});

describe("papel estrutural e especialista na tabela", () => {
  test("T-papel: a coluna Papel usa o papel da posição, nunca o role", () => {
    const c = linha(1, { role: "Líder sintético", papel: "worker", especialista: "Líder sintético", catalogo: "outro" }).celulas;
    expect(c.papel.texto).toBe("worker");
    expect(c.especialista.texto).toBe("Líder sintético (outro)");
    expect(COLUNAS.map((x) => x.id).slice(0, 3)).toEqual(["papel", "nome", "especialista"]);
  });
});
