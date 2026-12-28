// A página de uma execução mostra a árvore dela: o aviso de uma execução tem de citar também quem está acima.
// Tabela de casos (um teste por linha):
//   C1 escrita só no worker      -> worker + execução que o delegou; não a sem ligação
//   C2 escrita só na raiz        -> a raiz; não os workers abaixo
//   C3 neto                      -> neto, pai e avô (repete a subida)
//   C4 ciclo de arestas          -> termina e cita as duas pontas
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { openDb } from "../../src/server/db";
import { watch } from "../../src/server/watch";
import { makeFixtures } from "../fixtures/make";
import { asstRow, runOf, tmp } from "./helpers";

/** Sobe o vigia, deixa as arestas extras assentarem, escreve numa execução e devolve os ids avisados. */
async function escrever(sessao: string, arquivo: string, extras: [string, string][] = []) {
  const { configPath, dir } = makeFixtures(join(tmp(), "fx"));
  const db = openDb(join(tmp(), "obs.db"));
  const seen: number[][] = [];
  // sem o Orca: o caso é sobre escrita em arquivo, e a 1ª volta dele avisa todas as execuções em hora incerta
  const stop = watch(db, { ...loadConfig(configPath), orca_bin: null }, (ids) => seen.push(ids), { scan: 50 });
  try {
    await expect.poll(() => seen.length, { timeout: 20_000 }).toBeGreaterThan(0);
    for (const [de, para] of extras)
      db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin, origin_removed) VALUES (?, ?, 'handoff', 'teste', 0, 'fabrica', 0)").run(runOf(db, de).id, runOf(db, para).id);
    await new Promise((r) => setTimeout(r, 500));
    const antes = seen.length;
    const row = asstRow(sessao, "2026-12-12T13:30:00.000Z", "msg-vivo", "claude-sonnet-5-5", 1, 1);
    appendFileSync(arquivo.replace("<dir>", dir), JSON.stringify({ ...row, isSidechain: sessao !== "sup-main", agentId: sessao }) + "\n");
    await expect.poll(() => seen.length, { timeout: 20_000 }).toBeGreaterThan(antes);
    return { db, ids: seen.slice(antes).flat() };
  } finally {
    stop();
  }
}
const SUB = "<dir>/claude/f-sup/sup-main/subagents/agent-sup-a.jsonl";
const RAIZ = "<dir>/claude/f-sup/sup-main.jsonl";

test("C1 escrita só no worker avisa o worker e a execução que o delegou", async () => {
  const { db, ids } = await escrever("sup-main", SUB);
  expect(ids).toContain(runOf(db, "agent-sup-a").id);
  expect(ids).toContain(runOf(db, "sup-main").id);
  expect(ids).not.toContain(runOf(db, "solo-main").id);
}, 60_000);

test("C2 escrita só na raiz não avisa os workers abaixo", async () => {
  const { db, ids } = await escrever("sup-main", RAIZ);
  expect(ids).toContain(runOf(db, "sup-main").id);
  expect(ids).not.toContain(runOf(db, "agent-sup-a").id);
  expect(ids).not.toContain(runOf(db, "agent-sup-b").id);
}, 60_000);

test("C3 escrita no neto avisa o pai e o avô", async () => {
  const { db, ids } = await escrever("sup-main", SUB, [["solo-main", "sup-main"]]);
  for (const x of ["agent-sup-a", "sup-main", "solo-main"]) expect(ids, x).toContain(runOf(db, x).id);
  expect(ids).not.toContain(runOf(db, "agent-sup-b").id);
}, 60_000);

test("C4 ciclo de arestas termina e cita as duas pontas", async () => {
  const { db, ids } = await escrever("sup-main", SUB, [["agent-sup-a", "sup-main"]]);
  expect(ids).toContain(runOf(db, "agent-sup-a").id);
  expect(ids).toContain(runOf(db, "sup-main").id);
}, 60_000);
