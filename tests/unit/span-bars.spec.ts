import { expect, test } from "vitest";
import { timeBars } from "../../src/components/Spans";
import type { Span } from "../../src/server/spans";

const day = Date.UTC(2026, 11, 13, 23, 59, 59);
const s = (startMs: number | null, durationMs: number | null): Span => ({ id: "x", depth: 0, kind: "ferramenta", name: "x", startMs, durationMs, status: null });

test("posição e largura em % da janela de todos os passos com início e duração, cruzando o dia", () => {
  const spans = [s(day, 4000), s(day + 2000, 1000), s(day + 4000, 0)];
  expect(spans.map(timeBars(spans))).toEqual([{ left: 0, width: 100 }, { left: 50, width: 25 }, { left: 100, width: 0 }]);
});

test("sem início ou sem duração não há barra nem entra na janela", () => {
  const spans = [s(day, 1000), s(null, 5000), s(day - 9000, null)];
  expect(spans.map(timeBars(spans))).toEqual([{ left: 0, width: 100 }, null, null]);
});

test("janela de duração zero não divide por zero", () => expect(timeBars([s(day, 0)])(s(day, 0))).toEqual({ left: 0, width: 0 }));
