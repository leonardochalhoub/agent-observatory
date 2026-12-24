// Teca, especialista-telas: eval_1 de "FinOps: o bloco Quanto leva e quanto custa" (contrato do body.md).
// Funções puras e varredura estática do componente. Dados inventados. Sem navegador.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { define, type Idioma } from "../../src/lib/idioma";
import { duracaoTarefa } from "../../src/components/format";

// o espaço que não quebra (U+00A0) do Intl e do formato vira espaço comum: o teste compara o texto, não o byte
const sp = (s: string) => s.replace(/\u00a0/g, " ");
const nos = (i: Idioma, f: () => string) => {
  define(i);
  return sp(f());
};

afterEach(() => define("pt"));

describe("TE-U1 duracaoTarefa: minutos até 60; horas a partir de 60 min; tudo no idioma da tela", () => {
  // [minutos, pt, es, en]. Conta: 38 min = 38; 59,4 arredonda a 59; 60 min = 60 / 60 = 1,0 h; 5.472 min = 5.472 / 60 = 91,2 h
  const TABELA: [number | null, string, string, string][] = [
    [38, "38 min", "38 min", "38 min"],
    [59.4, "59 min", "59 min", "59 min"],
    [60, "1,0 h", "1,0 h", "1.0 h"],
    [5472, "91,2 h", "91,2 h", "91.2 h"],
    [0.4, "menos de 1 min", "menos de 1 min", "less than 1 min"],
    [null, "sem dado", "sin datos", "no data"],
  ];
  for (const [minutos, pt, es, en] of TABELA) {
    it(`minutos ${minutos ?? "nulo"}`, () => {
      expect(nos("pt", () => duracaoTarefa(minutos))).toBe(pt);
      expect(nos("es", () => duracaoTarefa(minutos))).toBe(es);
      expect(nos("en", () => duracaoTarefa(minutos))).toBe(en);
    });
  }
});

describe("TE-U2 o componente não formata número nem cor por conta própria (B-12, B-13; regra do projeto)", () => {
  const componente = readFileSync(new URL("../../src/components/TempoECusto.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../../src/components/tempo-e-custo.css", import.meta.url), "utf8");

  it("nenhum formatador fora de format.ts", () => {
    for (const proibido of ["toLocaleString", "toFixed", "toPrecision", "Intl."]) expect(componente, proibido).not.toContain(proibido);
  });

  it("sem HTML cru, sem title (o balão nativo não entra no bloco) e sem cor fixa", () => {
    expect(componente).not.toContain("dangerouslySetInnerHTML");
    expect(componente).not.toMatch(/\btitle=/);
    expect(componente).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
  });

  it("o CSS do molde é o do bloco: a linha /*PAINEL*/ saiu e os tokens de cor são var(--...)", () => {
    expect(css).not.toContain("/*PAINEL*/");
    expect(css).toMatch(/var\(--color-/);
  });
});
