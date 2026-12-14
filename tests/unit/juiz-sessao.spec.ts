// Juiz Codex ligado à sessão que o chamou, pelo parecer no resultado registrado, com transcripts sintéticos.
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { derive } from "../../src/server/derive";
import { listRuns, runTree } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 31, 23, 59, s)).toISOString(); // cruza a virada do ano
const printed = (why: string) => `judge codex\nreasoning    ${why}\nCHECK_VERIFY=UPHELD`;

/** nome do juiz -> quem mostra o parecer: [sessão, segundo da chamada, segundo do resultado] e a ligação esperada. */
const CASES: Record<string, { seen: [string, number, number][]; from?: string; inferred?: boolean; why?: string }> = {
  cobre: { seen: [["a", 50, 130], ["leitor", 200, 201]], from: "a", inferred: false },
  depois: { seen: [["b", 200, 201]], from: "b", inferred: true },
  dois_cobrem: { seen: [["c", 50, 130], ["d", 60, 140]] },
  dois_depois: { seen: [["e", 200, 201], ["f", 210, 211]] },
  antes_de_terminar: { seen: [["g", 10, 20]] },
  ninguem: { seen: [] },
  igual1: { seen: [["h", 50, 130]], why: "mesmo texto" },
  sem_chamada: { seen: [["orfa", -1, 200]], from: "orfa", inferred: true },
  igual2: { seen: [], why: "mesmo texto" },
};

test("juiz liga a quem o chamou só com prova única; sem prova fica sem ligação", async () => {
  const dir = tmp();
  const sessions = new Map<string, unknown[]>();
  for (const [name, c] of Object.entries(CASES)) {
    const why = c.why ?? `parecer ${name}`;
    writeLines(join(dir, "codex", `${name}.jsonl`), [
      { type: "session_meta", timestamp: at(100), payload: { session_id: name, cwd: `/tmp/cvg-judge-${name}` } },
      { type: "response_item", timestamp: at(110), payload: { type: "message", role: "assistant", content: [{ text: JSON.stringify({ verdict: "UPHELD", reasoning: why }) }] } },
    ]);
    c.seen.forEach(([session, called, returned], n) => {
      const ref = `${name}-${n}`;
      sessions.set(session, [
        ...(sessions.get(session) ?? [userRow(session, at(0), "vai")]),
        ...(called < 0 ? [] : [{ ...asstRow(session, at(called), ref, "claude-x", 1, 1), message: { id: ref, model: "claude-x", content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: "x" } }] } }]),
        { ...userRow(session, at(returned), "", n + 1), uuid: `${ref}-r`, message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: printed(why) }] } },
      ]);
    });
  }
  for (const [name, rows] of sessions) writeLines(join(dir, "claude", "p", `${name}.jsonl`), rows);
  // fora do formato: sem veredito e sem ligação
  const bad = { ausente: null, texto: "ok", sem_motivo: '{"verdict":"UPHELD"}', veredito_outro: '{"verdict":"ok","reasoning":"x"}', nulo: "null" };
  for (const [name, text] of Object.entries(bad))
    writeLines(join(dir, "codex", `${name}.jsonl`), [
      { type: "session_meta", timestamp: at(100), payload: { session_id: name, cwd: `/tmp/cvg-judge-${name}` } },
      ...(text === null ? [] : [{ type: "response_item", timestamp: at(110), payload: { type: "message", role: "assistant", content: [{ text }] } }]),
    ]);
  const path = config(dir, { codex_roots: [join(dir, "codex")] });
  const { db } = await ingest(path);
  derive(db, loadConfig(path), null); // reler não duplica

  const runs = listRuns(db);
  const byExt = new Map(runs.map((r) => [r.externalId, r]));
  const edges = db.raw.prepare("SELECT * FROM edge").all() as any[];
  for (const [name, c] of Object.entries(CASES)) {
    const judge = byExt.get(name)!;
    expect([name, judge.role, judge.child, judge.judgment?.verdict]).toEqual([name, "judge", true, "UPHELD"]);
    const into = edges.filter((e) => e.to_id === judge.id);
    expect([name, into.map((e) => [e.from_id, !!e.inferred])]).toEqual([name, c.from ? [[byExt.get(c.from)!.id, c.inferred]] : []]);
  }
  for (const name of Object.keys(bad)) expect([name, byExt.get(name)!.role, byExt.get(name)!.judgment]).toEqual([name, "judge", null]);
  const tree = runTree(db, byExt.get("a")!.id);
  expect(tree.nodes.filter((n) => n.role === "judge").map((n) => n.externalId)).toEqual(["cobre"]);
  db.close();
});

test("medidor do folha.py (campo task) é lido", async () => {
  const dir = tmp();
  writeLines(join(dir, "repo", "factory", "runs.jsonl"), [{ task: "folha-x", state: "SETTLED", verify: "UPHELD", accepted: true }]);
  const { db } = await ingest(config(dir, { factory_repos: [join(dir, "repo")] }));
  expect(listRuns(db).map((r) => r.taskId)).toContain("folha-x");
  db.close();
});

test("o medidor do próprio painel leva o nome do projeto; repositório sem package.json segue pela pasta", async () => {
  const run = async (files: Record<string, unknown>) => {
    const repo = join(tmp(), "copia");
    writeLines(join(repo, "factory", "runs.jsonl"), [{ task: "folha-y" }]);
    for (const [name, body] of Object.entries(files)) writeLines(join(repo, name), [body]);
    const before = process.cwd();
    process.chdir(repo);
    try {
      const { db } = await ingest(config(tmp(), { factory_repos: ["."] }));
      const projects = [...new Set(listRuns(db).map((r) => r.project))];
      db.close();
      return projects;
    } finally {
      process.chdir(before);
    }
  };
  expect(await run({ "package.json": { name: "agent-observatory" } })).toEqual(["agent-observatory"]);
  expect(await run({})).toEqual(["copia"]);
});
