// F10b especialista-do-registro: o executor sem outra fonte leva o especialista do registro de nascimento ou do campo
// `executores` do runs.jsonl (fonte 5); sem fonte, dois valores diferentes ou valor vazio, segue sem especialista.
// Fixtures sintéticas no formato real, sem texto de mensagem real.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 31, 23, 0, 0) + s * 1000).toISOString();
const wt = (n: string) => `/tmp/x/cvg-wt-${n}`;
const sessao = (name: string, off: number) => [
  { ...userRow(name, at(off), "implemente"), cwd: wt(name), gitBranch: `loop/T-20261231-${name}-1` },
  { ...asstRow(name, at(off + 10), `${name}-a`, "claude-haiku-5-5", 1, 1), cwd: wt(name), gitBranch: `loop/T-20261231-${name}-1` },
];
const nasc = (pasta: string, especialista: string | null) =>
  JSON.stringify({ pasta, folha: "T-x", ciclo: 1, papel: "executor", pai: "pai-que-nao-existe", despacho: null, modelo: "haiku", esforco: "high", especialista, hora: at(0) });

test("especialista do executor vem do nascimento ou do runs.jsonl; sem fonte ou em dúvida, nenhum valor", async () => {
  const dir = tmp();
  const repo = join(dir, "proj");
  mkdirSync(join(repo, "factory"), { recursive: true });
  const NOMES = ["nasc", "reg_sessao", "reg_pasta", "duvida", "vazio", "nada"];
  NOMES.forEach((n, i) => writeLines(join(dir, "claude", "p", `${n}.jsonl`), sessao(n, 1000 * (i + 1))));
  const reg = join(dir, "nascimentos.jsonl");
  writeFileSync(reg, [
    nasc(wt("nasc"), "agentspec:python:python-developer"),
    nasc(wt("duvida"), "agentspec:dev:shell-script-specialist"), nasc(wt("duvida"), "agentspec:python:code-reviewer"),
    nasc(wt("vazio"), "  "), "linha quebrada",
  ].join("\n"));
  const linha = (task: string, executores: object[]) => JSON.stringify({ task_id: `T-20261231-${task}`, started_at: at(0), ts: at(400), state: "DONE", executores }) + "\n";
  writeFileSync(join(repo, "factory", "runs.jsonl"), [
    linha("regsessao-1", [{ pasta: wt("reg_sessao"), sessao: "reg_sessao", modelo: "claude-haiku-5-5", especialista: "agentspec:python:python-developer" }]),
    linha("regpasta-1", [{ pasta: wt("reg_pasta"), sessao: null, especialista: "agentspec:dev:shell-script-specialist" }]),
  ].join(""));
  const { db } = await ingest(config(dir, { factory_repos: [repo], nascimentos: reg }));
  const lido = (ext: string) => {
    const r = db.raw.prepare("SELECT especialista, catalogo, fontes FROM run WHERE external_id = ?").get(ext) as any;
    return { especialista: r.especialista, catalogo: r.catalogo, fonte: r.fontes ? JSON.parse(r.fontes).especialista.fonte : null };
  };
  // E-1 nascimento, E-2 runs.jsonl pela sessão, E-3 runs.jsonl pela pasta
  expect(lido("nasc")).toEqual({ especialista: "agentspec:python:python-developer", catalogo: "AgentSpec", fonte: "5" });
  expect(lido("reg_sessao")).toEqual({ especialista: "agentspec:python:python-developer", catalogo: "AgentSpec", fonte: "5" });
  expect(lido("reg_pasta")).toEqual({ especialista: "agentspec:dev:shell-script-specialist", catalogo: "AgentSpec", fonte: "5" });
  // E-4 dois valores diferentes na mesma pasta, E-5 valor vazio, E-6 sem fonte nenhuma: nada inventado
  for (const n of ["duvida", "vazio", "nada"]) expect(lido(n)).toEqual({ especialista: null, catalogo: null, fonte: null });
  db.close();
});

test("sessão que não é executor cvg-wt não recebe valor do registro de nascimento", async () => {
  const dir = tmp();
  writeLines(join(dir, "claude", "p", "sup.jsonl"), [{ ...userRow("sup", at(0), "vai"), cwd: "/tmp/y/sup" }, { ...asstRow("sup", at(10), "sup-a", "claude-sonnet-5-5", 1, 1), cwd: "/tmp/y/sup" }]);
  const reg = join(dir, "nascimentos.jsonl");
  writeFileSync(reg, nasc("/tmp/y/sup", "agentspec:dev:shell-script-specialist"));
  const { db } = await ingest(config(dir, { nascimentos: reg }));
  // sessão que não é executor `cvg-wt-*` não recebe valor do registro de nascimento
  expect((db.raw.prepare("SELECT especialista FROM run WHERE external_id = 'sup'").get() as any).especialista).toBeNull();
  db.close();
});
