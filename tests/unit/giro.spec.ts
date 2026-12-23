// F18a giro: quem gira entre as caixas em andamento à vista (src/lib/caixa.ts).
import { describe, expect, it } from "vitest";
import { giram, MAX_GIRO } from "../../src/lib/caixa";

const no = (id: number, startedAt: string | null) => ({ id, own: { startedAt } });
const hora = (m: number) => `2026-12-22T18:${String(m).padStart(2, "0")}:00Z`;

describe("giram", () => {
  it("GU-1: até 6, com a raiz primeiro e depois as que começaram por último", () => {
    const nos = [no(1, hora(0)), ...Array.from({ length: 9 }, (_, i) => no(10 + i, hora(i + 1)))];
    const todos = new Set(nos.map((n) => n.id));
    expect(MAX_GIRO).toBe(6);
    expect([...giram(nos, 1, todos)].sort((a, b) => a - b)).toEqual([1, 14, 15, 16, 17, 18]);
  });
  it("GU-2: só entra quem está à vista", () => {
    const nos = [no(1, hora(0)), no(2, hora(1)), no(3, hora(2))];
    expect([...giram(nos, 1, new Set([3]))]).toEqual([3]);
    expect(giram(nos, 1, new Set()).size).toBe(0);
  });
  it("GU-3: sem início vai para o fim, com desempate estável", () => {
    const nos = [...Array.from({ length: 4 }, (_, i) => no(20 + i, null)), ...Array.from({ length: 4 }, (_, i) => no(30 + i, hora(i)))];
    expect([...giram(nos, 1, new Set(nos.map((n) => n.id)))]).toEqual([33, 32, 31, 30, 23, 22]);
  });
});
