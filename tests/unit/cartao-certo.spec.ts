// cartao-certo (rascunho): o cartão mostra o PR que o Orca traz no despacho, o SUPERVISOR da sessão mais recente do registro e o lugar que o PR juntado prova.
// Tudo inventado (Loja Aurora); sem banco e sem arquivo real. As horas vêm nas linhas (relógio fixo).
import { describe, expect, test } from "vitest";
import { prMaisRecente, prsDoItem } from "../../src/server/adapters/orca";
import { montaCartao, type EntradaDoCartao } from "../../src/lib/fluxo";
import { agruparPorTarefa, lugaresDasTarefas, supervisorDaTarefa, type PassagemDoRegistro, type TarefaParaLugar } from "../../src/server/registro-passagens";

const entrada: EntradaDoCartao = {
  numero: 9001, sigla: "LAU-9001", titulo: "Vitrine da Loja Aurora", lugar: "release", desde: "2026-12-29T13:00:00Z",
  supervisor: null, workers: [], nanoUsd: null, durationMs: null,
};

/** Um PR como o Orca o traz dentro de um despacho (`links[].pr`), com dados inventados. */
const prDoDespacho = (numero: number, state: string, extra: Record<string, unknown> = {}) => ({
  kind: "dispatch", ref: `ctx-aurora-${numero}`, state: "completed",
  pr: { ref: `loja-aurora#${numero}`, number: numero, title: "Vitrine", state, url: `https://exemplo.invalid/loja-aurora/pull/${numero}`, shown: true, ...extra },
});

/** Uma linha do registro de passagens, com o nome do arquivo (tarefa 9001 e sessões inventadas). */
const linha = (evento: "entrada" | "saida", etapa: PassagemDoRegistro["etapa"], hora: string, sessao: string | null = "sessao-aurora-01", passagem = "p-1"): PassagemDoRegistro =>
  ({ passagem, evento, etapa, hora, modo: "trabalho", folha: "T-20261229-vitrine", tarefa: 9001, supervisor: sessao, para: null });

/** Uma tarefa viva do Orca como a conta de lugares a recebe; o que o teste não diz fica na situação padrão. */
const viva = (extra: Partial<TarefaParaLugar> = {}): TarefaParaLugar => ({
  numero: 9001, estado: "in_progress", criadaEm: null, atualizadaEm: null, prAberto: false, prJuntado: false, passo: null, spec: null, ...extra,
});

describe("PR do despacho no Orca: o leitor lê o link do despacho (B-1)", () => {
  test("B-1 PR de despacho entra em prs com número, estado, URL e título", () => {
    expect(prsDoItem([prDoDespacho(9100, "merged")])).toEqual([
      { ref: "loja-aurora#9100", numero: 9100, titulo: "Vitrine", estado: "merged", url: "https://exemplo.invalid/loja-aurora/pull/9100" },
    ]);
  });

  test("B-1 PR com shown false ou sem número não conta; PR de link kind pr conta", () => {
    const prs = prsDoItem([
      prDoDespacho(9101, "open", { shown: false }),
      { kind: "dispatch", ref: "ctx-aurora-9102", pr: { ref: "loja-aurora#9102", state: "merged", shown: true } },
      { kind: "pr", ref: "loja-aurora#9103", pr: { ref: "loja-aurora#9103", number: 9103, state: "open" } },
    ]);
    expect(prs.map((p) => p.numero)).toEqual([9103]);
  });

  test("B-1 o mesmo PR em dois links conta uma vez, na ordem em que aparece", () => {
    const prs = prsDoItem([
      { kind: "pr", ref: "loja-aurora#9104", pr: { ref: "loja-aurora#9104", number: 9104, state: "merged" } },
      prDoDespacho(9104, "merged"),
    ]);
    expect(prs.map((p) => p.numero)).toEqual([9104]);
  });

  test("B-1 o PR mais recente é o de maior número entre os juntados ou abertos; fechado não conta", () => {
    const prs = [
      { ref: "loja-aurora#9105", numero: 9105, titulo: null, estado: "closed", url: null },
      { ref: "loja-aurora#9103", numero: 9103, titulo: null, estado: "open", url: null },
      { ref: "loja-aurora#9100", numero: 9100, titulo: null, estado: "merged", url: null },
    ];
    expect(prMaisRecente(prs)?.numero).toBe(9103);
    expect(prMaisRecente([prs[0]!])).toBeNull();
  });
});

describe("cartão: o PR aparece pelo número e pelo link (B-1)", () => {
  test("B-1 com PR, o cartão leva número e URL; sem PR, os dois são nulos", () => {
    const pr = { numero: 9103, url: "https://exemplo.invalid/loja-aurora/pull/9103" };
    expect(montaCartao({ ...entrada, pr })).toMatchObject({ pr, links: { pr: pr.url } });
    expect(montaCartao(entrada)).toMatchObject({ pr: null, links: { pr: null } });
  });

  test("B-1 PR sem URL aparece pelo número, sem link", () => {
    expect(montaCartao({ ...entrada, pr: { numero: 9103, url: null } })).toMatchObject({ pr: { numero: 9103, url: null }, links: { pr: null } });
  });
});

describe("lugar: o PR juntado prova release quando o registro não diz nada mais novo (B-3)", () => {
  test("B-3 sem passagem, PR juntado põe a tarefa em release, deduzida, desde a atualização do Orca", () => {
    const r = lugaresDasTarefas([viva({ criadaEm: "2026-12-28T10:00:00Z", atualizadaEm: "2026-12-29T13:00:00Z", prJuntado: true })], new Map());
    expect(r.vivas).toEqual([{ tarefa: 9001, lugar: { tipo: "etapa", etapa: "release" }, desde: "2026-12-29T13:00:00Z", deduzida: true, modo: null }]);
  });

  test("B-3 passagem aberta em plano, anterior à atualização, cede ao PR juntado", () => {
    const grupos = agruparPorTarefa([linha("entrada", "plano", "2026-12-29T12:43:27Z")], () => null);
    const r = lugaresDasTarefas([viva({ atualizadaEm: "2026-12-29T14:00:00Z", prJuntado: true })], grupos);
    expect(r.vivas).toEqual([{ tarefa: 9001, lugar: { tipo: "etapa", etapa: "release" }, desde: "2026-12-29T14:00:00Z", deduzida: true, modo: null }]);
  });

  test("B-3 passagem fechada numa seta antes de release também cede", () => {
    const grupos = agruparPorTarefa([linha("entrada", "plano", "2026-12-29T12:00:00Z"), linha("saida", "plano", "2026-12-29T12:30:00Z")], () => null);
    const r = lugaresDasTarefas([viva({ atualizadaEm: "2026-12-29T14:00:00Z", prJuntado: true })], grupos);
    expect(r.vivas).toEqual([{ tarefa: 9001, lugar: { tipo: "etapa", etapa: "release" }, desde: "2026-12-29T14:00:00Z", deduzida: true, modo: null }]);
  });

  test("B-3 passagem aberta em pr, anterior à atualização, cede ao PR juntado", () => {
    const grupos = agruparPorTarefa([linha("entrada", "pr", "2026-12-29T13:50:00Z")], () => null);
    const r = lugaresDasTarefas([viva({ atualizadaEm: "2026-12-29T14:00:00Z", prJuntado: true })], grupos);
    expect(r.vivas).toEqual([{ tarefa: 9001, lugar: { tipo: "etapa", etapa: "release" }, desde: "2026-12-29T14:00:00Z", deduzida: true, modo: null }]);
  });

  test("B-3 passagem mais nova que a atualização do Orca vale, mesmo com PR juntado", () => {
    const grupos = agruparPorTarefa([linha("entrada", "implementa", "2026-12-29T14:30:00Z")], () => null);
    const r = lugaresDasTarefas([viva({ atualizadaEm: "2026-12-29T14:00:00Z", prJuntado: true })], grupos);
    expect(r.vivas).toEqual([{ tarefa: 9001, lugar: { tipo: "etapa", etapa: "implementa" }, desde: "2026-12-29T14:30:00Z", deduzida: false, modo: "trabalho" }]);
  });

  test("B-3 passagem já em release vale, não deduzida", () => {
    const grupos = agruparPorTarefa([linha("entrada", "release", "2026-12-29T13:50:00Z")], () => null);
    const r = lugaresDasTarefas([viva({ atualizadaEm: "2026-12-29T14:00:00Z", prJuntado: true })], grupos);
    expect(r.vivas).toEqual([{ tarefa: 9001, lugar: { tipo: "etapa", etapa: "release" }, desde: "2026-12-29T13:50:00Z", deduzida: false, modo: "trabalho" }]);
  });

  test("B-3 PR só aberto não cede à passagem aberta (regra de hoje, guarda)", () => {
    const grupos = agruparPorTarefa([linha("entrada", "plano", "2026-12-29T12:43:27Z")], () => null);
    const r = lugaresDasTarefas([viva({ atualizadaEm: "2026-12-29T14:00:00Z", prAberto: true })], grupos);
    expect(r.vivas).toEqual([{ tarefa: 9001, lugar: { tipo: "etapa", etapa: "plano" }, desde: "2026-12-29T12:43:27Z", deduzida: false, modo: "trabalho" }]);
  });
});

describe("SUPERVISOR: a sessão mais recente do registro, nunca o bot do Orca (B-2)", () => {
  const nomes: Record<string, string> = { "sessao-aurora-01": "Ana Aurora", "sessao-aurora-02": "Beto Aurora" };
  const nomeDa = (sessao: string): string | null => nomes[sessao] ?? null;

  test("B-2 vale a linha de hora mais nova, mesmo que esteja antes no arquivo", () => {
    const linhas = [
      linha("entrada", "implementa", "2026-12-29T13:00:00Z", "sessao-aurora-02", "p-2"),
      linha("entrada", "plano", "2026-12-29T12:00:00Z", "sessao-aurora-01", "p-1"),
    ];
    expect(supervisorDaTarefa(linhas, nomeDa)).toBe("Beto Aurora");
  });

  test("B-2 linha sem sessão não conta: vale a mais recente que traz sessão", () => {
    const linhas = [
      linha("entrada", "plano", "2026-12-29T12:00:00Z", "sessao-aurora-01", "p-1"),
      linha("entrada", "release", "2026-12-29T14:00:00Z", null, "p-3"),
    ];
    expect(supervisorDaTarefa(linhas, nomeDa)).toBe("Ana Aurora");
  });

  test("B-2 a sessão mais recente sem nome dá sem dado, mesmo com sessão antiga com nome", () => {
    const linhas = [
      linha("entrada", "plano", "2026-12-29T12:00:00Z", "sessao-aurora-01", "p-1"),
      linha("entrada", "implementa", "2026-12-29T13:00:00Z", "sessao-sem-nome", "p-2"),
    ];
    expect(supervisorDaTarefa(linhas, nomeDa)).toBeNull();
  });

  test("B-2 sem linha com sessão, o SUPERVISOR é nulo", () => {
    expect(supervisorDaTarefa([], nomeDa)).toBeNull();
    expect(supervisorDaTarefa([linha("entrada", "plano", "2026-12-29T12:00:00Z", null)], nomeDa)).toBeNull();
  });
});
