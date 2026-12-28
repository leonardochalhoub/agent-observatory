// F5f derive-espacado: o vigia não refaz todas as ligações (`derive`) a cada linha nova de uma sessão viva.
// Na base real, `derive` era 90% da CPU do vigia (cerca de 1,3 s por ciclo com alguma sessão escrevendo).
// Mensagem esperada na base: DE-1 "derive depois de uma linha nova dentro do intervalo: expected 2 to be 1" (a opção `deriveEvery` é ignorada).
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { loadConfig } from "../../src/server/config";
import { openDb } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import { asstRow, config, tmp, writeLines } from "./helpers";

const chamadas = vi.hoisted(() => ({ n: 0 }));
vi.mock("../../src/server/derive", async (importOriginal) => {
  const real: any = await importOriginal();
  return { ...real, derive: (...a: any[]) => (chamadas.n++, real.derive(...a)) };
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const row = (s: string, id: string, min = 0) => asstRow(s, `2026-12-10T10:${String(min).padStart(2, "0")}:00.000Z`, id, "claude-sonnet-5-5", 10, 5);
function arvore() {
  const dir = tmp();
  const cfgPath = config(dir);
  for (let i = 0; i < 5; i++) writeLines(join(dir, "claude", `p${i}`, `s${i}.jsonl`), [row(`s${i}`, `m${i}`)]);
  return { dir, cfg: loadConfig(cfgPath), db: openDb(join(dir, "obs.db")) };
}
const anexa = (dir: string, i: number, id: string, min: number) => appendFileSync(join(dir, "claude", `p${i}`, `s${i}.jsonl`), JSON.stringify(row(`s${i}`, id, min)) + "\n");
const usos = (db: any) => Number(db.raw.prepare("SELECT count(*) AS n FROM usage").get().n);

test("DE-1: linha nova numa sessão que já existia, dentro do intervalo, não refaz o derive; a linha entra mesmo assim", async () => {
  const { dir, cfg, db } = arvore();
  chamadas.n = 0;
  await ingestAll(db, cfg, undefined, { deriveEvery: 60_000 });
  expect(chamadas.n).toBe(1);
  anexa(dir, 0, "novo1", 1);
  await ingestAll(db, cfg, undefined, { deriveEvery: 60_000 });
  expect(usos(db)).toBe(6);
  expect(chamadas.n, "derive depois de uma linha nova dentro do intervalo").toBe(1);
});

test("DE-2: passado o intervalo, a mudança que ficou pendente deriva, mesmo sem linha nova", async () => {
  const { dir, cfg, db } = arvore();
  chamadas.n = 0;
  await ingestAll(db, cfg, undefined, { deriveEvery: 400 });
  anexa(dir, 1, "novo2", 1);
  await ingestAll(db, cfg, undefined, { deriveEvery: 400 });
  expect(chamadas.n).toBe(1);
  await sleep(500);
  await ingestAll(db, cfg, undefined, { deriveEvery: 400 });
  expect(chamadas.n, "derive pendente depois do intervalo").toBe(2);
});

test("DE-3: execução nova deriva já, dentro do intervalo", async () => {
  const { dir, cfg, db } = arvore();
  chamadas.n = 0;
  await ingestAll(db, cfg, undefined, { deriveEvery: 60_000 });
  writeLines(join(dir, "claude", "p9", "s9.jsonl"), [row("s9", "m9")]);
  await ingestAll(db, cfg, undefined, { deriveEvery: 60_000 });
  expect(chamadas.n, "derive com execução nova").toBe(2);
});

test("DE-4: sem a opção, todo ciclo com mudança deriva, como antes", async () => {
  const { dir, cfg, db } = arvore();
  chamadas.n = 0;
  await ingestAll(db, cfg);
  anexa(dir, 2, "novo3", 1);
  await ingestAll(db, cfg);
  expect(chamadas.n).toBe(2);
});
