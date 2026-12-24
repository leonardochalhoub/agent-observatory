// F65 trace-acabamento: a duração de um passo (anexo I). Função pura.
import { describe, expect, test } from "vitest";
import { duracaoDoPasso } from "../../src/lib/duracao-do-passo";

describe("duracaoDoPasso", () => {
  test("DP-1: abaixo de 10 s, uma casa, com 0,1 s no mínimo", () => {
    expect([0, 34, 80, 1_300, 7_000, 9_900].map((ms) => duracaoDoPasso(ms))).toEqual(["0,1 s", "0,1 s", "0,1 s", "1,3 s", "7,0 s", "9,9 s"]);
  });
  test("DP-2: de 10 s em diante, como hoje", () => {
    expect([10_000, 12_400, 107_000, 3_660_000].map((ms) => duracaoDoPasso(ms))).toEqual(["10 s", "12 s", "1 min 47 s", "1 h 01 min"]);
  });
  test("DP-3: a casa decimal segue o idioma", () => {
    expect(duracaoDoPasso(1_300, "es-ES")).toBe("1,3 s");
    expect(duracaoDoPasso(1_300, "en-US")).toBe("1.3 s");
  });
});
