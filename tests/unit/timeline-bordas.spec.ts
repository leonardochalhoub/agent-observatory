import { describe, expect, test } from "vitest";
import { lanesOf } from "../../src/lib/timeline";
import { CASES, NOW } from "../fixtures/linha-cases";

describe("linha do tempo: tabela fechada de bordas", () => {
  test.each(CASES)("$id $name", ({ agents, lanes, from, to }) => {
    const nodes = agents.map((a, i) => ({
      id: i + 1,
      externalId: `s${i}`,
      name: `agente ${i}`,
      role: "worker",
      status: a.status ?? "done",
      statusInferred: a.inferred ?? false,
      judgment: null,
      own: { startedAt: a.start, endedAt: a.end },
    })) as any[];
    const line = lanesOf(nodes, Date.parse(NOW));
    expect(line.fromMs).toBe(from ? Date.parse(from.iso) : null);
    expect(line.toMs).toBe(to ? Date.parse(to.iso) : null);
    lanes.forEach((want, i) => {
      const got = line.lanes.find((l) => l.id === i + 1)!;
      expect(got.bar).toBe(want.bar !== null);
      if (want.bar) {
        expect(got.left).toBeCloseTo(want.bar[0], 6);
        expect(got.width).toBeCloseTo(want.bar[1], 6);
        expect(got.noStart).toBe(want.noStart ?? false);
      }
    });
  });
});
