// T-20261222-centavo-primeiro-nivel: a conta pura do bloco "Cada centavo tem dono" (CU-1 a CU-6).
// Dados inventados ("Padaria Aurora", "Horta Vizinha"). Valores em nano-dólar (1 centavo = 10_000_000 nano).
import { describe, expect, test } from "vitest";
import { centavosDe, especialidadeDe, parteDeN, resumo, todoCentavo, type Linha } from "../../src/lib/gastos";

const DIA = "2026-12-24";
const L = (papel: Linha["papel"], nano: number, extra: Partial<Linha> = {}): Linha => ({
  dia: DIA,
  factory: "padaria",
  papel,
  quem: null,
  nano,
  chamadas: 1,
  semPreco: 0,
  ...extra,
});
const todas = { de: DIA, ate: DIA, factory: null };

describe("CU-1 (B-2): o centavo que sobra vai para a parte que mais mudou", () => {
  test("três partes de um terço de US$ 100,00 fecham em 10000 centavos", () => {
    // 33.333.333.333 nano = 3333,3333333 centavos; a terceira (…334) muda mais (−0,3333334), então leva o centavo
    // 3333 + 3333 + 3334 = 10000 = US$ 100,00
    expect(centavosDe([33_333_333_333, 33_333_333_333, 33_333_333_334], 100_000_000_000)).toEqual([3333, 3333, 3334]);
  });
});

describe("CU-2 (B-2): uma parte, zero, nove partes e meio centavo", () => {
  test("uma parte: 1.234.567.890 nano = 123,4567890 centavos, arredonda para 123", () => {
    expect(centavosDe([1_234_567_890], 1_234_567_890)).toEqual([123]);
  });
  test("zero: duas partes de zero somam zero", () => {
    expect(centavosDe([0, 0], 0)).toEqual([0, 0]);
  });
  test("nove partes de 1.111.111.111 em US$ 10,00 (1000 centavos): cada uma é 111, sobra 1, empate vai para a primeira = 112", () => {
    // 9 × 111 = 999; 1000 − 999 = 1; todas mudaram o mesmo (−0,1111111), então a primeira
    expect(centavosDe(Array(9).fill(1_111_111_111), 10_000_000_000)).toEqual([112, 111, 111, 111, 111, 111, 111, 111, 111]);
  });
  test("meio centavo: [5.000.000, 5.000.000] nano em 1 centavo; cada parte vira 1 (meio para cima), sobra −1, empate vai para a primeira", () => {
    // 1 + 1 = 2; total 1; a primeira sai: [0, 1]
    expect(centavosDe([5_000_000, 5_000_000], 10_000_000)).toEqual([0, 1]);
  });
});

describe("CU-3 (B-4): a frase de centavos (N e 'cada centavo')", () => {
  test("8 + 2 de supervisor e worker, e 0,5 + 0,5 de juiz e agente, em US$ 11,00: N = 10 ÷ 11 = 90,9, arredonda para 91", () => {
    const r = resumo({ corte: null, linhas: [L("supervisor", 8_000_000_000), L("worker", 2_000_000_000), L("juiz", 500_000_000), L("agente", 500_000_000)], chegada: null }, todas);
    expect(parteDeN(r)).toBe(91);
    expect(todoCentavo(r)).toBe(false);
  });
  test("9,97 de supervisor e 0,03 de juiz: 99,7 arredonda para 100, mas sobra centavo, então N = 99 e não é 'cada centavo'", () => {
    const r = resumo({ corte: null, linhas: [L("supervisor", 9_970_000_000), L("juiz", 30_000_000)], chegada: null }, todas);
    expect(parteDeN(r)).toBe(99);
    expect(todoCentavo(r)).toBe(false);
  });
  test("1,00 de supervisor e 1,00 de worker, nada mais dentro: N = 100 e é 'cada centavo'", () => {
    const r = resumo({ corte: null, linhas: [L("supervisor", 1_000_000_000), L("worker", 1_000_000_000)], chegada: null }, todas);
    expect(parteDeN(r)).toBe(100);
    expect(todoCentavo(r)).toBe(true);
  });
});

describe("CU-4 (B-4): especialidade declarada, sem os genéricos e sem o sem-especialidade", () => {
  test("sup 4,00 (revisao) + worker 2,00 (tela) + worker 1,00 (sem) + worker 1,00 (general-purpose): (4 + 2) ÷ 8 = 75%", () => {
    const r = resumo(
      {
        corte: null,
        linhas: [L("supervisor", 4_000_000_000, { quem: "revisao" }), L("worker", 2_000_000_000, { quem: "tela" }), L("worker", 1_000_000_000, { quem: null }), L("worker", 1_000_000_000, { quem: "general-purpose" })],
        chegada: null,
      },
      todas,
    );
    expect(especialidadeDe(r)).toBe(75);
  });
  test("sup 4,00 (revisao) + worker 1,00 (tela) + worker 2,00 (sem) + worker 1,00 (general-purpose): (4 + 1) ÷ 8 = 62,5%", () => {
    const r = resumo(
      {
        corte: null,
        linhas: [L("supervisor", 4_000_000_000, { quem: "revisao" }), L("worker", 1_000_000_000, { quem: "tela" }), L("worker", 2_000_000_000, { quem: null }), L("worker", 1_000_000_000, { quem: "general-purpose" })],
        chegada: null,
      },
      todas,
    );
    expect(especialidadeDe(r)).toBe(62.5);
  });
  test("sem supervisor nem worker: não há porcentagem (null, nunca 0%)", () => {
    const r = resumo({ corte: null, linhas: [L("juiz", 1_000_000_000, { quem: "revisor" })], chegada: null }, todas);
    expect(especialidadeDe(r)).toBeNull();
  });
});

describe("CU-5 (B-5): período e factory do recorte", () => {
  // linhas 9 e 10 do quadro de dados: no dia 24/12, uma de worker da padaria (1,00) e uma de agente fora (0,10)
  const linhas = [L("worker", 1_000_000_000, { quem: "tela" }), L("agente", 100_000_000, { factory: null, quem: "general-purpose" })];
  test("factory sem gasto no recorte: dentro = 0 (a frase de 'nenhum gasto' vem da tela)", () => {
    const r = resumo({ corte: null, linhas, chegada: null }, { de: DIA, ate: DIA, factory: "horta" });
    expect(r.dentro).toBe(0);
  });
  test("sem factory, o mesmo dia: total 1,10; dentro 1,00; chamadas 2; sem preço 0; bots 0; agentes sem factory 0,10", () => {
    const r = resumo({ corte: null, linhas, chegada: null }, todas);
    expect(r.total).toBe(1_100_000_000);
    expect(r.dentro).toBe(1_000_000_000);
    expect(r.chamadas).toBe(2);
    expect(r.semPreco).toBe(0);
    expect(r.bots).toBe(0);
    expect(r.avulsos).toBe(100_000_000);
  });
  test("dia fora do recorte não conta", () => {
    const r = resumo({ corte: null, linhas: [{ ...linhas[0]!, dia: "2026-12-23" }], chegada: null }, todas);
    expect(r.total).toBe(0);
  });
});

describe("CU-6 (B-3): colisão de nomes", () => {
  test("o mesmo 'revisao' em duas factories são duas parcelas separadas; a soma fecha: 200 + 300 = 500 centavos", () => {
    const r = resumo(
      { corte: null, linhas: [L("supervisor", 2_000_000_000, { factory: "padaria", quem: "revisao" }), L("supervisor", 3_000_000_000, { factory: "horta", quem: "revisao" })], chegada: null },
      todas,
    );
    expect(r.porPapel.supervisor).toBe(5_000_000_000);
    expect(centavosDe([2_000_000_000, 3_000_000_000], r.porPapel.supervisor)).toEqual([200, 300]);
  });
});
