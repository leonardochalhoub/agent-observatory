import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { provenance, runDetail } from "../../src/server/metrics";
import { asstRow, config, expected, expectMetric, fixtures, ingest, nodeOf, runOf, tmp, userRow, writeLines } from "./helpers";

describe("uso de tokens", () => {
  test("E-TOK soma de F-SOLO igual ao gabarito; campo ausente é NULL, nunca zero", async () => {
    const { db } = await ingest(fixtures().configPath);
    expectMetric(nodeOf(db, "solo-main").own, expected.sessions["solo-main"], "solo-main");
    const d2 = db.raw.prepare("SELECT input, output, cache_read FROM usage WHERE message_id = 'msg_d2'").get() as any;
    expect(d2.input).toBeNull();
    expect(d2.cache_read).toBeNull();
    expect(Number(d2.output)).toBe(50);
    const writes = db.raw.prepare("SELECT cache_write_short AS s, cache_write_long AS l FROM usage WHERE message_id = 'msg_d2'").get() as any;
    expect([writes.s, writes.l]).toEqual([null, null]);
    const w2 = nodeOf(db, "agent-tree-w2").own;
    expectMetric(w2, expected.sessions["agent-tree-w2"], "agent-tree-w2");
    const items = provenance(db, { runId: runOf(db, "solo-main").id }) as any[];
    const lines = items.map((i) => {
      expect(i.rule).toBeTruthy();
      expect(Number.isNaN(Date.parse(i.readAt))).toBe(false);
      return readFileSync(i.sourcePath, "utf8").split("\n")[i.line - 1];
    });
    expect(lines.some((l) => l?.includes("msg_solo_4"))).toBe(true);
    const cx = provenance(db, { runId: runOf(db, "codex-main").id }) as any[];
    expect(cx.map((i) => readFileSync(i.sourcePath, "utf8").split("\n")[i.line - 1]).some((l) => l?.includes("resp_3"))).toBe(true);
    db.close();
  });

  test("E-MODEL dois modelos listados com tokens separados; sintético fora", async () => {
    const dir = tmp();
    const cfgPath = config(dir);
    writeLines(join(dir, "claude", "p", "two.jsonl"), [
      userRow("two", "2026-12-12T12:00:00.000Z", "dois modelos"),
      asstRow("two", "2026-12-12T12:00:01.000Z", "m1", "claude-sonnet-5-5", 100, 10),
      asstRow("two", "2026-12-12T12:00:02.000Z", "m2", "claude-opus-5-5", 200, 20),
      asstRow("two", "2026-12-12T12:00:03.000Z", "m3", "<synthetic>", 7, 7),
    ]);
    const { db } = await ingest(cfgPath);
    const run = runOf(db, "two");
    expect([...run.models].sort()).toEqual(["claude-opus-5-5", "claude-sonnet-5-5"]);
    const byModel = (runDetail(db, run.id) as any).byModel;
    expect(byModel.map((m: any) => m.model).sort()).toEqual(["claude-opus-5-5", "claude-sonnet-5-5"]);
    const get = (m: string) => byModel.find((x: any) => x.model === m).metric;
    expectMetric(get("claude-sonnet-5-5"), { calls: 1, tokens: { input: 100, output: 10, total: 110 }, nanoUsd: 300000 }, "sonnet");
    expectMetric(get("claude-opus-5-5"), { calls: 1, tokens: { input: 200, output: 20, total: 220 }, nanoUsd: 1200000 }, "opus");
    expectMetric(nodeOf(db, "two").own, { calls: 2, tokens: { input: 300, output: 30, total: 330 }, nanoUsd: 1500000, missing: 0 }, "two");
    db.close();
  });
});
