// F79 parte 1 (finops-idioma): um lugar só para os números, em português, espanhol e inglês. Funções puras.
import { afterEach, describe, expect, it } from "vitest";
import { define, type Idioma } from "../../src/lib/idioma";
import { curto, porcento } from "../../src/lib/numero";

// o espaço que não quebra (U+00A0) do Intl vira espaço comum: o teste compara o texto, não o byte
const sp = (s: string) => s.replace(/\u00a0/g, " ");
const nos = (i: Idioma, f: () => string) => {
  define(i);
  return sp(f());
};

afterEach(() => define("pt"));

describe("NU-1 curto: forma curta no idioma da bandeira", () => {
  // cada linha: valor, pt-BR, es-ES, en-US (anexo E, medido no Node)
  const TABELA: [number, string, string, string][] = [
    [1000, "1 mil", "1 mil", "1K"], // 1.000 / 1.000 = 1 mil; em inglês, 1K
    [1250, "1,25 mil", "1,25 mil", "1.25K"], // 1.250 / 1.000 = 1,25; 3 algarismos, sem zero à direita
    [12345, "12,3 mil", "12,3 mil", "12.3K"], // 12.345 com 3 algarismos = 12.300
    [263100, "263 mil", "263 mil", "263K"], // 263.100 com 3 algarismos = 263.000
    [13200000, "13,2 mi", "13,2 M", "13.2M"], // 13.200.000 / 1.000.000 = 13,2; o espanhol diz M, não mi
    [1580000000, "1,58 bi", "1.580 M", "1.58B"], // 1.580.000.000: o espanhol não passa a mil milhões, fica em M
    [15185055383, "15,2 bi", "15,2 mil M", "15.2B"], // 15.185.055.383 / 1.000.000.000 = 15,19; o espanhol usa mil M
  ];
  it.each(TABELA)("%s", (valor, pt, es, en) => {
    expect(nos("pt", () => curto(valor))).toBe(pt);
    expect(nos("es", () => curto(valor))).toBe(es);
    expect(nos("en", () => curto(valor))).toBe(en);
  });
  it("0 e 999 não ganham unidade nos três", () => {
    for (const i of ["pt", "es", "en"] as const) {
      expect(nos(i, () => curto(0)), i).toBe("0");
      expect(nos(i, () => curto(999)), i).toBe("999");
    }
  });
  it("999.950 sobe para 1 mi, 1 M e 1M: o arredondamento de 3 algarismos passa de mil", () => {
    // 999.950 / 1.000 = 999,95, que arredonda para 1.000 mil: a unidade sobe para milhão
    expect(nos("pt", () => curto(999950)), "pt").toBe("1 mi");
    expect(nos("es", () => curto(999950)), "es").toBe("1 M");
    expect(nos("en", () => curto(999950)), "en").toBe("1M");
  });
});

describe("NU-2 porcento: uma casa, com o sinal de porcento do idioma", () => {
  it("98,1 vira 98,1% em português, 98,1 % em espanhol e 98.1% em inglês", () => {
    expect(nos("pt", () => porcento(98.1))).toBe("98,1%"); // 98,1 / 100 = 0,981, uma casa
    expect(nos("es", () => porcento(98.1))).toBe("98,1 %"); // o espanhol põe espaço antes do %
    expect(nos("en", () => porcento(98.1))).toBe("98.1%");
  });
  it("1% sai igual para a faixa de abaixo de 1 (o rótulo é '<' + este valor)", () => {
    // 1 / 100 = 0,01: o rótulo "<1%" (pt e en) e "<1 %" (es) vêm daqui
    expect(nos("pt", () => porcento(1))).toBe("1%");
    expect(nos("es", () => porcento(1))).toBe("1 %");
    expect(nos("en", () => porcento(1))).toBe("1%");
  });
});
