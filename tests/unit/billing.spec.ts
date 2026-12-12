import { describe, expect, test } from "vitest";
import { finops } from "../../src/server/metrics";
import { expected, fixtures, ingest, runOf } from "./helpers";

describe("modo de cobrança", () => {
  test("E-BILL equivalente total é a soma dos três modos e a quebra por modo confere", async () => {
    const { db } = await ingest(fixtures().configPath);
    const want = { subscription: "bill-login", unknown: "bill-unrecorded", api: "bill-api" };
    for (const [mode, id] of Object.entries(want)) expect(runOf(db, id).billing, id).toBe(mode);
    expect(runOf(db, "codex-main").billing).toBe("subscription");
    expect(runOf(db, "codex-edge").billing).toBe("unknown");
    // 09/12 só tem F-BILL
    const r: any = finops(db, { period: "intervalo", from: "2026-12-09", to: "2026-12-09", now: new Date(expected.periods.now) });
    const rows = Object.fromEntries(r.byBilling.filter((x: any) => x.metric.calls > 0).map((x: any) => [x.key, x.metric.nanoUsd]));
    expect(rows).toEqual(Object.fromEntries(Object.entries(want).map(([mode, id]) => [mode, expected.sessions[id].nanoUsd])));
    expect(r.total.nanoUsd).toBe(Object.values(want).reduce((a, id) => a + expected.sessions[id].nanoUsd, 0));
    db.close();
  });
});
