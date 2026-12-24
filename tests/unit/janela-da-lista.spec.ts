// F65 trace-casos-raros: que trecho da lista de passos é desenhado num trace muito grande.
// `janelaDaLista` devolve o índice da primeira linha desenhada; as `tamanho` linhas seguintes vêm com ela.
import { describe, expect, test } from "vitest";
import { janelaDaLista } from "../../src/lib/janela-da-lista";

const base = { total: 5_310, tamanho: 300, inicio: 0, alvo: null as number | null };

describe("janelaDaLista", () => {
  test("JL-1: lista que cabe começa sempre do primeiro", () => {
    expect(janelaDaLista({ ...base, total: 58, inicio: 40, alvo: 57 })).toBe(0);
    expect(janelaDaLista({ ...base, total: 0 })).toBe(0);
  });
  test("JL-2: sem alvo, ou com o alvo já desenhado, a janela fica onde está", () => {
    expect(janelaDaLista(base)).toBe(0);
    expect(janelaDaLista({ ...base, inicio: 600 })).toBe(600);
    expect(janelaDaLista({ ...base, inicio: 600, alvo: 600 })).toBe(600);
    expect(janelaDaLista({ ...base, inicio: 600, alvo: 899 })).toBe(600);
  });
  test("JL-3: alvo fora da janela, antes ou depois, fica no meio dela", () => {
    expect(janelaDaLista({ ...base, alvo: 4_999 })).toBe(4_849);
    expect(janelaDaLista({ ...base, alvo: 300 })).toBe(150);
    expect(janelaDaLista({ ...base, inicio: 4_849, alvo: 1_000 })).toBe(850);
  });
  test("JL-4: a janela nunca sai da lista", () => {
    expect(janelaDaLista({ ...base, inicio: 9_000 })).toBe(5_010);
    expect(janelaDaLista({ ...base, inicio: -300 })).toBe(0);
    expect(janelaDaLista({ ...base, alvo: 5_309 })).toBe(5_010);
    expect(janelaDaLista({ ...base, inicio: 5_010, alvo: 0 })).toBe(0);
  });
});
