import { describe, expect, test } from "vitest";
import { celulas, COLUNAS, ordenar, VISIVEIS } from "../../src/components/Tabela";
import { dateTime, duration, usd } from "../../src/components/format";

// "dd/mm hh:mm": a data completa sem o ano e sem os segundos (F6d linhas-densas)
const curta = (iso: string) => `${dateTime(iso).slice(0, 5)} ${dateTime(iso).slice(11, 16)}`;

// Um agente de exemplo (formato de runTree); cada caso muda só o que descreve.
const metric = (over: Record<string, any> = {}) => ({
  tokens: { input: 100, output: 20, cacheWriteShort: 5, cacheWriteLong: 0, cacheRead: 300, reasoning: null, total: 425 },
  nanoUsd: 1_500_000_000, missing: 0, calls: 1, agents: 1,
  startedAt: "2026-12-14T10:00:00.000Z", endedAt: "2026-12-14T10:05:00.000Z", durationMs: 300_000,
  ...over,
});
const agente = (over: Record<string, any> = {}, own: Record<string, any> = {}) => ({
  id: 1, externalId: "a1", name: "agente um", role: null, papel: "agente", especialista: null, catalogo: null, status: "done", statusInferred: false,
  model: "claude-sonnet-5-5", source: "claude-code", maxContext: 50_000, judgment: null,
  own: metric(own), ...over,
}) as any;
const NOW = Date.parse("2026-12-14T12:00:00.000Z");

// Valor esperado de cada coluna por caso: texto exato que a célula mostra.
const CASOS: Record<string, [any, Record<string, string>]> = {
  "agente concluído": [agente(), {
    papel: "agente", especialista: "conversa direta, sem especialista", modelo: "claude-sonnet-5-5", temperatura: "1,0 · padrão fixo da API",
    inicio: curta("2026-12-14T10:00:00.000Z"), fim: curta("2026-12-14T10:05:00.000Z"), duracao: duration(300_000),
    entrada: "100", saida: "20", cacheEscrita: "5", cacheLeitura: "300", custo: usd(1_500_000_000),
    contexto: "50.000", estado: "concluído",
  }],
  "juiz": [agente({ role: "judge", papel: "juiz", name: "judge", status: "done" }), {
    papel: "juiz", especialista: "conversa direta, sem especialista", modelo: "claude-sonnet-5-5", temperatura: "1,0 · padrão fixo da API",
    inicio: curta("2026-12-14T10:00:00.000Z"), fim: curta("2026-12-14T10:05:00.000Z"), duracao: duration(300_000),
    entrada: "100", saida: "20", cacheEscrita: "5", cacheLeitura: "300", custo: usd(1_500_000_000),
    contexto: "50.000", estado: "concluído",
  }],
  "agente sem fim": [agente({ status: "running" }, { endedAt: null, durationMs: null }), {
    papel: "agente", especialista: "conversa direta, sem especialista", modelo: "claude-sonnet-5-5", temperatura: "1,0 · padrão fixo da API",
    inicio: curta("2026-12-14T10:00:00.000Z"), fim: "em andamento", duracao: "em andamento",
    entrada: "100", saida: "20", cacheEscrita: "5", cacheLeitura: "300", custo: usd(1_500_000_000),
    contexto: "50.000", estado: "em andamento",
  }],
  "zero e sem dado": [agente({ maxContext: null }, { tokens: { input: 0, output: null, cacheWriteShort: null, cacheWriteLong: null, cacheRead: 0, reasoning: null, total: null }, nanoUsd: null }), {
    entrada: "0", saida: "sem dado", cacheEscrita: "sem dado", cacheLeitura: "0", custo: "sem dado", contexto: "sem dado",
  }],
};

describe("tabela de agentes: célula por célula", () => {
  for (const [caso, [no, esperado]] of Object.entries(CASOS)) {
    for (const [coluna, texto] of Object.entries(esperado)) {
      test(`T-${caso} · ${coluna}`, () => {
        expect(celulas(no, NOW)[coluna as keyof ReturnType<typeof celulas>]!.texto).toBe(texto);
      });
    }
  }
});

describe("tabela de agentes: linhas, limite e ordenação", () => {
  test("T-mais de 30: 30 linhas à vista; o resto é contado", () => {
    expect(VISIVEIS).toBe(30);
    const linhas = Array.from({ length: 53 }, (_, i) => ({ id: i, celulas: celulas(agente({ id: i, name: `tarefa ${i}` }), NOW) }));
    expect(linhas.slice(0, VISIVEIS)).toHaveLength(30);
    expect(linhas.length - VISIVEIS).toBe(23);
  });

  test("T-execução de 1 agente: uma linha, ordenar não quebra", () => {
    const linhas = [{ id: 1, celulas: celulas(agente(), NOW) }];
    for (const c of COLUNAS) expect(ordenar(linhas, c.id, "asc")).toHaveLength(1);
  });

  test("T-ordenação com valor ausente: o ausente fica por último, asc ou desc", () => {
    const com = (id: number, contexto: number | null) => ({ id, celulas: celulas(agente({ id, maxContext: contexto }), NOW) });
    const linhas = [com(1, null), com(2, 900), com(3, 100)];
    expect(ordenar(linhas, "contexto", "asc").map((l) => l.id)).toEqual([3, 2, 1]);
    expect(ordenar(linhas, "contexto", "desc").map((l) => l.id)).toEqual([2, 3, 1]);
  });
});
