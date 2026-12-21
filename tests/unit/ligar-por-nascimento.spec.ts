// F12c ligar-por-nascimento: o registro global de nascimento liga o executor `cvg-wt-*` ao pai antes de qualquer outra prova.
// Fixtures sintéticas no formato real, sem texto de mensagem real.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 31, 23, 0, 0) + s * 1000).toISOString();
const wt = (n: string) => `/tmp/x/cvg-wt-${n}`;
const sess = (name: string, cwd: string, off: number) => [
  { ...userRow(name, at(off), "vai"), cwd }, { ...asstRow(name, at(off + 10), `${name}-a`, "claude-haiku-5-5", 1, 1), cwd },
];
const nasc = (pasta: string, pai: string, extra: object = {}) =>
  JSON.stringify({ pasta, folha: "T-x", ciclo: 1, papel: "executor", pai, despacho: null, modelo: "haiku", esforco: "high", especialista: null, hora: at(0), ...extra });

test("executor liga ao pai do registro de nascimento; dois pais, pai ausente e sem linha ficam soltos com o motivo", async () => {
  const dir = tmp();
  const NOMES = ["liga", "dois", "ausente", "desconhecido", "semlinha"];
  writeLines(join(dir, "claude", "p", "sup.jsonl"), sess("sup", "/tmp/sem-fabrica/sup", 0));
  writeLines(join(dir, "claude", "p", "sup2.jsonl"), sess("sup2", "/tmp/sem-fabrica/sup2", 0));
  NOMES.forEach((n, i) => writeLines(join(dir, "claude", "p", `${n}.jsonl`), sess(n, wt(n), 1000 * (i + 1))));
  const reg = join(dir, "nascimentos.jsonl");
  writeFileSync(reg, [
    nasc(wt("liga"), "sup"), nasc(wt("liga"), "sup"), "linha quebrada",
    nasc(wt("dois"), "sup"), nasc(wt("dois"), "sup2"),
    nasc(wt("ausente"), "sessao-que-nao-existe"),
    nasc(wt("desconhecido"), "pai desconhecido"),
    nasc("/tmp/x/cvg-judge-1", "sup", { papel: "juiz" }),
  ].join("\n"));
  const path = config(dir, { factory_repos: [], nascimentos: reg });
  const { db } = await ingest(path);
  expect((loadConfig(path) as any).nascimentos).toBe(reg);
  const id = (ext: string) => (db.raw.prepare("SELECT id FROM run WHERE external_id = ?").get(ext) as any).id as number;
  const pais = (ext: string) => (db.raw.prepare("SELECT from_id, inferred, evidence FROM edge WHERE to_id = ? AND kind = 'spawn'").all(id(ext)) as any[]);
  expect(pais("liga").map((e) => [e.from_id, !!e.inferred])).toEqual([[id("sup"), false]]);
  expect(pais("liga")[0].evidence).toContain("registro de nascimento");
  for (const n of ["dois", "ausente", "desconhecido", "semlinha"]) expect(pais(n)).toEqual([]);
  const soltos = JSON.parse((db.raw.prepare("SELECT value FROM meta WHERE key = 'soltos'").get() as any).value);
  expect(soltos[id("dois")]).toBe("dois candidatos");
  expect(soltos[id("ausente")]).toBe("pai desconhecido");
  expect(soltos[id("desconhecido")]).toBe("pai desconhecido");
  expect(soltos[id("semlinha")]).toBe("lançado por script, antes do registro de nascimento");
  expect(soltos[id("liga")]).toBeUndefined();
  // o esforço do registro preenche a chamada que o transcript não traz
  expect((db.raw.prepare("SELECT effort FROM usage WHERE run_id = ?").get(id("liga")) as any).effort).toBe("high");
  db.close();
});
