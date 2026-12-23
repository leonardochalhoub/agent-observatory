// derive-leve: depois de uma volta cara, nem execução nova dispara outra volta em seguida; ela fica pendente e entra quando a espera passa.
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { loadConfig } from "../../src/server/config";
import { openDb } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import { asstRow, config, tmp, writeLines } from "./helpers";

const chamadas = vi.hoisted(() => ({ n: 0, ms: 300 }));
vi.mock("../../src/server/derive", async (importOriginal) => {
  const real: any = await importOriginal();
  return {
    ...real,
    derive: (...a: any[]) => {
      chamadas.n++;
      const fim = Date.now() + chamadas.ms;
      while (Date.now() < fim); // volta cara: ocupa a thread, como na base real
      return real.derive(...a);
    },
  };
});
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const row = (s: string, id: string) => asstRow(s, "2026-12-10T10:00:00.000Z", id, "claude-sonnet-5-5", 10, 5);

test("DL-4: execução nova logo depois de uma volta cara espera, entra no banco e deriva quando a espera passa", async () => {
  const dir = tmp();
  const cfg = loadConfig(config(dir));
  const db = openDb(join(dir, "obs.db"));
  const nova = (n: number) => writeLines(join(dir, "claude", `p${n}`, `s${n}.jsonl`), [row(`s${n}`, `m${n}`)]);
  nova(0);
  await ingestAll(db, cfg, undefined, { deriveEvery: 100 });
  expect(chamadas.n).toBe(1);
  nova(1);
  await ingestAll(db, cfg, undefined, { deriveEvery: 100 });
  expect(chamadas.n, "volta logo depois de uma volta de 300 ms").toBe(1);
  expect(Number((db.raw.prepare("SELECT count(*) AS n FROM run").get() as any).n), "a execução nova já está no banco").toBe(2);
  await sleep(1_600);
  await ingestAll(db, cfg, undefined, { deriveEvery: 100 });
  expect(chamadas.n, "a pendente deriva sem linha nova").toBe(2);
  db.close();
});
