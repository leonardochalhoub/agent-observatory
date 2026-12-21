// F11 folha 2c: os soltos de antes do registro de nascimento saem do topo e vão num grupo só (`antigos`); o que nasceu depois fica em `grupos`.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { listRuns, totalMetric } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 31, 23, 0, 0) + s * 1000).toISOString();
const wt = (n: string) => `/tmp/x/cvg-wt-${n}`;
const sess = (name: string, cwd: string, off: number) => [
  { ...userRow(name, at(off), "vai"), cwd }, { ...asstRow(name, at(off + 10), `${name}-a`, "claude-haiku-5-5", 1, 1), cwd },
];
const ANTES = "lançado por script, antes do registro de nascimento";

async function scene() {
  const dir = tmp();
  writeLines(join(dir, "claude", "p", "sup.jsonl"), sess("sup", "/tmp/sem-fabrica/sup", 0));
  for (const [i, n] of ["a", "b", "c"].entries()) writeLines(join(dir, "claude", "p", `${n}.jsonl`), sess(n, wt(n), 100 * (i + 1)));
  const reg = join(dir, "n.jsonl");
  writeFileSync(reg, JSON.stringify({ pasta: wt("c"), papel: "executor", pai: "pai desconhecido" }) + "\n");
  return ingest(config(dir, { factory_repos: [], nascimentos: reg }));
}

test("SF-1 o solto de antes do registro vai para `antigos`; o de depois do registro fica em `grupos`, no topo, como alarme", async () => {
  const { db } = await scene();
  const pagina: any = listRuns(db, { page: { limit: 50 } });
  expect(pagina.runs.map((r: any) => r.externalId)).toEqual(["sup"]);
  expect(pagina.grupos.flatMap((g: any) => g.runs.map((r: any) => r.externalId))).toEqual(["c"]);
  expect(pagina.antigos, "a página traz `antigos`").toBeDefined();
  expect(pagina.antigos.flatMap((g: any) => g.runs.map((r: any) => r.externalId)).sort()).toEqual(["a", "b"]);
  expect(pagina.antigos.every((g: any) => g.motivos.every((m: any) => m.motivo === ANTES))).toBe(true);
});

test("SF-2 nenhum worker some e nenhum total muda: grupos + antigos juntos têm os 3 soltos, o custo é o mesmo e a contagem da página não muda", async () => {
  const { db } = await scene();
  const pagina: any = listRuns(db, { page: { limit: 50 } });
  const todos = [...(pagina.grupos ?? []), ...(pagina.antigos ?? [])].flatMap((g: any) => g.runs);
  expect(todos.map((r: any) => r.externalId).sort()).toEqual(["a", "b", "c"]);
  expect(todos.every((r: any) => r.nanoUsd !== null)).toBe(true);
  expect(pagina.count).toBe(1);
  expect(pagina.all).toBe(1);
  expect(totalMetric(db).calls).toBe(4);
  // a busca vale para os dois
  expect((listRuns(db, { page: { limit: 50, q: "nada-casa" } }) as any).antigos ?? []).toEqual([]);
});
