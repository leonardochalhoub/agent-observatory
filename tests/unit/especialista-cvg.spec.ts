// Especialista do executor, do supervisor e do juiz do `cvg loop` vem do registro `agentes` de factory/runs.jsonl,
// casado pelo id da folha (fonte 3). A linha `Papel:` que o modelo escreveria não conta. Fixtures sintéticas.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { derive } from "../../src/server/derive";
import { listRuns } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 31, 23, 59, s)).toISOString();
const wt = (n: string) => `/tmp/x/cvg-wt-${n}`;
const SQL = "agentspec:data-engineering:sql-optimizer";
const DQ = "agentspec:test:data-quality-analyst";
const GEN = "agentspec:architect:genai-architect";
const CR = "agentspec:python:code-reviewer";
const agentes = (worker: string, supervisor = GEN, juizes = [CR]) => [
  { papel: "supervisor", nome: "Teo", especialista: supervisor },
  { papel: "worker", nome: "Nina", especialista: worker },
  ...juizes.map((e, i) => ({ papel: "juiz", nome: `Bia${i}`, especialista: e })),
];
// o medidor do repositório da fábrica: uma linha por folha/ciclo
const REGISTRO: Record<string, unknown[]> = {
  "T-20261231-fol": agentes(SQL),
  "T-20261231-fol-c2": agentes(DQ),
  "T-20261231-out": agentes("claude-best-practices-specialist", "agentspec:python:python-developer"),
  "T-20261231-mis": agentes(DQ, GEN), // supervisor diferente do de `out`
  "T-20261231-sol": agentes(SQL), // registrada, mas a sessão não tem prova de loop
  "T-20261231-dois": agentes(SQL, GEN, [CR, DQ]), // dois juízes sem tipo: sem escolha
};

/** executor -> [sessão do supervisor, folha (ramo)]; todos com a pasta citada no resultado que cobriu o início. */
const EXECUTORES: Record<string, { branch: string; sup?: string }> = {
  fol: { branch: "loop/T-20261231-fol-1234", sup: "supA" },
  fol_c2: { branch: "loop/T-20261231-fol-c2-1235", sup: "supA" },
  out: { branch: "loop/T-20261231-out-1236", sup: "supB" },
  mis: { branch: "loop/T-20261231-mis-1237", sup: "supB" },
  sem_registro: { branch: "loop/T-20261231-nor-1238", sup: "supC" },
  solto: { branch: "loop/T-20261231-sol-1239" },
};
const ESPERADO: Record<string, [string | null, string | null]> = {
  fol: [SQL, "AgentSpec"],
  fol_c2: [DQ, "AgentSpec"],
  out: ["claude-best-practices-specialist", "Fábrica"],
  mis: [DQ, "AgentSpec"],
  sem_registro: [null, null], // sem linha no registro: sem especialista
  solto: [null, null], // linha no registro, mas sem prova de que a sessão é daquela folha
  supA: [GEN, "AgentSpec"], // as duas folhas ligadas dizem o mesmo supervisor
  supB: [null, null], // `out` e `mis` dizem supervisores diferentes: sem invenção
  supC: [null, null],
};

test("especialista do loop vem do registro da folha, só com a ligação provada", async () => {
  const dir = tmp();
  const repo = join(dir, "repo");
  mkdirSync(join(repo, "factory"), { recursive: true });
  writeFileSync(join(repo, "factory", "runs.jsonl"), Object.entries(REGISTRO).map(([task_id, a], i) => JSON.stringify({ task_id, agentes: a, started_at: at(i), ts: at(i + 1), state: "DONE" }) + "\n").join(""));
  const sessions = new Map<string, any[]>(["supA", "supB", "supC"].map((s) => [s, [userRow(s, at(0), "vai")]]));
  Object.entries(EXECUTORES).forEach(([name, c], i) => {
    const off = 1000 * i;
    writeLines(join(dir, "claude", "p", `${name}.jsonl`), [
      { ...userRow(name, at(100 + off), "Papel: outro · fonte: Mirante"), cwd: wt(name), gitBranch: c.branch }, // o texto do modelo não conta
      { ...asstRow(name, at(110 + off), `${name}-a`, "claude-haiku-5-5", 1, 1), cwd: wt(name), gitBranch: c.branch },
    ]);
    if (c.sup)
      sessions.get(c.sup)!.push(
        { ...asstRow(c.sup, at(50 + off), `${name}-t`, "claude-x", 1, 1), message: { id: `${name}-t`, model: "claude-x", content: [{ type: "tool_use", id: `${name}-t`, name: "Bash", input: { command: "x" } }] } },
        { ...userRow(c.sup, at(130 + off), "", i + 1), uuid: `${name}-r`, message: { role: "user", content: [{ type: "tool_result", tool_use_id: `${name}-t`, content: `HANDOFF path=${wt(name)}/cvg/x.json` }] } },
      );
  });
  for (const [name, rows] of sessions) writeLines(join(dir, "claude", "p", `${name}.jsonl`), rows);
  // juízes Codex: o pedido do verificador traz o id da folha
  const codex = (name: string, task: string) =>
    writeLines(join(dir, "codex", `${name}.jsonl`), [
      { type: "session_meta", timestamp: at(100), payload: { session_id: name, cwd: `/tmp/cvg-judge-${name}` } },
      { type: "response_item", timestamp: at(100), payload: { type: "message", role: "user", content: [{ text: `You are an adversarial verifier.\n\nYou are reviewing a change for task ${task}. You did NOT write this code.` }] } },
      { type: "response_item", timestamp: at(110), payload: { type: "message", role: "assistant", content: [{ text: JSON.stringify({ verdict: "UPHELD", reasoning: `parecer ${name}` }) }] } },
    ]);
  codex("juiz_fol", "T-20261231-fol");
  codex("juiz_dois", "T-20261231-dois");
  codex("juiz_sem", "T-20261231-nenhuma");
  const path = config(dir, { codex_roots: [join(dir, "codex")], factory_repos: [repo] });
  const { db } = await ingest(path);
  derive(db, loadConfig(path), null); // reler não duplica

  const byExt = new Map(listRuns(db).map((r) => [r.externalId, r]));
  const got = (n: string) => [n, byExt.get(n)!.especialista, byExt.get(n)!.catalogo];
  for (const [name, [esp, cat]] of Object.entries(ESPERADO)) expect(got(name)).toEqual([name, esp, cat]);
  expect(got("juiz_fol")).toEqual(["juiz_fol", CR, "AgentSpec"]); // um só juiz no registro
  expect(got("juiz_dois")).toEqual(["juiz_dois", CR, "AgentSpec"]); // dois juízes sem campo tipo: o juiz de código (pedido sem `Judge type`) fica com a 1ª entrada (F8a-3)
  expect(got("juiz_sem")).toEqual(["juiz_sem", null, null]);
  // a fonte é o registro: a linha do medidor, não o transcript da sessão
  const fonte = JSON.parse((db.raw.prepare("SELECT fontes FROM run WHERE external_id = 'fol'").get() as any).fontes).especialista;
  expect([fonte.fonte, String(fonte.path).endsWith("factory/runs.jsonl"), fonte.line]).toEqual(["3", true, 1]);
  db.close();
});
