import { describe, expect, test } from "vitest";
import { atinge, esperaDe, rotuloAoVivo } from "../../src/components/data";
import { lanesOf } from "../../src/lib/timeline";

// 18:05:09 UTC é 15:05:09 em São Paulo (UTC-3, sem horário de verão)
const T = Date.parse("2026-12-14T18:05:09.000Z");

// nó mínimo no formato de runTree (só os campos que a linha do tempo lê)
const node = (id: number, status: string, startedAt: string | null, endedAt: string | null) =>
  ({ id, externalId: `n${id}`, name: `agente ${id}`, role: "worker", status, statusInferred: false, judgment: null, own: { startedAt, endedAt } }) as any;

describe("ao vivo: casos da tabela", () => {
  test("caso 8: agente em andamento cresce até o now", () => {
    const nodes = [node(1, "done", "2026-12-14T10:00:00.000Z", "2026-12-14T10:10:00.000Z"), node(2, "running", "2026-12-14T10:05:00.000Z", null)];
    const t1 = Date.parse("2026-12-14T10:20:00.000Z");
    const t2 = Date.parse("2026-12-14T10:30:00.000Z");
    const antes = lanesOf(nodes, t1).lanes.find((l) => l.id === 2)!;
    const depois = lanesOf(nodes, t2).lanes.find((l) => l.id === 2)!;
    expect(antes.running).toBe(true);
    expect(depois.running).toBe(true);
    expect(depois.width).toBeGreaterThan(antes.width);
  });

  test("caso 9: espera crescente com teto de 30 s", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((n) => esperaDe(n))).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000]);
  });

  test("entrada de atinge: vazio, não-array, item não numérico ou id ausente não dispara", () => {
    expect([[], "2", ["x"], [1]].map((runIds) => atinge(runIds, 2))).toEqual([false, false, false, false]);
  });

  test("filtro de atinge: a lista vê qualquer aviso; a execução vê só o seu id", () => {
    expect([atinge([1, 2], null), atinge([1, 2], 2), atinge([1, 2], 3)]).toEqual([true, true, false]);
  });

  test("rótulo conectado com hora: ao vivo · dados de HH:MM:SS de São Paulo", () => {
    expect(rotuloAoVivo(true, T)).toBe("ao vivo · dados de 15:05:09");
  });

  test("rótulo conectado sem hora: ao vivo", () => {
    expect(rotuloAoVivo(true, null)).toBe("ao vivo");
  });

  test("rótulo caído: reconectando…", () => {
    expect(rotuloAoVivo(false, T)).toBe("reconectando…");
  });
});
