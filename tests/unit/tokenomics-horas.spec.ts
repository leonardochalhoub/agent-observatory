// Folha tokenomics-conta, B-4 a B-5: horas do dono, horas de agente, relógio e pico. Dados inventados (Loja Aurora).
// Cada número esperado tem a conta escrita acima da asserção. Regras de contas.py e horas-dono.py estão no contrato.
import { describe, expect, test } from "vitest";
import { diaBR, falaDoDono, horasDoDono, intervalosDeAgente, pico, somaMs, uniao } from "../../src/server/tokenomics";

const MIN = 60_000;
const SEG = 1_000;
// 15/12/2026 10:00 em São Paulo (UTC-3)
const B = Date.parse("2026-12-15T10:00:00-03:00");
const m = (min: number) => B + min * MIN;

describe("tokenomics-horas: horas de agente (B-5)", () => {
  test("TK-H1 intervalos com pausa de até 600 s se unem; a pausa maior abre outro", () => {
    // instantes em s: 0, 100, 700, 1400
    // 100-0 = 100 <= 600 une; 700-100 = 600 <= 600 une (limite incluído); 1400-700 = 700 > 600 abre outro.
    // intervalos: [0, 700] e [1400, 1400]; soma = 700 s = 700000 ms; pico = 1 (intervalo de tamanho zero não conta).
    const t = (s: number) => B + s * SEG;
    const l = intervalosDeAgente([t(0), t(100), t(700), t(1400)]);
    expect(l).toEqual([
      [t(0), t(700)],
      [t(1400), t(1400)],
    ]);
    expect(somaMs(l)).toBe(700_000);
    expect(pico(l)).toBe(1);
  });

  test("TK-H2 união e pico com sobreposição", () => {
    // [0,100] + [50,200] + [300,400] em s. União: [0,200] e [300,400]; soma = 200 + 100 = 300 s = 300000 ms.
    // Pico: entre 50 e 100 s há 2 em paralelo; nunca 3. Pico = 2.
    const t = (s: number) => B + s * SEG;
    const l: [number, number][] = [
      [t(0), t(100)],
      [t(50), t(200)],
      [t(300), t(400)],
    ];
    expect(uniao(l)).toEqual([
      [t(0), t(200)],
      [t(300), t(400)],
    ]);
    expect(somaMs(uniao(l))).toBe(300_000);
    expect(pico(l)).toBe(2);
  });

  test("TK-H3 lista sem instantes: sem dado, não zero", () => {
    expect(intervalosDeAgente([])).toEqual([]);
    expect(pico([])).toBe(0);
  });
});

describe("tokenomics-horas: horas do dono (B-4)", () => {
  test("TK-H8 filtro de falas: aviso entre colchetes sai, prefixo de sistema não conta", () => {
    // aviso entre colchetes no começo é retirado; sobra o texto
    expect(falaDoDono("[aviso automático] Ajusta a tela de pedidos")).toBe("Ajusta a tela de pedidos");
    // começa com prefixo de alarme da lista: não é fala do dono
    expect(falaDoDono("Alarme diário: fila da Loja Aurora")).toBeNull();
    // sem texto depois do aviso: não é fala
    expect(falaDoDono("[aviso automático]")).toBeNull();
    // fala normal passa igual
    expect(falaDoDono("Pedido da Loja Aurora")).toBe("Pedido da Loja Aurora");
  });

  test("TK-H4 bloco fecha com a pausa do cenário; cada bloco ganha 2 min antes e 3 depois", () => {
    // mensagens às 10:00, 10:05 e 10:30 (a ordem da entrada não importa: entram embaralhadas).
    // pausa 10 min: 10:05-10:00 = 5 une; 10:30-10:05 = 25 > 10 abre. Bloco 1: 5 + 2 + 3 = 10 min. Bloco 2: 0 + 2 + 3 = 5 min. Total 15 min = 0,25 h.
    const entrada = [m(30), m(0), m(5)];
    expect(horasDoDono(entrada, 10).horas).toBeCloseTo(15 / 60, 6);
    // pausa 20 min: a mesma quebra (25 > 20). Total 0,25 h.
    expect(horasDoDono(entrada, 20).horas).toBeCloseTo(15 / 60, 6);
    // pausa 30 min: 30-5 = 25 <= 30 une tudo. Bloco: 30 + 2 + 3 = 35 min = 0,58333 h.
    expect(horasDoDono(entrada, 30).horas).toBeCloseTo(35 / 60, 6);
  });

  test("TK-H5 o bloco que cruza a meia-noite conta no dia em que começou", () => {
    // 15/12 23:58 e 16/12 00:03: diferença 5 min, une com pausa de 10 min.
    // Bloco: 5 + 2 + 3 = 10 min = 0,16667 h, tudo em 2026-12-15.
    const r = horasDoDono([m(13 * 60 + 58), m(14 * 60 + 3)], 10);
    expect(r.porDia).toEqual({ "2026-12-15": 10 / 60 });
    expect(r.horas).toBeCloseTo(10 / 60, 6);
  });

  test("TK-H6 sem mensagem o total é null, nunca zero", () => {
    expect(horasDoDono([], 10)).toEqual({ horas: null, porDia: {} });
  });

  test("TK-H7 dia do fuso de São Paulo", () => {
    // 24/12 02:30 UTC é 23/12 23:30 em São Paulo.
    expect(diaBR(Date.parse("2026-12-24T02:30:00Z"))).toBe("2026-12-23");
    expect(diaBR(Date.parse("2026-12-24T03:30:00Z"))).toBe("2026-12-24");
  });
});
