// F19 finops-dia-a-dia: marcas do eixo, rótulos, balde em curso e fatia. Funções puras.
import { describe, expect, it } from "vitest";
import { eixo3, emCurso, fatia, NOME_DO_BALDE, rotuloContagem, rotuloUsd } from "../../src/lib/dias";

const limpa = (s: string | null) => (s ?? "").replace(/\s+/g, " "); // o pt-BR compacto usa espaço rígido

describe("DU-1 eixo3", () => {
  it("vai de 0 a um topo redondo, com a metade no meio", () => {
    expect(eixo3(397.31, "usd")).toEqual([0, 200, 400]);
    expect(eixo3(471.19, "usd")).toEqual([0, 250, 500]);
    expect(eixo3(1_600_000_000, "contagem")).toEqual([0, 1_000_000_000, 2_000_000_000]);
    expect(eixo3(100, "usd")).toEqual([0, 50, 100]);
  });
  it("a maior barra ocupa 70% ou mais do painel, em qualquer grandeza", () => {
    for (let e = -5; e <= 9; e++)
      for (let k = 1; k < 100; k++) {
        const max = (k / 10) * 10 ** e;
        const [zero, meio, topo] = eixo3(max, "usd");
        expect(zero).toBe(0);
        expect(topo, `cobre ${max}`).toBeGreaterThanOrEqual(max * (1 - 1e-9));
        expect(max / topo, `${max} em ${topo}`).toBeGreaterThanOrEqual(0.7);
        expect(meio * 2).toBeCloseTo(topo, 9);
      }
  });
  it("contagem nunca tem marca quebrada", () => {
    for (let n = 1; n <= 3000; n++) {
      const [, meio, topo] = eixo3(n, "contagem");
      expect(Number.isInteger(meio), `${n}: metade ${meio}`).toBe(true);
      expect(topo).toBeGreaterThanOrEqual(n);
      if (n > 1) expect(n / topo, `${n} em ${topo}`).toBeGreaterThanOrEqual(0.7);
    }
    expect(eixo3(1, "contagem")).toEqual([0, 1, 2]);
    expect(eixo3(13, "contagem")).toEqual([0, 7, 14]);
  });
  it("sem dado, o eixo continua de pé", () => {
    expect(eixo3(0, "usd")).toEqual([0, 0.5, 1]);
    expect(eixo3(0, "contagem")).toEqual([0, 1, 2]);
  });
});

describe("DU-2 rótulos do eixo", () => {
  it("US$: sem casas à toa, com todas quando é pequeno, curto a partir de 1 milhão", () => {
    const l = (max: number) => { const [a, b, c] = eixo3(max, "usd"); return [a, b, c].map((v) => limpa(rotuloUsd(v, c))); };
    expect(l(471.19)).toEqual(["US$ 0", "US$ 250", "US$ 500"]);
    expect(l(14)).toEqual(["US$ 0", "US$ 7,50", "US$ 15,00"]);
    expect(l(0.0002)).toEqual(["US$ 0", "US$ 0,0001", "US$ 0,0002"]);
    expect(l(0.15)).toEqual(["US$ 0", "US$ 0,075", "US$ 0,15"]);
    expect(l(345_678_901)).toEqual(["US$ 0", "US$ 200 mi", "US$ 400 mi"]);
  });
  it("chamadas e tokens em forma curta", () => {
    expect([0, 7, 4000, 12_500_000, 2_000_000_000].map((v) => limpa(rotuloContagem(v)))).toEqual(["0", "7", "4 mil", "12,5 mi", "2 bi"]);
  });
});

describe("DU-3 balde em curso, no fuso de São Paulo", () => {
  const agora = new Date("2026-12-23T01:30:00Z"); // 22/12, 22:30 em São Paulo
  it("dia, hora e semana", () => {
    expect(emCurso("2026-12-22", "day", agora)).toBe(true);
    expect(emCurso("2026-12-23", "day", agora)).toBe(false);
    expect(emCurso("2026-12-22T22", "hour", agora)).toBe(true);
    expect(emCurso("2026-12-22T21", "hour", agora)).toBe(false);
    expect(emCurso("2026-12-21", "week", agora)).toBe(true); // a semana começa na segunda
    expect(emCurso("2026-12-14", "week", agora)).toBe(false);
  });
  it("os nomes seguem o balde", () => {
    expect(NOME_DO_BALDE.day).toEqual({ titulo: "Dia a dia", por: "por dia", curso: "dia em curso" });
    expect(NOME_DO_BALDE.hour).toEqual({ titulo: "Hora a hora", por: "por hora", curso: "hora em curso" });
    expect(NOME_DO_BALDE.week).toEqual({ titulo: "Semana a semana", por: "por semana", curso: "semana em curso" });
  });
});

describe("DU-4 fatia", () => {
  it("uma casa, sem espaço; abaixo de 1% nunca vira zero; sem dado não inventa", () => {
    expect(fatia(965, 1000)).toBe("96,5%");
    expect(fatia(1000, 1000)).toBe("100%");
    expect(fatia(3, 1000)).toBe("<1%");
    expect(fatia(0, 1000)).toBe("0%");
    expect(fatia(null, 1000)).toBeNull();
    expect(fatia(5, null)).toBeNull();
    expect(fatia(0, 0)).toBeNull();
  });
});
