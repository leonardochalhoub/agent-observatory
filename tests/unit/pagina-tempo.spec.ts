// Tarefa 415: a apresentação da análise de esperas. Dados inventados.
import { describe, expect, test } from "vitest";
import { faixa, grupos, parte, porTamanho, sugestao } from "../../src/lib/esperas";
import { esperasDe, type EntradaDasEsperas, type Motivo } from "../../src/server/esperas";

const MIN = 60_000;
const T0 = Date.parse("2026-12-22T12:00:00Z");
const iso = (ms: number) => new Date(ms).toISOString();
const conta = (p: Partial<EntradaDasEsperas>) =>
  esperasDe({ tarefa: 7, inicio: T0, fim: T0 + 100 * MIN, aberta: false, agentes: [], conversas: [], perguntas: [], vaga: [], mudancas: [], tarefas: [7, 8], ...p });

describe("sugestão: a mesma da conta do servidor", () => {
  const pausa = { em: iso(T0), para: "waiting", nota: "Pausada por você" };
  const outra = { em: iso(T0), para: "waiting", nota: "Esperando a tarefa 8" };
  const fim = { em: iso(T0 + 30 * MIN), para: "in_progress" };
  test.each([
    ["pessoa", { perguntas: [[T0, T0 + 30 * MIN]] }],
    ["pausa", { mudancas: [pausa, fim] }],
    ["outra-tarefa", { mudancas: [outra, fim] }],
    ["vaga", { vaga: [[T0, T0 + 30 * MIN]] }],
    ["pessoa", { perguntas: [[T0, T0 + 30 * MIN]], vaga: [[T0 + 30 * MIN, T0 + 60 * MIN]] }],
  ] as [Motivo, Partial<EntradaDasEsperas>][])("%s", (motivo, entrada) => {
    const e = conta(entrada);
    expect(sugestao(e.porMotivo, e.melhoria!.ms)).toEqual({ motivo, frase: e.melhoria!.frase });
  });
  test("sem causa registrada não há sugestão", () => {
    const e = conta({ agentes: [[T0, T0 + 10 * MIN]] });
    expect(e.melhoria).toBeNull();
    expect(sugestao(e.porMotivo, null)).toBeNull();
  });
});

describe("motivos e percentual", () => {
  test("do maior para o menor, sem zeros, e a soma é o total", () => {
    const e = conta({ agentes: [[T0, T0 + 10 * MIN]], perguntas: [[T0 + 10 * MIN, T0 + 30 * MIN]] });
    const linhas = porTamanho(e.porMotivo);
    expect(linhas.map(([m]) => m)).toEqual(["sem-motivo", "pessoa", "agente"]);
    expect(linhas.reduce((soma, [, ms]) => soma + ms, 0)).toBe(e.totalMs);
  });
  test("o tempo sem motivo não é Espera nem Trabalho, e vem na posição do tamanho dele", () => {
    const nomes = (agente: number, semMotivo: number) =>
      grupos({ agente, "conversa-com-bot": 0, pessoa: 1, pausa: 0, "outra-tarefa": 0, vaga: 0, "sem-motivo": semMotivo }).map((g) => [g.grupo, g.linhas.map(([m]) => m)]);
    expect(nomes(5, 9)).toEqual([[null, ["sem-motivo"]], ["Espera", ["pessoa"]], ["Trabalho", ["agente"]]]);
    expect(nomes(9, 5)).toEqual([["Espera", ["pessoa"]], ["Trabalho", ["agente"]], [null, ["sem-motivo"]]]);
    expect(nomes(9, 0)).toEqual([["Espera", ["pessoa"]], ["Trabalho", ["agente"]]]);
  });
  test("fração pequena é <1%", () => {
    expect([parte(1, 1000), parte(250, 1000), parte(0, 1000), parte(1000, 1000)]).toEqual(["<1%", "25%", "0%", "100%"]);
  });
});

describe("faixa", () => {
  const trecho = (de: number, ate: number, motivo: Motivo) => ({ inicio: iso(T0 + de), fim: iso(T0 + ate), motivo });
  test("curtos no mesmo pixel viram um intervalo misto, sem alargar nada", () => {
    // 10 px para 100 s: cada pixel vale 10 s
    const p = faixa([trecho(0, 1_000, "agente"), trecho(1_000, 3_000, "sem-motivo"), trecho(3_000, 100_000, "pessoa")], T0, T0 + 100_000, 10);
    expect(p.map((x) => [x.motivo, x.de - T0, x.ate - T0, x.indices])).toEqual([
      ["misto", 0, 10_000, [0, 1, 2]],
      ["pessoa", 10_000, 100_000, [2]],
    ]);
  });
  test("um curto entre dois longos marca só o pixel dele", () => {
    const p = faixa([trecho(0, 44_000, "pessoa"), trecho(44_000, 45_000, "agente"), trecho(45_000, 100_000, "pessoa")], T0, T0 + 100_000, 10);
    expect(p.map((x) => [x.motivo, x.de - T0, x.ate - T0])).toEqual([["pessoa", 0, 40_000], ["misto", 40_000, 50_000], ["pessoa", 50_000, 100_000]]);
  });
  test("centenas de trechos cabem em no máximo um pedaço por pixel; ampliado, cada um aparece", () => {
    const trechos = Array.from({ length: 600 }, (_, i) => trecho(i * 1_000, (i + 1) * 1_000, i % 2 ? "agente" : "sem-motivo"));
    expect(faixa(trechos, T0, T0 + 600_000, 60)).toHaveLength(1);
    expect(faixa(trechos, T0, T0 + 10_000, 60).map((x) => x.motivo)).toEqual(trechos.slice(0, 10).map((x) => x.motivo));
  });
  test("trecho de duração zero e trecho fora do recorte ficam fora", () => {
    expect(faixa([trecho(5, 5, "agente"), trecho(20_000, 30_000, "agente")], T0, T0 + 10_000, 10)).toEqual([]);
  });
});
