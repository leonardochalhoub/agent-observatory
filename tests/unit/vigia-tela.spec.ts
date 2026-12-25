// F297 vigia-olho (folha 2): as regras puras que a tela do Vigia usa (estado do olho e custo visível). Dados inventados.
// Custos inventados: 0,031 hoje e 0,047 por hora. Na tela saem como "0,03" e "0,05" (duas casas, `dolar`).
import { describe, expect, test } from "vitest";
import { custoDoVigia, estadoDoOlho } from "../../src/lib/vigia";
import type { Leitura } from "../../src/server/vigia";

const leitura = (o: Partial<Leitura>): Leitura => ({
  ligado: true,
  situacao: "olhando",
  desde: null,
  ultimaAcao: null,
  custoHoje: 0.031,
  custoHora: 0.047,
  ligando: false,
  batida: null,
  custoTotal: null,
  modelo: null,
  esforco: null,
  analisesHoje: null,
  pediramOrdem: null,
  ordensHoje: null,
  respondidas: null,
  propostas: null,
  ...o,
});

describe("VT-1 (B-1): o estado do olho vira o atributo data-estado", () => {
  test.each([
    ["olhando", "olhando"],
    ["agindo", "agindo"],
    ["desligado", "desligado"],
    ["sem sinal", "sem-sinal"],
  ] as const)("situação %s vira %s", (situacao, esperado) => {
    expect(estadoDoOlho(leitura({ situacao, ligado: situacao !== "desligado" }))).toBe(esperado);
  });
});

describe("VT-4: ligando vem do campo próprio", () => {
  test("sem sinal e ligando vira ligando; desligado nunca é ligando", () => {
    expect(estadoDoOlho(leitura({ situacao: "sem sinal", ligando: true }))).toBe("ligando");
    expect(estadoDoOlho(leitura({ situacao: "desligado", ligado: false, ligando: true }))).toBe("desligado");
  });
});

describe("VT-2 (B-7): com sinal, o custo mostra hoje e por hora", () => {
  test.each(["olhando", "agindo"] as const)("%s: hoje 0,031 e por hora 0,047", (situacao) => {
    expect(custoDoVigia(leitura({ situacao }))).toEqual({ hoje: 0.031, hora: 0.047 });
  });
});

describe("VT-3 (B-8, B-7): sem sinal e desligado não mostram o por hora; falta de dado é null, nunca zero", () => {
  test("sem sinal, com custo por hora no arquivo: a hora é null e o de hoje fica", () => {
    expect(custoDoVigia(leitura({ situacao: "sem sinal" }))).toEqual({ hoje: 0.031, hora: null });
  });
  test("desligado: só o de hoje", () => {
    expect(custoDoVigia(leitura({ ligado: false, situacao: "desligado", custoHora: null }))).toEqual({ hoje: 0.031, hora: null });
  });
  test("olhando sem custo nenhum: os dois são null, não 0", () => {
    expect(custoDoVigia(leitura({ situacao: "olhando", custoHoje: null, custoHora: null }))).toEqual({ hoje: null, hora: null });
  });
  test("valor negativo, infinito ou NaN não é custo: vira null", () => {
    expect(custoDoVigia(leitura({ custoHoje: -0.01 })).hoje).toBeNull();
    expect(custoDoVigia(leitura({ custoHoje: Infinity })).hoje).toBeNull();
    expect(custoDoVigia(leitura({ custoHora: NaN })).hora).toBeNull();
  });
});
