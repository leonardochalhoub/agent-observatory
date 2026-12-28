// Propriedades T1 e T2 do servidor: o vigia avisa mudança só do Orca e não espera a CLI dele.
import { appendFileSync, chmodSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { openDb } from "../../src/server/db";
import { watch } from "../../src/server/watch";
import { asstRow, config, runOf, tmp, userRow, writeLines } from "./helpers";

const day = (time: string) => `2026-12-12T${time}Z`;

function session(dir: string, id: string, start: string, end: string) {
  writeLines(join(dir, "claude", id, `${id}.jsonl`), [
    { ...userRow(id, day(start), "pedido"), cwd: `/home/fake/${id}` },
    { ...asstRow(id, day(end), `msg-${id}`, "claude-sonnet-5-5", 1, 1), cwd: `/home/fake/${id}` },
  ]);
}

function orca(path: string, body: string) {
  writeFileSync(path, `#!/usr/bin/env node\n${body}\n`);
  chmodSync(path, 0o755);
}
const reply = (worktrees: unknown[]) =>
  `const sub = process.argv[2] + " " + process.argv[3];
console.log(JSON.stringify({ result: sub === "bot list" ? { bots: [] } : { worktrees: ${JSON.stringify(worktrees)} } }));`;

/** O processo da CLI ainda está vivo agora? */
const alive = (pidFile: string) => {
  try {
    return process.kill(Number(readFileSync(pidFile, "utf8")), 0);
  } catch {
    return false;
  }
};

async function until(done: () => boolean, ms: number) {
  const end = Date.now() + ms;
  while (!done() && Date.now() < end) await new Promise((r) => setTimeout(r, 50));
  return done();
}

/** Sem `every`, os intervalos são os de produção. `at`: quando cada aviso saiu. */
function start(dir: string, bin: string, every?: { scan: number; orca: number }, probe = () => true) {
  const db = openDb(join(dir, "obs.db"));
  const seen: number[][] = [];
  // o que o banco já tinha no instante de cada aviso: é o que o cliente leria ao buscar de novo
  const at: { time: number; probe: boolean; edges: string[]; calls: string[] }[] = [];
  const stop = watch(db, loadConfig(config(dir, { orca_bin: bin })), (ids) => {
    seen.push(ids);
    at.push({
      time: Date.now(),
      probe: probe(),
      edges: (db.raw.prepare("SELECT a.external_id || '>' || b.external_id AS e FROM edge JOIN run a ON a.id = from_id JOIN run b ON b.id = to_id").all() as any[]).map((r) => r.e),
      calls: (db.raw.prepare("SELECT message_id AS m FROM usage").all() as any[]).map((r) => r.m),
    });
  }, every);
  return { db, seen, at, stop };
}

test("T1 aresta criada só por mudança no Orca avisa as duas pontas", async () => {
  const dir = tmp();
  session(dir, "pai", "10:00:00", "11:00:00");
  session(dir, "filho", "10:30:00", "10:40:00");
  session(dir, "solto", "10:00:00", "11:00:00");
  const bin = join(dir, "orca");
  const parent = { worktreeId: "p", workspaceKind: "git", path: "/home/fake/pai", parentWorktreeId: null };
  const child = { worktreeId: "f", workspaceKind: "git", path: "/home/fake/filho", parentWorktreeId: null as string | null };
  orca(bin, reply([parent, child]));
  const w = start(dir, bin, { scan: 100, orca: 300 });
  expect(await until(() => w.seen.length > 0, 5_000)).toBe(true);
  await new Promise((r) => setTimeout(r, 1_000));
  const settled = w.seen.length;
  await new Promise((r) => setTimeout(r, 1_000));
  expect(w.seen.length, "sem mudança, sem aviso").toBe(settled);

  orca(bin, reply([parent, { ...child, parentWorktreeId: "p" }]));
  const ids = () => w.seen.slice(settled).flat();
  expect(await until(() => ids().length > 0, 5_000)).toBe(true);
  await new Promise((r) => setTimeout(r, 1_500)); // vários ciclos depois do primeiro aviso: nenhum outro indevido
  expect(runOf(w.db, "solto").id).toBeGreaterThan(0); // a execução de controle existe
  expect(w.at.slice(0, settled).flatMap((a) => a.edges)).toEqual([]);
  expect(w.at[settled]!.edges).toEqual(["pai>filho"]);
  // só as duas pontas: a execução sem relação fica fora
  expect([...new Set(ids())].sort()).toEqual([runOf(w.db, "pai").id, runOf(w.db, "filho").id].sort());
  w.stop();
}, 30_000);

test("T2 CLI do Orca travada não atrasa a linha nova: aviso em até 3 s", async () => {
  const dir = tmp();
  session(dir, "s", "10:00:00", "11:00:00");
  const bin = join(dir, "orca");
  const running = join(dir, "orca.pid");
  orca(bin, `require("node:fs").writeFileSync(${JSON.stringify(running)}, String(process.pid)); setTimeout(() => {}, 8000);`);
  const w = start(dir, bin, undefined, () => alive(running));
  expect(await until(() => w.seen.length > 0, 3_000), "ingestão inicial").toBe(true);
  // a CLI está travada neste instante: acabou de começar (ou de recomeçar) e só responde em 8 s
  rmSync(running, { force: true });
  expect(await until(() => existsSync(running) && alive(running), 25_000), "CLI em execução").toBe(true);
  const settled = w.seen.length;
  const appended = Date.now();
  appendFileSync(join(dir, "claude", "s", "s.jsonl"), JSON.stringify(asstRow("s", day("11:05:00"), "m-novo", "claude-sonnet-5-5", 1, 1)) + "\n");
  expect(alive(running), "CLI viva na escrita").toBe(true);
  expect(await until(() => w.seen.length > settled, 5_000)).toBe(true);
  // o horário do aviso, não o da conferência: um event loop bloqueado não disfarça o atraso
  const notice = w.at[settled]!;
  expect(notice.time - appended).toBeLessThanOrEqual(3_000);
  expect(notice.probe, "CLI viva no instante do aviso").toBe(true);
  expect(notice.calls, "a chamada nova já está no banco no instante do aviso").toContain("m-novo");
  expect(w.seen.slice(settled).flat()).toContain(runOf(w.db, "s").id);
  w.stop();
}, 60_000);
