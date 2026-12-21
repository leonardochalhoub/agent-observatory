// F12c soltos-explicados: executor sem pai não é linha própria da lista; entra num grupo por projeto e dia, com o motivo.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { listRuns } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 31, 23, 0, 0) + s * 1000).toISOString();
const wt = (n: string) => `/tmp/x/cvg-wt-${n}`;
const sess = (name: string, cwd: string, off: number) => [
  { ...userRow(name, at(off), "vai"), cwd }, { ...asstRow(name, at(off + 10), `${name}-a`, "claude-haiku-5-5", 1, 1), cwd },
];

test("soltos saem das linhas e entram num grupo com o motivo; o custo continua somado", async () => {
  const dir = tmp();
  writeLines(join(dir, "claude", "p", "sup.jsonl"), sess("sup", "/tmp/sem-fabrica/sup", 0));
  for (const [i, n] of ["a", "b", "c"].entries()) writeLines(join(dir, "claude", "p", `${n}.jsonl`), sess(n, wt(n), 100 * (i + 1)));
  const reg = join(dir, "n.jsonl");
  writeFileSync(reg, JSON.stringify({ pasta: wt("c"), papel: "executor", pai: "pai desconhecido" }) + "\n");
  const { db } = await ingest(config(dir, { factory_repos: [], nascimentos: reg }));
  const pagina: any = listRuns(db, { page: { limit: 50 } });
  expect(pagina.runs.map((r: any) => r.externalId)).toEqual(["sup"]);
  // F11 2c: o de motivo "pai desconhecido" fica em `grupos`; os de antes do registro vão para `antigos`
  expect(pagina.grupos).toHaveLength(1);
  const g = pagina.grupos![0]!;
  expect(g.runs.map((r: any) => r.externalId)).toEqual(["c"]);
  expect(g.motivos.map((m: any) => [m.motivo, m.n])).toEqual([["pai desconhecido", 1]]);
  const antigos = pagina.antigos!.flatMap((x: any) => x.runs);
  expect(antigos.map((r: any) => r.externalId).sort()).toEqual(["a", "b"]);
  expect(pagina.antigos!.every((x: any) => x.motivos.every((m: any) => m.motivo === "lançado por script, antes do registro de nascimento"))).toBe(true);
  expect([...g.runs, ...antigos].every((r: any) => r.nanoUsd !== null)).toBe(true);
  // a busca vale para os grupos também
  expect((listRuns(db, { page: { limit: 50, q: "nada-casa" } }) as any).grupos).toEqual([]);
  db.close();
});

test("linha nova no registro de nascimento religa sem arquivo novo de sessão", async () => {
  const dir = tmp();
  writeLines(join(dir, "claude", "p", "sup.jsonl"), sess("sup", "/tmp/sem-fabrica/sup", 0));
  writeLines(join(dir, "claude", "p", "a.jsonl"), sess("a", wt("a"), 100));
  const reg = join(dir, "n.jsonl");
  writeFileSync(reg, "");
  const path = config(dir, { factory_repos: [], nascimentos: reg });
  const dbPath = join(dir, "mesmo.db");
  const { db } = await ingest(path, dbPath);
  expect(db.raw.prepare("SELECT count(*) AS n FROM edge WHERE kind = 'spawn'").get()).toEqual({ n: 0 });
  writeFileSync(reg, JSON.stringify({ pasta: wt("a"), papel: "executor", pai: "sup" }) + "\n");
  const { db: db2 } = await ingest(path, dbPath);
  expect(db2.raw.prepare("SELECT count(*) AS n FROM edge WHERE kind = 'spawn'").get()).toEqual({ n: 1 });
  db.close();
  db2.close();
});
