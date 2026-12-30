// Tarefa 414: a rota das análises guardadas, no servidor compilado (`npm run build` antes). Tudo inventado (Loja Aurora).
import { chmodSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { config, expected, tmp } from "../unit/helpers";
import { sleep, startServer } from "./server";

const MIN = 60_000;
const AGORA = Date.parse(expected.periods.now);
const iso = (min: number) => new Date(AGORA - 1000 * MIN + min * MIN).toISOString();
const item = (number: number, mais: Record<string, unknown> = {}) => ({
  uid: `u${number}`, number, title: "Loja Aurora", description: null, status: "done", bot: "bot-a", createdAt: iso(0),
  updatedAt: iso(60), closedAt: iso(60), dispatches: [], historico: [{ em: iso(0), para: "planned" }, { em: iso(60), para: "done" }],
  ...mais,
});
const ITENS = [item(601), item(603, { status: "in_progress", closedAt: null })];

let srv: Awaited<ReturnType<typeof startServer>>;
let dbPath: string;
let arquivo: string;

/** Troca os itens do Orca no banco que o servidor está lendo. */
function poe(itens: object[]) {
  const db = openDb(dbPath);
  db.raw.prepare("INSERT OR REPLACE INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items: itens }));
  db.close();
}

/** Espera a condição por até 30 s. */
async function ate(condicao: () => boolean | Promise<boolean>) {
  for (let i = 0; i < 150; i++) {
    if (await condicao()) return;
    await sleep(200);
  }
  throw new Error(`não chegou\n${srv.logs()}`);
}

beforeAll(async () => {
  const dir = tmp();
  dbPath = join(dir, "obs.db");
  arquivo = join(dir, "agile", "esperas.jsonl");
  poe(ITENS);
  srv = await startServer(config(dir), { dbPath, env: { OBS_AGILE: join(dir, "agile"), OBS_ESPERAS_CARGA: "100000" } });
}, 120_000);

afterAll(async () => {
  await srv?.stop();
});

const rota = (n: number | string) => `/api/tarefas/${n}/esperas`;

describe("GET /api/tarefas/<n>/esperas", () => {
  test("B-3 as encerradas antes da subida são analisadas sem ninguém pedir", async () => {
    await ate(() => existsSync(arquivo) && readFileSync(arquivo, "utf8").includes('"tarefa":601'));
  }, 60_000);

  test("B-1 linha pronta volta em até 200 ms", async () => {
    await srv.json(rota(601));
    const de = performance.now();
    const r = await srv.json(rota(601));
    expect(performance.now() - de).toBeLessThan(200);
    expect(r).toMatchObject({ situacao: "pronta", analise: { tarefa: 601, totalMs: 60 * MIN, nanoUsd: 0 } });
  });

  test("B-2 sem linha responde sem-analise, põe na fila uma vez e depois a encontra pronta", async () => {
    poe([...ITENS, item(602)]);
    const [a, b] = await Promise.all([srv.json(rota(602)), srv.json(rota(602))]);
    expect([a, b]).toContainEqual({ situacao: "sem-analise" });
    await ate(async () => (await srv.json(rota(602))).situacao === "pronta");
    expect(readFileSync(arquivo, "utf8").split('"tarefa":602')).toHaveLength(2);
  }, 60_000);

  test("aberta, número desconhecido e número que não é número", async () => {
    expect(await srv.json(rota(603))).toEqual({ situacao: "aberta" });
    expect((await srv.get(rota(699))).status).toBe(404);
    expect((await srv.get(rota("abc"))).status).toBe(400);
  });

  test("a linha à parte que cai não derruba a rota", async () => {
    chmodSync(arquivo, 0o400);
    poe([...ITENS, item(602), item(604)]);
    expect(await srv.json(rota(604))).toEqual({ situacao: "sem-analise" });
    await sleep(2000);
    expect(await srv.json(rota(604))).toEqual({ situacao: "sem-analise" });
    expect((await srv.json(rota(601))).situacao).toBe("pronta");
    chmodSync(arquivo, 0o600);
    await ate(async () => (await srv.json(rota(604))).situacao === "pronta");
  }, 60_000);
});
