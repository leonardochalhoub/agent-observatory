import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { openDb } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import { provenance } from "../../src/server/metrics";
import { config, expectMetric, nodeOf, REPO, runOf, tmp, walk, writeLines } from "./helpers";

describe("adapters", () => {
  test("E-ADAPT adapter falso passado a ingestAll aparece nas métricas sem mudar ingest, store ou UI", async () => {
    const dir = tmp();
    const cfg = loadConfig(config(dir));
    const file = join(dir, "claude", "fake", "eventos.fake");
    mkdirSync(join(dir, "claude", "fake"), { recursive: true });
    const tokens = { input: 1000, output: 1000, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, reasoning: null };
    writeLines(file, [
      { kind: "run", externalId: "fake-run", project: "f-fake", startedAt: "2026-12-12T12:00:00.000Z" },
      { kind: "usage", runExternalId: "fake-run", callId: "fake-call-1", provider: "anthropic", model: "claude-sonnet-5-5", at: "2026-12-12T12:00:05.000Z", tokens },
    ]);
    const seen: { path: string; line: number; db: unknown }[] = [];
    const fake = {
      id: "fake",
      files: () => [file],
      parseLine(line: string, ctx: { path: string; line: number; db: unknown }) {
        seen.push({ path: ctx.path, line: ctx.line, db: ctx.db });
        return [JSON.parse(line)];
      },
    };
    const db = openDb(join(tmp(), "obs.db"));
    await ingestAll(db, cfg, [fake] as any);
    await ingestAll(db, cfg, [fake] as any);
    expect(seen.map((c) => [c.path, c.line])).toEqual([[file, 1], [file, 2]]);
    expect(seen.every((c) => c.db)).toBe(true);
    expect(runOf(db, "fake-run").project).toBe("f-fake");
    expectMetric(nodeOf(db, "fake-run").own, { calls: 1, tokens: { input: 1000, output: 1000, total: 2000 }, nanoUsd: 12_000_000, missing: 0 }, "fake-run");
    const items = provenance(db, { runId: runOf(db, "fake-run").id }) as any[];
    expect(items.map((i) => i.sourcePath)).toContain(file);
    db.close();

    const outside = [join(REPO, "src/server/db.ts"), join(REPO, "src/server/metrics.ts"), ...walk(join(REPO, "src/app")), ...walk(join(REPO, "src/components"))]
      .filter((f) => /\.tsx?$/.test(f));
    for (const f of outside) expect(readFileSync(f, "utf8"), f).not.toMatch(/from\s+["'][^"']*adapters\/(claude-code|codex|orca|fabrica)["']/);
  });
});
