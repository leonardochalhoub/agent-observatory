import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { openDb } from "../../src/server/db";
import { tmp } from "./helpers";

const { readSpy } = vi.hoisted(() => ({ readSpy: vi.fn() }));
vi.mock("node:fs", async (importOriginal) => {
  const original = await importOriginal<typeof import("node:fs")>();
  return { ...original, readFileSync: (...args: Parameters<typeof original.readFileSync>) => { readSpy(...args); return original.readFileSync(...args); } };
});
const { ciclosDoMedidor } = await import("../../src/server/etapas");

function banco(registros: Record<string, string[]>) {
  const db = openDb(join(tmp(), "obs.db"));
  for (const [nome, linhas] of Object.entries(registros)) {
    const arquivo = join(tmp(), nome, "factory", "runs.jsonl");
    mkdirSync(join(arquivo, ".."), { recursive: true });
    writeFileSync(arquivo, linhas.map((l) => l + "\n").join(""));
    db.raw.prepare(`INSERT INTO cursor (path, "offset", line, state, updated_at) VALUES (?, 0, 0, '{}', '2026-12-20T09:00:00.000Z')`).run(arquivo);
  }
  return db;
}

describe("cache de etapas do medidor", () => {
  test("A-1 a segunda chamada preserva a lista e a ordem atuais", () => {
    const db = banco({ horta: [JSON.stringify({ task: "a", size: "XS", accepted: true, ts: "2026-12-20T10:05:00.000Z", wall_s: 300 })] });
    expect(ciclosDoMedidor(db)).toEqual(ciclosDoMedidor(db));
  });

  test("A-2 três cópias idênticas só leem cada arquivo e interpretam cada linha diferente uma vez", () => {
    const linha = JSON.stringify({ task: "a", size: "XS", accepted: true, ts: "2026-12-20T10:05:00.000Z", wall_s: 300 });
    const db = banco({ horta: [linha], "horta-wt": [linha], previa: [linha] });
    const parse = vi.spyOn(JSON, "parse");
    readSpy.mockClear();
    parse.mockClear();
    const primeira = ciclosDoMedidor(db);
    const parsesPrimeira = parse.mock.calls.filter(([texto]) => texto === linha).length;
    const leiturasFrias = readSpy.mock.calls.filter(([path]) => String(path).endsWith("runs.jsonl")).length;
    readSpy.mockClear();
    parse.mockClear();
    const segunda = ciclosDoMedidor(db);
    const parsesSegunda = parse.mock.calls.filter(([texto]) => texto === linha).length;
    const leiturasQuentes = readSpy.mock.calls.filter(([path]) => String(path).endsWith("runs.jsonl")).length;
    expect(segunda).toEqual(primeira);
    expect(leiturasFrias).toBe(3);
    expect(leiturasQuentes).toBe(0);
    expect(parsesPrimeira).toBe(1);
    expect(parsesSegunda).toBe(0);
    parse.mockRestore();
  });

  test("A-3 linha nova aparece imediatamente e arquivo removido deixa de contribuir", () => {
    const raiz = tmp();
    const arquivo = join(raiz, "factory", "runs.jsonl");
    mkdirSync(join(raiz, "factory"), { recursive: true });
    writeFileSync(arquivo, JSON.stringify({ task: "a", size: "XS", accepted: true, ts: "2026-12-20T10:05:00.000Z", wall_s: 300 }) + "\n");
    const db = openDb(join(tmp(), "obs.db"));
    db.raw.prepare(`INSERT INTO cursor (path, "offset", line, state, updated_at) VALUES (?, 0, 0, '{}', '2026-12-20T09:00:00.000Z')`).run(arquivo);
    const primeira = ciclosDoMedidor(db);
    const linhaNova = JSON.stringify({ task: "b", size: "XS", accepted: true, ts: "2026-12-20T10:10:00.000Z", wall_s: 300 });
    writeFileSync(arquivo, JSON.stringify({ task: "a", size: "XS", accepted: true, ts: "2026-12-20T10:05:00.000Z", wall_s: 300 }) + "\n" + linhaNova + "\n");
    expect(ciclosDoMedidor(db).map((c) => c.etapa.folha)).toEqual(["a", "b"]);
    db.raw.prepare("UPDATE cursor SET removed = 1 WHERE path = ?").run(arquivo);
    expect(ciclosDoMedidor(db)).toEqual([]);
    db.raw.prepare("UPDATE cursor SET removed = 0 WHERE path = ?").run(arquivo);
    readSpy.mockClear();
    expect(ciclosDoMedidor(db).map((c) => c.etapa.folha)).toEqual(["a", "b"]);
    expect(readSpy.mock.calls.filter(([path]) => String(path) === arquivo)).toHaveLength(1);
  });
});
