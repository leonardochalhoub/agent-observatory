// F12b supervisor-da-fabrica-absorvido: a linha `fabrica_role` (nó sintético do runs.jsonl) não é raiz da lista de Execuções:
// com a sessão real do supervisor ligada pelo comando do loop, quem aparece é a sessão (a linha duplicava o supervisor);
// sem sessão, a linha também sai da lista e só abre por id, no detalhe. A contagem `all` sai igual na lista e no detalhe.
// Fixtures sintéticas no formato real, sem texto de mensagem real.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { listRuns } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 31, 23, 0, 0) + s * 1000).toISOString();
const wt = (n: string) => `/tmp/x/cvg-wt-${n}`;

test("a linha fabrica_role sai da lista de Execuções, com ou sem sessão real; o detalhe por id segue abrindo", async () => {
  const dir = tmp();
  const repo = join(dir, "proj");
  mkdirSync(join(repo, "factory"), { recursive: true });
  const linha = (task: string, i: number) => JSON.stringify({ task_id: task, started_at: at(i), ts: at(i + 400), state: "DONE", agentes: [{ papel: "supervisor", nome: "Teo", especialista: "agentspec:architect:genai-architect" }] }) + "\n";
  // folha A tem a sessão real do supervisor (ligada pelo comando do loop); folha B não tem sessão nenhuma
  writeFileSync(join(repo, "factory", "runs.jsonl"), linha("T-20261231-aaa", 0) + linha("T-20261231-bbb", 1));

  const sup = [{ ...userRow("supA", at(0), "vai"), cwd: `${dir}/orca/workspaces/proj/w0` }, { ...asstRow("supA", at(500), "supA-a", "claude-sonnet-5-5", 1, 1), cwd: `${dir}/orca/workspaces/proj/w0` }];
  const ref = "c1";
  const fundo = "python ~/fabrica/bin/folha.py fundo loop -- cvg loop --issue cvg/tasks/T-20261231-aaa.md --agent claude";
  const chamada = [
    { ...asstRow("supA", at(50), ref, "claude-x", 1, 1), cwd: `${dir}/orca/workspaces/proj/w0`, message: { id: ref, model: "claude-x", content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: fundo } }] } },
    { ...userRow("supA", at(300), "", 1), cwd: `${dir}/orca/workspaces/proj/w0`, uuid: `${ref}-r`, message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: "ok" }] } },
  ];
  writeLines(join(dir, "claude", "p", "supA.jsonl"), [...sup, ...chamada]);
  const ex = [
    { ...userRow("exA", at(100), "implemente"), cwd: wt("exA"), gitBranch: "loop/T-20261231-aaa-1" },
    { ...asstRow("exA", at(110), "exA-a", "claude-haiku-5-5", 1, 1), cwd: wt("exA"), gitBranch: "loop/T-20261231-aaa-1" },
  ];
  writeLines(join(dir, "claude", "-tmp-x-cvg-wt-exA", "exA.jsonl"), ex);

  const { db } = await ingest(config(dir, { factory_repos: [repo] }));
  const id = (ext: string) => (db.raw.prepare("SELECT id FROM run WHERE external_id = ?").get(ext) as any).id as number;
  const pagina = listRuns(db, { page: { limit: 50 } });
  expect(pagina.runs.map((r) => [r.kind, r.externalId]).sort()).toEqual([["main", "supA"]]);
  expect(pagina.runs[0]!.workers).toBe(1); // o executor ligado é worker da sessão real
  expect(pagina.all).toBe(1);

  // sem sessão: a linha da folha B não é raiz, mas abre por id, e a contagem é a mesma da lista
  const b = listRuns(db, { page: { limit: 1, id: id("fabrica:T-20261231-bbb:supervisor") } });
  expect(b.runs.map((r) => [r.kind, r.role, r.taskId])).toEqual([["fabrica_role", "supervisor", "T-20261231-bbb"]]);
  expect(b.all).toBe(pagina.all);
  // as linhas da Fábrica seguem no banco e na lista completa (árvore, FinOps e proveniência procuram por id)
  expect(listRuns(db).filter((r) => r.kind === "fabrica_role").length).toBeGreaterThan(0);
  db.close();
});
