// Tarefa 413: a rota da composição de tempo e custo, e o caminho dela na linha à parte. Tudo inventado (Loja Aurora).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, test } from "vitest";
import { GET } from "../../src/app/api/tarefas/[n]/composicao/route";
import { composicaoDaTarefa } from "../../src/server/composicao";
import { openDb } from "../../src/server/db";
import { clock } from "../../src/server/metrics";
import { aquiMesmo } from "../../src/server/runtime";
import { REPO, tmp } from "./helpers";

const db = openDb(join(tmp(), "obs.db"));
beforeAll(() => {
  process.env.OBS_NOW = "2026-12-20T15:00:00.000Z";
  const item = { uid: "u7", number: 7, title: "Loja Aurora", description: null, status: "in_progress", bot: "bot-a", createdAt: "2026-12-20T12:00:00.000Z", updatedAt: "2026-12-20T12:00:00.000Z", dispatches: [] };
  db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items: [item] }));
  aquiMesmo(db);
});

const pede = (n: string) => GET(new Request(`http://127.0.0.1:4317/api/tarefas/${n}/composicao`), { params: Promise.resolve({ n }) });

describe("GET /api/tarefas/<n>/composicao", () => {
  test("B-1 responde a mesma conta de composicaoDaTarefa", async () => {
    const r = await pede("7");
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual(composicaoDaTarefa(db, 7, clock()));
  });

  test("B-2 número inválido é 400 e tarefa desconhecida é 404", async () => {
    expect((await pede("abc")).status).toBe(400);
    expect((await pede("99")).status).toBe(404);
  });

  test("B-3 a linha à parte reconhece o endereço e o leva à entrada da composição", () => {
    const worker = readFileSync(join(REPO, "src/server/respostas-worker.ts"), "utf8");
    expect(worker).toMatch(/\["\/api\/tarefas\/\[n\]\/composicao", composicao\]/);
    // a mesma expressão que a linha à parte usa para tirar o número e a parte do endereço
    const forma = new RegExp(/const TAREFA = \/(.+)\/;/.exec(worker)![1]!);
    expect(forma.exec("/api/tarefas/7/composicao")?.slice(1)).toEqual(["7", "/composicao"]);
    expect(forma.exec("/api/tarefas/7")?.slice(1)).toEqual(["7", undefined]);
    expect(forma.test("/api/tarefas/7/outra")).toBe(false);
  });
});
