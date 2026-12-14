import { describe, expect, test } from "vitest";
import { lanesOf } from "../../src/lib/timeline";

// nó mínimo no formato de runTree (só os campos que a linha do tempo lê)
const node = (id: number, over: Record<string, any> = {}, own: Record<string, any> = {}) => ({
  id,
  externalId: `n${id}`,
  name: `agente ${id}`,
  role: "worker",
  status: "done",
  statusInferred: false,
  judgment: null,
  own: { startedAt: "2026-12-14T10:00:00.000Z", endedAt: "2026-12-14T10:10:00.000Z", ...own },
  ...over,
}) as any;

const at = (hhmm: string) => `2026-12-14T${hhmm}:00.000Z`;

describe("linha do tempo: lanesOf", () => {
  test("U1 sem fim e parado não tem barra; rodando vai até agora; sem início vai até o fim", () => {
    const ok = node(1, {}, { startedAt: at("10:00"), endedAt: at("10:10") });
    const semFim = node(2, {}, { startedAt: at("10:15"), endedAt: null });
    const rodando = node(3, { status: "running" }, { startedAt: at("09:00"), endedAt: at("11:00") });
    const semInicio = node(4, {}, { startedAt: null, endedAt: at("12:00") });
    const { lanes, fromMs, toMs } = lanesOf([ok, semFim, rodando, semInicio], Date.parse(at("12:00")));
    expect(lanes.map((l) => l.id)).toEqual([3, 1, 2, 4]);
    expect(lanes.filter((l) => l.bar).map((l) => l.id)).toEqual([3, 1, 4]);
    expect([fromMs, toMs]).toEqual([Date.parse(at("09:00")), Date.parse(at("12:00"))]);
    for (const l of lanes.filter((l) => !l.bar)) expect([l.left, l.width]).toEqual([0, 0]);
  });

  test("U2 posição proporcional ao tempo real", () => {
    const a = node(1, {}, { startedAt: at("10:00"), endedAt: at("10:40") });
    const b = node(2, {}, { startedAt: at("10:30"), endedAt: at("10:40") });
    expect(lanesOf([b, a], 0).lanes[1]).toMatchObject({ id: 2, left: 75, width: 25 });
  });

  test("U3 quarenta agentes viram quarenta faixas; nomes iguais não se juntam", () => {
    const { lanes } = lanesOf(Array.from({ length: 40 }, (_, i) => node(100 + i, { name: "mesmo" })), 0);
    expect(new Set(lanes.map((l) => l.id)).size).toBe(40);
  });

  test("U4 juiz é faixa própria com o tipo; sem prova, tipo null", () => {
    const judge = node(3, { role: "judge", judgment: { verdict: "APPROVED", passes: 1, judgeType: "Databricks", judgeTemperature: null } });
    const blind = node(4, { role: "judge", judgment: null });
    const { lanes } = lanesOf([judge, blind], 0);
    expect(lanes.find((l) => l.id === 3)).toMatchObject({ judge: true, tipo: "Databricks" });
    expect(lanes.find((l) => l.id === 4)).toMatchObject({ judge: true, tipo: null });
  });

  test("U6 fim antes do início ou data ilegível: sem barra e fora do eixo", () => {
    const ok = node(1, {}, { startedAt: at("10:00"), endedAt: at("10:10") });
    const invertido = node(2, {}, { startedAt: at("10:20"), endedAt: at("10:05") });
    const ilegivel = node(3, {}, { startedAt: "ontem", endedAt: at("11:00") });
    const { lanes, fromMs, toMs } = lanesOf([ok, invertido, ilegivel], 0);
    expect([fromMs, toMs]).toEqual([Date.parse(at("10:00")), Date.parse(at("11:00"))]);
    expect(lanes.find((l) => l.id === 2)).toMatchObject({ bar: false, reversed: true, left: 0, width: 0 });
    expect(lanes.find((l) => l.id === 3)).toMatchObject({ bar: true, noStart: true, startMs: null });
  });

  test("U7 tipo de juiz vazio ou só espaços é tipo não registrado", () => {
    for (const judgeType of ["", "  "]) {
      const n = node(1, { role: "judge", judgment: { verdict: "APPROVED", passes: 1, judgeType, judgeTemperature: null } });
      expect(lanesOf([n], 0).lanes[0]!.tipo).toBeNull();
    }
  });

  test("U5 vazio e janela sem nenhuma barra: eixo sem dado, nunca zero", () => {
    expect(lanesOf([], 0)).toEqual({ lanes: [], fromMs: null, toMs: null });
    const { fromMs, toMs } = lanesOf([node(1, {}, { startedAt: null, endedAt: null })], 0);
    expect([fromMs, toMs]).toEqual([null, null]);
  });
});
