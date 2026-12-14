// Ingestão do papel e do especialista: colunas novas, migração de banco antigo e fonte gravada por valor.
// Fixtures sintéticas: linhas de run e event escritas à mão, sem transcript real.
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { openDb } from "../../src/server/db";
import { deriveAgentes } from "../../src/server/papel";

const dirs: string[] = [];
const novoCaminho = () => {
  const d = mkdtempSync(join(tmpdir(), "obs-papel-"));
  dirs.push(d);
  return join(d, "obs.db");
};
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

const COLUNAS = ["papel", "especialista", "catalogo", "fontes", "declarado"];

describe("migração do banco", () => {
  it("banco da versão 2 ganha as colunas novas e mantém as execuções que já tinha", () => {
    const path = novoCaminho();
    openDb(path).close();
    const antigo = new DatabaseSync(path);
    for (const c of COLUNAS) antigo.exec(`ALTER TABLE run DROP COLUMN ${c}`);
    antigo.exec("INSERT INTO run (external_id, source) VALUES ('antiga', 'claude-code')");
    antigo.exec("PRAGMA user_version = 2");
    antigo.close();

    const db = openDb(path);
    const colunas = (db.raw.prepare("PRAGMA table_info(run)").all() as { name: string }[]).map((c) => c.name);
    expect(colunas).toEqual(expect.arrayContaining(COLUNAS));
    expect(db.raw.prepare("SELECT COUNT(*) AS n FROM run WHERE external_id = 'antiga'").get()).toEqual({ n: 1 });
    db.close();
  });
});

describe("ingestão grava papel, especialista e a fonte de cada valor", () => {
  it("cada execução sintética recebe o valor da fonte de maior prioridade e o local da prova", () => {
    const db = openDb(novoCaminho());
    const raw = db.raw;
    const ins = raw.prepare(
      "INSERT INTO run (external_id, source, kind, role, name, tool_use_id, declarado, src_path, src_line, read_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    );
    ins.run("main-1", "claude-code", "main", null, "sessao", null, null, "/sint/main.jsonl", 1, "2026-12-14T10:00:00Z");
    // subagente: o subagent_type vem da chamada Agent do pai, casada pelo toolUseId
    ins.run("sub-1", "claude-code", "subagent", null, "sub", "toolu_1", null, "/sint/sub.meta.json", 1, "2026-12-14T10:01:00Z");
    ins.run("bot-1", "orca", "bot", "cv-scorer", "cv-scorer", null, null, "/sint/bot.jsonl", 4, "2026-12-14T10:02:00Z");
    ins.run("main-2", "claude-code", "main", null, "sessao-2", null, null, "/sint/main2.jsonl", 2, "2026-12-14T10:03:00Z");
    ins.run(
      "fabrica:T:executor",
      "fabrica",
      "fabrica_role",
      "executor",
      "Hermes",
      null,
      JSON.stringify([{ papel: "worker", nome: "Hermes", especialista: "claude-best-practices-specialist" }]),
      "factory/runs.jsonl",
      3,
      "2026-12-14T10:04:00Z",
    );
    const pai = raw.prepare("SELECT id FROM run WHERE external_id = 'main-1'").get() as { id: number };
    raw
      .prepare("INSERT INTO event (run_id, type, name, body, ref, src_path, src_line, read_at, key) VALUES (?, 'tool_call', 'Agent', ?, 'toolu_1', '/sint/main.jsonl', 7, '2026-12-14T10:00:30Z', 'sint:agent-1')")
      .run(pai.id, JSON.stringify({ subagent_type: "agentspec:python:code-reviewer", prompt: "sintético" }));

    deriveAgentes(db);

    const lido = (ext: string) =>
      raw.prepare("SELECT papel, especialista, catalogo, fontes FROM run WHERE external_id = ?").get(ext) as {
        papel: string | null;
        especialista: string | null;
        catalogo: string | null;
        fontes: string | null;
      };
    expect(lido("sub-1")).toMatchObject({ papel: "subagente", especialista: "agentspec:python:code-reviewer", catalogo: "AgentSpec" });
    expect(JSON.parse(lido("sub-1").fontes!).especialista).toEqual({ fonte: "1", path: "/sint/main.jsonl", line: 7, lido: "2026-12-14T10:00:30Z" });
    expect(lido("bot-1")).toMatchObject({ papel: "worker", especialista: "cv-scorer", catalogo: "outro" });
    expect(JSON.parse(lido("bot-1").fontes!).especialista).toEqual({ fonte: "4", path: "/sint/bot.jsonl", line: 4, lido: "2026-12-14T10:02:00Z" });
    expect(lido("fabrica:T:executor")).toMatchObject({ papel: "executor", especialista: "claude-best-practices-specialist", catalogo: "Mirante" });
    expect(JSON.parse(lido("fabrica:T:executor").fontes!).especialista).toMatchObject({ fonte: "3", path: "factory/runs.jsonl", line: 3 });
    expect(lido("main-2")).toEqual({ papel: null, especialista: null, catalogo: null, fontes: null });
    db.close();
  });
});
