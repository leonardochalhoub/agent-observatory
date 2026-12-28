// F12 ligar-executores: executor `cvg-wt-*` liga ao supervisor (1) pelo registro novo do runs.jsonl, (2) no histórico pela folha
// casada com o runs.jsonl do repositório e a janela de tempo, (3) pelas provas da F8a. Uma prova só: duas que discordam não ligam.
// Fixtures sintéticas no formato real, sem texto de mensagem real.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { derive } from "../../src/server/derive";
import { listRuns } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 31, 23, 0, 0) + s * 1000).toISOString();
const wt = (n: string) => `/tmp/x/cvg-wt-${n}`;
const branch = (slug: string) => `loop/T-20261231-${slug}-1`;

/** Sessão do executor: começa em off+100 s e termina em off+110 s (cada caso tem a sua janela). */
const executor = (name: string, slug: string, off: number) => [
  { ...userRow(name, at(off + 100), "implemente"), cwd: wt(name), gitBranch: branch(slug) },
  { ...asstRow(name, at(off + 110), `${name}-a`, "claude-haiku-5-5", 1, 1), cwd: wt(name), gitBranch: branch(slug) },
];
/** Sessão de supervisor numa pasta (cwd), do segundo `from` ao `to`. */
const supervisor = (name: string, cwd: string, from: number, to: number) => [
  { ...userRow(name, at(from), "vai"), cwd }, { ...asstRow(name, at(to), `${name}-a`, "claude-sonnet-5-5", 1, 1), cwd },
];
/** Resultado de ferramenta da sessão `session` que cita `texto`, chamada em `called` e devolvida em `returned`. */
const tool = (session: string, ref: string, called: number, returned: number, texto: string) => [
  { ...asstRow(session, at(called), ref, "claude-x", 1, 1), message: { id: ref, model: "claude-x", content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: "x" } }] } },
  { ...userRow(session, at(returned), "", 1), uuid: `${ref}-r`, message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: texto }] } },
];

test("executor liga pelo registro, pela folha com janela ou pelas provas da F8a; discordância e dúvida não ligam", async () => {
  const dir = tmp();
  const repo = join(dir, "proj"), repo2 = join(dir, "proj2");
  for (const r of [repo, repo2]) mkdirSync(join(r, "factory"), { recursive: true });
  const ws = (p: string, w: string) => `${dir}/orca/workspaces/${p}/${w}`;
  const sessions = new Map<string, any[]>();
  const add = (name: string, rows: any[]) => sessions.set(name, [...(sessions.get(name) ?? []), ...rows]);

  // um caso por janela de 1000 s: o supervisor de um não cobre o executor de outro
  const NOMES = ["reg_ok", "reg_pasta", "reg_dois", "reg_fantasma", "his_ok", "his_dois", "his_fora", "igual", "difere", "solto"];
  const off = (n: string) => NOMES.indexOf(n) * 1000;
  for (const n of NOMES) add(n, executor(n, n.replace("_", ""), off(n)));
  // registro: o supervisor existe, mas a janela dele não cobre os executores (só o registro liga)
  add("supR", supervisor("supR", ws("proj", "w0"), 0, 50));
  add("supR2", supervisor("supR2", ws("proj", "w1"), 0, 50));
  // histórico: um candidato (supH), dois candidatos (supJ1, supJ2), fora da janela (supF)
  add("supH", supervisor("supH", ws("proj", "wh"), off("his_ok"), off("his_ok") + 500));
  add("supJ1", supervisor("supJ1", ws("proj2", "wa"), off("his_dois"), off("his_dois") + 500));
  add("supJ2", supervisor("supJ2", ws("proj2", "wb"), off("his_dois"), off("his_dois") + 500));
  add("supF", supervisor("supF", ws("proj", "wf"), off("his_fora"), off("his_fora") + 90));
  // histórico x F8a: concordam (supI), discordam (supD pela folha, supOutra pela prova da pasta)
  add("supI", supervisor("supI", ws("proj", "wi"), off("igual"), off("igual") + 500));
  add("supD", supervisor("supD", ws("proj", "wd"), off("difere"), off("difere") + 500));
  add("supOutra", supervisor("supOutra", `${dir}/outro/lugar`, off("difere"), off("difere") + 500));
  add("supI", tool("supI", "ti", off("igual") + 50, off("igual") + 130, `path=${wt("igual")}/a`));
  add("supOutra", tool("supOutra", "td", off("difere") + 50, off("difere") + 130, `path=${wt("difere")}/a`));
  for (const [name, rows] of sessions) writeLines(join(dir, "claude", "p", `${name}.jsonl`), rows);

  const linha = (task: string, extra: object, i: number) => JSON.stringify({ task_id: `T-20261231-${task}`, started_at: at(i), ts: at(i + 400), state: "DONE", ...extra }) + "\n";
  writeFileSync(join(repo, "factory", "runs.jsonl"), [
    linha("regok-1", { supervisor_sessao: { claude: "supR" }, executores: [{ pasta: wt("reg_ok"), sessao: "reg_ok", modelo: "claude-haiku-5-5" }] }, 0),
    linha("regpasta-1", { supervisor_sessao: { claude: "supR" }, executores: [{ pasta: wt("reg_pasta"), sessao: null }] }, 1),
    linha("regdois-1", { supervisor_sessao: { claude: "supR" }, executores: [{ pasta: wt("reg_dois"), sessao: "reg_dois" }] }, 2),
    linha("regdois-2", { supervisor_sessao: { claude: "supR2" }, executores: [{ pasta: wt("reg_dois"), sessao: "reg_dois" }] }, 3),
    linha("regfantasma-1", { supervisor_sessao: { claude: "nao_existe" }, executores: [{ pasta: wt("reg_fantasma"), sessao: "reg_fantasma" }] }, 4),
    linha("hisok", {}, 5), linha("hisfora", {}, 6), linha("igual", {}, 7), linha("difere", {}, 8),
  ].join(""));
  writeFileSync(join(repo2, "factory", "runs.jsonl"), linha("hisdois", {}, 9));
  const path = config(dir, { factory_repos: [repo, repo2] });
  const { db } = await ingest(path);
  derive(db, loadConfig(path), null); // reler não duplica

  const byExt = new Map(listRuns(db).map((r) => [r.externalId, r]));
  const id = (ext: string) => (db.raw.prepare("SELECT id FROM run WHERE external_id = ?").get(ext) as any).id as number;
  const into = (ext: string) => (db.raw.prepare("SELECT from_id, kind, origin, inferred FROM edge WHERE to_id = ? AND origin = 'loop'").all(id(ext)) as any[]).map((e) => [e.from_id, e.kind, !!e.inferred]);
  const CASES: Record<string, [string, boolean] | undefined> = {
    reg_ok: ["supR", false], reg_pasta: ["supR", false], reg_dois: undefined, reg_fantasma: undefined,
    his_ok: ["supH", true], his_dois: undefined, his_fora: undefined,
    igual: ["supI", false], difere: undefined, solto: undefined,
  };
  for (const [name, esperado] of Object.entries(CASES)) expect([name, into(name)]).toEqual([name, esperado ? [[id(esperado[0]), "spawn", esperado[1]]] : []]);
  expect(byExt.get("reg_ok")!.child).toBe(true); // ligado sai da lista
  expect(byExt.get("solto")!.child).toBe(false); // sem prova continua solto
  db.close();
});

test("o repositório real do supervisor substitui 'cópia temporária' no executor ligado", async () => {
  const dir = tmp();
  const repo = join(dir, "proj");
  mkdirSync(join(repo, "factory"), { recursive: true });
  writeLines(join(dir, "claude", "p", "sup.jsonl"), supervisor("sup", `${dir}/orca/workspaces/proj/w0`, 0, 500));
  writeLines(join(dir, "claude", "-tmp-x-cvg-wt-ex", "ex.jsonl"), executor("ex", "ex", 0));
  writeLines(join(dir, "claude", "-tmp-x-cvg-wt-livre", "livre.jsonl"), executor("livre", "livre", 0));
  writeFileSync(join(repo, "factory", "runs.jsonl"), JSON.stringify({ task_id: "T-20261231-ex-1", started_at: at(0), ts: at(400), supervisor_sessao: { claude: "sup" }, executores: [{ pasta: wt("ex"), sessao: "ex" }] }) + "\n");
  const path = config(dir, { factory_repos: [repo] });
  const { db } = await ingest(path);
  derive(db, loadConfig(path), null);
  const id = (ext: string) => (db.raw.prepare("SELECT id FROM run WHERE external_id = ?").get(ext) as any).id as number;
  const repoDe = (ext: string) => listRuns(db, { page: { id: id(ext), limit: 1, offset: 0, q: "" } as any }).runs[0]?.repo;
  expect(repoDe("ex")).toBe("proj");
  expect(repoDe("livre")).toBe("cópia temporária");
  db.close();
});
