import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { ingestAll } from "../../src/server/ingest";
import { count, expected, expectMetric, fixtures, ingest, nodeOf, tableCounts } from "./helpers";

let db: any;
let cfg: any;
beforeAll(async () => {
  ({ db, cfg } = await ingest(fixtures().configPath));
}, 60_000);
afterAll(() => db?.close());

const rows = (id: string) => db.raw.prepare("SELECT input, output, cache_write_short, cache_write_long, cache_read FROM usage WHERE message_id = ?").all(id) as any[];
const num = (v: unknown) => (v === null ? null : Number(v));
const byResponse = Object.entries<any>(expected.codexCalls).filter(([id]) => !id.includes("#"));

describe("Codex", () => {
  test("E-CX-TOK quatro categorias disjuntas por chamada; soma igual ao total e reasoning não somado", () => {
    for (const [id, want] of byResponse) {
      const [r] = rows(id);
      expect(r, id).toBeTruthy();
      const got = [num(r.input), num(r.output), num(r.cache_write_short), num(r.cache_read)];
      expect(got, id).toEqual([want.input, want.output, want.cacheWriteShort, want.cacheRead]);
      if (want.total !== null) {
        expect(num(r.cache_write_long) ?? 0, id).toBe(0);
        expect(got.reduce((a: number, x) => a + (x ?? 0), 0), id).toBe(want.total);
      }
    }
    // fallback (token_count, sem response_id): as linhas gpt que sobram, em ordem de instante
    const ids = byResponse.map(([id]) => id);
    const legacy = db.raw.prepare(`SELECT input, output, cache_write_short, cache_write_long, cache_read FROM usage
      WHERE model LIKE 'gpt%' AND message_id NOT IN (${ids.map(() => "?").join(",")}) ORDER BY ts`).all(...ids) as any[];
    expect(legacy.map((r) => [num(r.input), num(r.output), num(r.cache_write_short), num(r.cache_write_long) ?? 0, num(r.cache_read)])).toEqual(
      [1, 2].map((n) => {
        const w = expected.codexCalls[`codex-legacy#${n}`];
        return [w.input, w.output, w.cacheWriteShort, 0, w.cacheRead];
      }));
  });

  test("E-CX-CUM cada response_id uma vez, total igual ao último acumulado e fallback sem duplicar", async () => {
    for (const [id] of byResponse) expect(rows(id), id).toHaveLength(1);
    const ids = ["codex-main", "codex-dup", "codex-edge", "codex-legacy"];
    for (const id of ids) expectMetric(nodeOf(db, id).own, expected.sessions[id], id);
    const before = tableCounts(db);
    db.raw.exec("DELETE FROM cursor");
    await ingestAll(db, cfg);
    expect(tableCounts(db)).toEqual(before);
    for (const id of ids) expectMetric(nodeOf(db, id).own, expected.sessions[id], `${id} reingerido`);
    expect(count(db, "usage")).toBe(expected.totals.calls);
  }, 60_000);

  test("E-CX-BAD total incoerente e campo ausente viram sem dado e são registrados", () => {
    expectMetric(nodeOf(db, "codex-bad").own, expected.sessions["codex-bad"], "codex-bad");
    for (const id of ["resp_total", "resp_absent", "resp_negative"]) {
      const [r] = rows(id);
      expect([r.input, r.output, r.cache_write_short, r.cache_read], id).toEqual([null, null, null, null]);
    }
    const issues = (db.raw.prepare("SELECT path, line, reason FROM ingest_issue").all() as any[]).filter((i) => String(i.path).includes("codex-bad"));
    const lines = readFileSync(String(issues[0]?.path), "utf8").split("\n");
    const issuesOf = (id: string) => issues.filter((i) => Number(i.line) === lines.findIndex((l) => l.includes(`"${id}"`)) + 1);
    for (const id of ["resp_total", "resp_absent", "resp_negative"]) {
      expect(issuesOf(id), `issue de ${id}`).toHaveLength(1);
      expect(issuesOf(id)[0].reason, id).toBeTruthy();
    }
    expect(issuesOf("resp_ok")).toHaveLength(0);
  });
});
