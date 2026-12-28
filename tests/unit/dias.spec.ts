// F19 finops-dia-a-dia: marcas do eixo, rótulos, balde em curso e fatia. Funções puras.
import { afterEach, describe, expect, it } from "vitest";
import { eixo3, emCurso, fatia, NOME_DO_BALDE, rotuloUsd } from "../../src/lib/dias";
import { define, type Idioma } from "../../src/lib/idioma";
import { curto } from "../../src/lib/numero";
import FRASES from "../fixtures/idioma/finops.json";

const limpa = (s: string | null) => (s ?? "").replace(/\s+/g, " "); // o pt-BR compacto usa espaço rígido
afterEach(() => define("pt"));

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
  it("chamadas e tokens em forma curta (agora é curto, de numero.ts)", () => {
    // 4.000 = 4 mil; 12.500.000 = 12,5 mi; 2.000.000.000 = 2 bi
    expect([0, 7, 4000, 12_500_000, 2_000_000_000].map((v) => limpa(curto(v)))).toEqual(["0", "7", "4 mil", "12,5 mi", "2 bi"]);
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
  it("os nomes são as frases inteiras da tabela, uma por balde", () => {
    // cada valor é chave de tests/fixtures/idioma/finops.json: o texto sai traduzido por t
    expect(NOME_DO_BALDE.day).toEqual({ titulo: "Dia a dia", usd: "Equivalente em API por dia", chamadas: "Chamadas por dia", tokens: "Tokens novos por dia", curso: "Hachurado = dia em curso" });
    expect(NOME_DO_BALDE.hour).toEqual({ titulo: "Hora a hora", usd: "Equivalente em API por hora", chamadas: "Chamadas por hora", tokens: "Tokens novos por hora", curso: "Hachurado = hora em curso" });
    expect(NOME_DO_BALDE.week).toEqual({ titulo: "Semana a semana", usd: "Equivalente em API por semana", chamadas: "Chamadas por semana", tokens: "Tokens novos por semana", curso: "Hachurado = semana em curso" });
    for (const nome of Object.values(NOME_DO_BALDE)) for (const frase of Object.values(nome)) expect(Object.hasOwn(FRASES, frase), frase).toBe(true);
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

// o mesmo eixo e a mesma fatia nos três idiomas: o espaço que não quebra do Intl vira espaço comum na comparação
const nos = (i: Idioma, f: () => string) => {
  define(i);
  return limpa(f());
};
describe("DU-5 eixo e fatia no idioma da bandeira", () => {
  it("US$ com vírgula no espanhol e ponto no inglês; a metade e o topo somem as casas quando são inteiros", () => {
    // 471,19 cabe em 500: eixo [0, 250, 500]; 14 cabe em 15: eixo [0, 7,5, 15]
    expect(nos("es", () => rotuloUsd(7.5, 15)), "es").toBe("US$ 7,50");
    expect(nos("en", () => rotuloUsd(7.5, 15)), "en").toBe("US$ 7.50");
    expect(nos("es", () => rotuloUsd(15, 15)), "es").toBe("US$ 15,00");
    expect(nos("en", () => rotuloUsd(15, 15)), "en").toBe("US$ 15.00");
    expect(nos("es", () => rotuloUsd(250, 500)), "es").toBe("US$ 250");
    expect(nos("en", () => rotuloUsd(250, 500)), "en").toBe("US$ 250");
  });
  it("a partir de 1 milhão, curto no idioma: 200 mi são 200 M no espanhol e 200M no inglês", () => {
    // topo 400.000.000 (400 milhões), a metade é 200.000.000 = 200 milhões
    expect(nos("pt", () => rotuloUsd(200e6, 400e6)), "pt").toBe("US$ 200 mi");
    expect(nos("es", () => rotuloUsd(200e6, 400e6)), "es").toBe("US$ 200 M");
    expect(nos("en", () => rotuloUsd(200e6, 400e6)), "en").toBe("US$ 200M");
  });
  it("0 é 'US$ 0' nos três", () => {
    for (const i of ["pt", "es", "en"] as const) expect(nos(i, () => rotuloUsd(0, 15)), i).toBe("US$ 0");
  });
  it("fatia: porcento do idioma; 96,5% em pt, 96,5 % em es (espaço que não quebra), 96.5% em en", () => {
    // 965 / 1.000 = 96,5%
    expect(nos("pt", () => fatia(965, 1000) ?? ""), "pt").toBe("96,5%");
    expect(nos("es", () => fatia(965, 1000) ?? ""), "es").toBe("96,5 %");
    expect(nos("en", () => fatia(965, 1000) ?? ""), "en").toBe("96.5%");
  });
  it("abaixo de 1%, '<' e o 1% do idioma: <1%, <1 % e <1%", () => {
    // 3 / 1.000 = 0,3%, abaixo de 1: rótulo '<' + porcento(1)
    expect(nos("pt", () => fatia(3, 1000) ?? ""), "pt").toBe("<1%");
    expect(nos("es", () => fatia(3, 1000) ?? ""), "es").toBe("<1 %");
    expect(nos("en", () => fatia(3, 1000) ?? ""), "en").toBe("<1%");
  });
});
