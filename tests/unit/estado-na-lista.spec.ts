// A lista diz o mesmo estado que o detalhe (regra de src/server/estado.ts), para quem sairia "inativo" (tarefa 405).
import { utimesSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { STATUS } from "../../src/components/format";
import { listRuns, resumoDasExecucoes, runSummaries, runTree } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const AGORA = Date.parse("2026-12-12T12:00:00.000Z");
afterEach(() => vi.unstubAllEnvs());

test.each([
  [5, "andamento", "running"],
  [120, "sem-sinal", "sem-sinal"],
] as const)("calada há %i min: detalhe %s, lista %s", async (min, codigo, status) => {
  vi.stubEnv("OBS_NOW", new Date(AGORA).toISOString());
  const dir = tmp();
  const escrita = new Date(AGORA - min * 60_000);
  const arquivo = join(dir, "claude", "p", "s1.jsonl");
  writeLines(arquivo, [userRow("s1", escrita.toISOString(), "Loja Aurora"), asstRow("s1", escrita.toISOString(), "m1", "claude-sonnet-5-5", 1, 1)]);
  utimesSync(arquivo, escrita, escrita);
  const { db } = await ingest(config(dir));
  const [run] = listRuns(db);
  const id = run!.id;
  expect(runTree(db, id).nodes.find((n) => n.id === id)!.estado.codigo).toBe(codigo);
  expect(run!.status).toBe(status);
  expect(listRuns(db, { page: { limit: 10 } }).runs[0]!.status).toBe(status);
  expect(listRuns(db, { page: { limit: 10, id } }).runs[0]!.status).toBe(status);
  expect(runSummaries(db).get(id)!.status).toBe(status);
  expect(resumoDasExecucoes(db, [id]).get(id)!.status).toBe(status);
  expect(STATUS[status]).toBeTruthy();
});
