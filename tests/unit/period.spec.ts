import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { bucketKey, formatDateTime, formatDuration, periodRange } from "../../src/lib/period";
import { asstRow, config, expected, expectMetric, fixtures, ingest, nodeOf, tmp, writeLines } from "./helpers";

const NOW = new Date(expected.periods.now);
const originalTz = process.env.TZ;
afterAll(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

function checkRange(key: any) {
  const want = expected.periods.ranges[key];
  const got = periodRange(key, NOW, want.custom);
  expect(got.from.toISOString(), `${key}.from`).toBe(want.from);
  expect(got.to.toISOString(), `${key}.to`).toBe(want.to);
  expect(got.bucket, `${key}.bucket`).toBe(want.bucket);
  expect(got.label).toBeTruthy();
}

for (const tz of ["UTC", "Asia/Tokyo"]) {
  describe(`tempo com TZ=${tz}`, () => {
    beforeAll(() => {
      process.env.TZ = tz;
    });

    test("E-TIME baldes, formatos, início, fim e duração iguais ao gabarito", async () => {
      const at = (s: string) => new Date(s);
      expect(bucketKey(at("2026-12-12T01:30:00Z"), "hour")).toBe("2026-12-11T22");
      expect(bucketKey(at("2026-12-12T03:00:00Z"), "hour")).toBe("2026-12-12T00");
      expect(bucketKey(at("2026-12-12T02:59:00Z"), "day")).toBe("2026-12-11");
      expect(bucketKey(at("2026-12-07T02:59:00Z"), "week")).toBe("2026-11-30");
      expect(bucketKey(at("2026-12-07T03:00:00Z"), "week")).toBe("2026-12-07");
      expect(bucketKey(at("2026-01-01T01:30:00Z"), "day")).toBe("2025-12-31");
      expect(formatDateTime(at("2026-12-12T15:05:22Z"))).toBe("12/12/2026 12:05:22");
      expect(formatDateTime(at("2026-01-01T01:30:00Z"))).toBe("31/12/2025 22:30:00");
      expect(formatDuration(115_000)).toBe("1 min 55 s");
      expect(formatDuration(7_380_000)).toBe("2 h 03 min");
      expect(formatDuration(11_824_260_000)).toBe("3.284 h 31 min");
      expect(formatDuration(9_000)).toBe("9 s");

      const { db } = await ingest(fixtures().configPath);
      for (const [id, want] of Object.entries<any>(expected.sessions).filter(([, s]) => ["f-time", "f-codex"].includes(s.project))) {
        const own = nodeOf(db, id).own;
        expectMetric(own, want, id);
        expect(own.durationMs, `${id}.durationMs`).toBe(Date.parse(want.endedAt) - Date.parse(want.startedAt));
      }
      // filho termina depois do pai: a árvore vai do menor início ao maior fim
      const parent = nodeOf(db, "time-parent");
      expect(parent.subtree.durationMs).toBe(Date.parse(expected.sessions["agent-time-child"].endedAt) - Date.parse(expected.sessions["time-parent"].startedAt));
      db.close();

      const dir = tmp();
      const cfgPath = config(dir);
      writeLines(join(dir, "claude", "p", "nots.jsonl"), [asstRow("nots", null, "m1", "claude-sonnet-5-5", 1, 1)]);
      const other = await ingest(cfgPath);
      const own = nodeOf(other.db, "nots").own;
      expect([own.startedAt, own.endedAt, own.durationMs]).toEqual([null, null, null]);
      other.db.close();
    });

    test("E-FIN-PER Dia, Semana, Mês, 6 meses e De/Até em calendário de São Paulo", () => {
      for (const key of ["dia", "semana", "mes", "6meses", "intervalo"]) checkRange(key);
      const { custom, from, to } = expected.periods.ranges.intervalo;
      const inverted = periodRange("intervalo", NOW, { from: custom.to, to: custom.from });
      expect([inverted.from.toISOString(), inverted.to.toISOString()]).toEqual([from, to]);
      // domingo ainda pertence à semana que começou na segunda anterior
      expect(periodRange("semana", new Date("2026-12-13T12:00:00Z")).from.toISOString()).toBe(expected.periods.ranges.semana.from);
      expect(periodRange("dia", new Date("2026-12-12T02:00:00Z")).from.toISOString()).toBe("2026-12-11T03:00:00.000Z");
    });
  });
}
