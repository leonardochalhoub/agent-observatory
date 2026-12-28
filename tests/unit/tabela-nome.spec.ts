// Coluna Nome da aba Tabela: texto vindo de tituloDoNo (o mesmo do nó), corte em 60, ordenação. Um teste por linha da tabela de casos.
import { describe, expect, test } from "vitest";
import { celulas, COLUNAS, ordenar } from "../../src/components/Tabela";
import { cortaNome, tituloDoNo } from "../../src/lib/titulo";

const NOW = Date.parse("2026-12-14T12:00:00.000Z");
const tokens = { input: 100, output: 20, cacheWriteShort: 5, cacheWriteLong: 0, cacheRead: 300, reasoning: null, total: 425 };
const agente = (over: Record<string, any> = {}) => ({
  id: 1, externalId: "a1", name: "agente", role: "worker", papel: "worker", especialista: null, catalogo: "outro", status: "done", statusInferred: false,
  model: "claude-sonnet-5-5", source: "claude-code", maxContext: 50_000, judgment: null,
  own: { tokens, nanoUsd: 1_000_000_000, missing: 0, calls: 1, agents: 1, startedAt: "2026-12-14T10:00:00.000Z", endedAt: "2026-12-14T10:05:00.000Z", durationMs: 300_000 },
  ...over,
}) as any;
const linha = (id: number, over: Record<string, any> = {}) => ({ id, celulas: celulas(agente({ id, ...over }), NOW) });
const ids = (ls: { id: number }[]) => ls.map((l) => l.id);

describe("coluna Nome (B-1, B-2)", () => {
  test("T-supervisor com título: Nome é o título do nó", () => {
    const c = celulas(agente({ papel: "supervisor", name: "Terminar o E2E da Escola" }), NOW).nome;
    expect(c.texto).toBe("Terminar o E2E da Escola");
    expect(c.completo).toBe("Terminar o E2E da Escola");
  });

  test("T-worker com título: Nome é o título do nó", () => {
    const c = celulas(agente({ papel: "worker", name: "Auth callback orphan" }), NOW).nome;
    expect(c.texto).toBe("Auth callback orphan");
  });

  test("T-título compartilhado: Nome é tituloDoNo, sem segunda regra", () => {
    const no = agente({ papel: "worker", name: "Caminho do aluno e2e" });
    expect(celulas(no, NOW).nome.completo).toBe(tituloDoNo({ name: no.name, model: no.model, juiz: false }));
  });

  test("T-ordem de colunas: nome logo depois de papel", () => {
    expect(COLUNAS.map((c) => c.id).slice(0, 3)).toEqual(["papel", "nome", "especialista"]);
    expect(COLUNAS[1]).toEqual({ id: "nome", rotulo: "Nome" });
  });
});

describe("juiz (B-3)", () => {
  test("T-juiz: 'judge' em qualquer caixa vira 'avaliador <modelo>', igual ao nó", () => {
    const c = celulas(agente({ papel: "juiz", role: "judge", name: "JUDGE", model: "claude-x" }), NOW).nome;
    expect(c.texto).toBe("avaliador claude-x");
    expect(c.completo).toBe("avaliador claude-x");
  });

  test("T-juiz sem modelo: 'avaliador sem modelo registrado'", () => {
    expect(celulas(agente({ papel: "juiz", name: "judge", model: null }), NOW).nome.texto).toBe("avaliador sem modelo registrado");
  });

  test("T-juiz com outro nome: mostra o nome", () => {
    expect(celulas(agente({ papel: "juiz", name: "Bruno", model: "claude-x" }), NOW).nome.texto).toBe("Bruno");
  });
});

describe("agente sem título (tabela de casos)", () => {
  test("T-sem título: nome vazio e ordem nula (vai ao fim)", () => {
    for (const name of ["", null]) {
      const c = celulas(agente({ name }), NOW).nome;
      expect(c.texto).toBe("");
      expect(c.ordem).toBeNull();
    }
  });
});

describe("corte em 60 caracteres (B-4)", () => {
  test("T-corte: até 60 fica igual", () => {
    const s = "a".repeat(60);
    expect(cortaNome(s, 60)).toBe(s);
  });

  test("T-corte: 61 vira 59 + reticências, com o nome completo no title", () => {
    const s = "b".repeat(61);
    const c = celulas(agente({ name: s }), NOW).nome;
    expect(c.texto).toBe(`${"b".repeat(59)}…`);
    expect([...c.texto]).toHaveLength(60);
    expect(c.completo).toBe(s);
  });

  test("T-corte: o título cortado usa a primeira linha", () => {
    const c = celulas(agente({ name: "primeira\nsegunda" }), NOW).nome;
    expect(c.texto).toBe("primeira");
    expect(c.completo).toBe("primeira\nsegunda");
  });
});

describe("ordenação pela coluna Nome (B-5)", () => {
  test("T-ordenação: pt-BR asc e desc, estável nos empates, nulos sempre por último", () => {
    const linhas = [
      linha(1, { name: "Zeta" }),
      linha(2, { name: "" }),
      linha(3, { name: "álvaro" }),
      linha(4, { name: "Beta" }),
      linha(5, { name: "Beta" }),
    ];
    expect(ids(ordenar(linhas, "nome", "asc"))).toEqual([3, 4, 5, 1, 2]);
    expect(ids(ordenar(linhas, "nome", "desc"))).toEqual([1, 4, 5, 3, 2]);
  });
});
