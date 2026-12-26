// Folha relatorios-csv (tarefa 346): o CSV das operações do FinOps e da lista de Traces. Dados INVENTADOS.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";
import { define } from "../../src/lib/idioma";
import type { Operacao } from "../../src/lib/operacoes";
import type { TraceRow } from "../../src/server/traces";

const RAIZ = fileURLToPath(new URL("../../", import.meta.url));
const csv = async () => {
  const mod = await import("../../src/lib/csv").catch(() => null);
  expect(mod, "src/lib/csv.ts existe").not.toBeNull();
  return mod!;
};
afterEach(() => define("pt"));

const op = (x: Partial<Operacao> = {}): Operacao => ({
  id: 7, agente: "agente-secreto", titulo: "TITULO-SECRETO", quando: "2026-12-10T15:00:00.000Z", projeto: "loja", papel: "worker",
  modelos: ["claude-haiku-5-5"], cobranca: "subscription", tokens: 1500, nanoUsd: 2_500_000_000, missing: 0, calls: 99, factory: "padaria", ...x,
});
const trace = (x: Partial<TraceRow> = {}): TraceRow => ({
  id: 11, name: "NOME-SECRETO", papel: "juiz", especialista: "revisor", abertura: null, project: "loja", tarefa: "TAREFA-SECRETA", tarefaNumero: null, semProva: null,
  model: "claude-sonnet-5-5", effort: "low", temperature: "1,0 · padrão fixo da API", startedAt: "2026-12-10T15:00:00.000Z", endedAt: null,
  durationMs: 61_400, tokens: 0, nanoUsd: 1_250_000, spans: 5, tools: 2, errors: 0, status: "done", ...x,
});
const opcoes = { projeto: (k: string) => k, fabricas: new Map([["padaria", "Padaria Aurora"]]), modelo: "" };
/** As linhas sem o BOM e sem a quebra final. */
const linhas = (texto: string) => texto.replace(/^﻿/, "").replace(/\r\n$/, "").split("\r\n");

describe("célula", () => {
  test("CSV-1: texto que começa com = + - @ TAB ou CR ganha apóstrofo", async () => {
    const { celulaCsv } = await csv();
    for (const inicio of ["=", "+", "-", "@", "\t"]) expect(celulaCsv(`${inicio}SOMA(A1)`), JSON.stringify(inicio)).toBe(`'${inicio}SOMA(A1)`);
    expect(celulaCsv("\rSOMA(A1)"), "com CR a célula também vai entre aspas").toBe("\"'\rSOMA(A1)\"");
    expect(celulaCsv("loja = aurora")).toBe("loja = aurora");
  });

  test("CSV-2: aspas, quebra e o separador do idioma; decimal com vírgula em pt e es, ponto em en; vazio não é zero", async () => {
    const { celulaCsv } = await csv();
    expect(celulaCsv('a "b"')).toBe('"a ""b"""');
    expect(celulaCsv("a\nb")).toBe('"a\nb"');
    for (const idioma of ["pt", "es"] as const) {
      define(idioma);
      expect(celulaCsv("a;b")).toBe('"a;b"');
      expect(celulaCsv(2.5)).toBe("2,5");
    }
    define("en");
    expect(celulaCsv("a,b")).toBe('"a,b"');
    expect(celulaCsv("a;b")).toBe("a;b");
    expect(celulaCsv(2.5)).toBe("2.5");
    expect(celulaCsv(0)).toBe("0");
    expect(celulaCsv(null)).toBe("");
  });

  test("CSV-3: o arquivo tem BOM, CRLF e o nome com o dia de São Paulo", async () => {
    const { montaCsv, nomeDoCsv } = await csv();
    expect(montaCsv(["A", "B"], [[1, null]])).toBe("﻿A;B\r\n1;\r\n");
    const virada = new Date("2026-12-11T02:30:00.000Z");
    expect(nomeDoCsv("finops-operacoes", virada)).toBe("finops-operacoes-2026-12-10.csv");
    expect(nomeDoCsv("traces", virada)).toBe("traces-2026-12-10.csv");
  });
});

describe("operações do FinOps", () => {
  test("CSV-4: colunas nos três idiomas", async () => {
    const { csvDasOperacoes } = await csv();
    const cabecalho = (idioma: "pt" | "es" | "en") => (define(idioma), linhas(csvDasOperacoes([op()], opcoes))[0]);
    expect(cabecalho("pt")).toBe("Execução;Quando;Projeto;Factory;Papel;Modelo;Cobrança;Tokens;Equivalente em US$;Custo parcial");
    expect(cabecalho("es")).toBe("Ejecución;Cuándo;Proyecto;Factory;Rol;Modelo;Cobro;Tokens;Equivalente en US$;Costo parcial");
    expect(cabecalho("en")).toBe("Run,When,Project,Factory,Role,Model,Billing,Tokens,US$ equivalent,Partial cost");
  });

  test("CSV-5: uma linha por operação, na ordem recebida, sem título, agente nem chamadas", async () => {
    const { csvDasOperacoes } = await csv();
    const texto = csvDasOperacoes([op(), op({ id: 8, factory: "sem-factory", modelos: ["m-a", "m-b"], cobranca: "api", missing: 2 })], opcoes);
    expect(linhas(texto).slice(1)).toEqual([
      "7;2026-12-10 12:00;loja;Padaria Aurora;WORKER;claude-haiku-5-5;Pela assinatura;1500;2,5;não",
      "8;2026-12-10 12:00;loja;Sem factory;WORKER;m-a + m-b;Pago por uso;1500;2,5;sim",
    ]);
    expect(texto).not.toMatch(/SECRET|agente-secreto|;99/);
  });

  test("CSV-6: custo e tokens que faltam saem vazios; o projeto é neutralizado; com modelo escolhido sai só ele", async () => {
    const { csvDasOperacoes } = await csv();
    const [, linha] = linhas(csvDasOperacoes([op({ projeto: "=cmd", tokens: null, nanoUsd: null, missing: 3, modelos: ["m-a", "m-b"] })], { ...opcoes, modelo: "m-b" }));
    expect(linha).toBe("7;2026-12-10 12:00;'=cmd;Padaria Aurora;WORKER;m-b;Pela assinatura;;;");
  });
});

describe("Traces", () => {
  const projeto = (x: TraceRow) => x.project;

  test("CSV-7: colunas nos três idiomas", async () => {
    const { csvDosTraces } = await csv();
    const cabecalho = (idioma: "pt" | "es" | "en") => (define(idioma), linhas(csvDosTraces([trace()], projeto))[0]);
    expect(cabecalho("pt")).toBe("Execução;Papel;Especialista;Projeto;Modelo;Esforço;Temperatura;Início;Duração (s);Tokens;Equivalente em US$;Situação;Erros;Spans;Ferramentas");
    expect(cabecalho("es")).toBe("Ejecución;Rol;Especialista;Proyecto;Modelo;Esfuerzo;Temperatura;Inicio;Duración (s);Tokens;Equivalente en US$;Estado;Errores;Spans;Herramientas");
    expect(cabecalho("en")).toBe("Run,Role,Specialist,Project,Model,Effort,Temperature,Start,Duration (s),Tokens,US$ equivalent,Status,Errors,Spans,Tools");
  });

  test("CSV-8: sem nome nem tarefa; zero medido é zero e o que falta é vazio", async () => {
    const { csvDosTraces } = await csv();
    const falta = trace({ id: 12, especialista: null, model: null, effort: null, startedAt: null, durationMs: null, tokens: null, nanoUsd: null, project: "@loja" });
    const texto = csvDosTraces([trace(), falta], projeto);
    expect(linhas(texto).slice(1)).toEqual([
      "11;JUIZ;revisor;loja;claude-sonnet-5-5;low;1,0 · padrão fixo da API;2026-12-10 12:00;61;0;0,00125;concluído;0;5;2",
      "12;JUIZ;;'@loja;;;1,0 · padrão fixo da API;;;;;concluído;0;5;2",
    ]);
    expect(texto).not.toMatch(/SECRET/);
  });

  test("CSV-9: junta todas as páginas, na ordem, sem repetir id, e para quando a página vem vazia", async () => {
    const { todasAsLinhas } = await csv();
    const paginas: Record<number, { id: number }[]> = { 0: [{ id: 1 }, { id: 2 }], 2: [{ id: 2 }, { id: 3 }], 4: [{ id: 4 }] };
    const pedidos: number[] = [];
    const pagina = async (offset: number) => (pedidos.push(offset), { count: 5, rows: paginas[offset] ?? [] });
    expect((await todasAsLinhas(pagina)).map((x: { id: number }) => x.id)).toEqual([1, 2, 3, 4]);
    expect(pedidos).toEqual([0, 2, 4]);
    expect(await todasAsLinhas(async () => ({ count: 9, rows: [] as { id: number }[] }))).toEqual([]);
    await expect(todasAsLinhas(async () => Promise.reject(new Error("caiu")))).rejects.toThrow("caiu");
  });
});

test("CSV-10: os três README citam o botão no idioma de cada um", () => {
  for (const [arquivo, rotulo] of [["README.md", "Download CSV"], ["README.pt-BR.md", "Baixar CSV"], ["README.es.md", "Descargar CSV"]] as const)
    expect(readFileSync(join(RAIZ, arquivo), "utf8"), arquivo).toContain(rotulo);
});
