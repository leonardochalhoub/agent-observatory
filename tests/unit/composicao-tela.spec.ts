// Tarefa 413: o quadro da composição. Dados inventados.
import { afterEach, describe, expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QuadroDaComposicao } from "../../src/components/Composicao";
import { define } from "../../src/lib/idioma";
import type { Composicao, Parte } from "../../src/server/composicao";

const MIN = 60_000;
const parte = (p: Partial<Parte> = {}): Parte => ({ ms: null, noRelogioMs: null, somaMs: null, sessoes: 0, turnos: null, nanoUsd: null, chamadas: 0, semPreco: 0, motivo: "sem-conversa", ...p });
const DADOS: Composicao = {
  tarefa: 77,
  relogio: { inicio: "2026-12-22T12:00:00Z", fim: "2026-12-22T14:00:00Z", aberta: false, totalMs: 120 * MIN, motivo: null },
  agentes: parte({ ms: 40 * MIN, noRelogioMs: 40 * MIN, somaMs: 50 * MIN, sessoes: 2, nanoUsd: 2_500_000_000, chamadas: 9, semPreco: 2, motivo: null }),
  comBots: parte({ ms: 5 * MIN, noRelogioMs: 5 * MIN, chamadas: 3, motivo: null }),
  entreBots: parte(),
  avisos: parte(),
  ambiguos: parte({ ms: 7 * MIN, noRelogioMs: 0, turnos: 2, nanoUsd: 400_000_000, chamadas: 2, motivo: null }),
  parado: { ms: 75 * MIN, esperandoVoceMs: null, esperandoOutroMs: null, semRegistroMs: null, motivo: null, motivoEspera: "sem-historico" },
  sobreposicoes: [{ partes: ["agentes", "comBots"], ms: 3 * MIN }],
  turnosAmbiguos: 0,
  depoisDoFimMs: 0,
};
const desenha = (dados: Composicao) => renderToStaticMarkup(createElement(QuadroDaComposicao, { dados })).replaceAll("\u00a0", " ");
const linha = (html: string, parte: string) => new RegExp(`<tr data-parte="${parte}">.*?</tr>`).exec(html)![0].replace(/<[^>]+>/g, "|");

afterEach(() => define("pt"));

describe("quadro da composição", () => {
  test("B-1: a tarefa inteira, o relógio, as partes, o parado sem custo e o total", () => {
    const html = desenha(DADOS);
    expect(html).toContain("A tarefa inteira, com todos os grupos.");
    expect(linha(html, "agentes")).toContain("40 min");
    expect(linha(html, "parado")).toContain("sem custo");
    expect(linha(html, "total")).toContain("2 h");
  });
  test("B-2: sem prova é \"não registrado\", nunca 0; custo parcial e não calculado", () => {
    const html = desenha(DADOS);
    expect(linha(html, "entreBots")).toContain("não registrado");
    expect(linha(html, "entreBots")).not.toMatch(/\|0|US\$/);
    expect(linha(html, "agentes")).toContain("parcial (2 sem dado)");
    expect(linha(html, "comBots")).toContain("custo não calculado");
    expect(html).toContain("sem o histórico da tarefa para dividir");
  });
  test("conversas que citam várias tarefas têm linha própria; o que passa do fim é dito", () => {
    expect(linha(desenha(DADOS), "ambiguos")).toContain("7 min");
    expect(linha(desenha({ ...DADOS, ambiguos: parte() }), "ambiguos")).toContain("não registrado");
    expect(desenha(DADOS)).not.toContain("depois da conclusão");
    expect(desenha({ ...DADOS, depoisDoFimMs: 9 * MIN })).toContain("fora do relógio: 9 min");
  });
  test("B-3: sobreposição diz quais partes e quanto", () => {
    expect(desenha(DADOS).replace(/<!-- -->/g, "")).toContain("Agentes especialistas + Conversas com bots: 3 min");
  });
  test("B-1: tarefa aberta diz que o relógio vai até agora, em inglês também", () => {
    define("en");
    expect(desenha({ ...DADOS, relogio: { ...DADOS.relogio, aberta: true } })).toContain("now (task still open)");
  });
});
