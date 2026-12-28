// F12b repos-da-fabrica: além do `factory_repos` do config, a ingestão descobre sozinha os repositórios com
// `factory/runs.jsonl`: os do `orca repo list` e os que as sessões de supervisor Claude já conhecidas usam (git comum do
// worktree). Repositório sem runs.jsonl, pasta sem git e caminho que não existe são ignorados sem erro; repositório já
// configurado não entra duas vezes. Fixtures sintéticas, nenhum caminho fixo.
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd, stdio: "pipe" });
const at = (s: number) => new Date(Date.UTC(2026, 11, 31, 23, 0, 0) + s * 1000).toISOString();

/** Repositório git com um commit; `com` cria `factory/runs.jsonl` com uma folha `task`. */
function repo(dir: string, name: string, task: string | null) {
  const root = join(dir, name);
  mkdirSync(join(root, "factory"), { recursive: true });
  writeFileSync(join(root, "README"), name);
  if (task) writeFileSync(join(root, "factory", "runs.jsonl"), JSON.stringify({ task_id: task, started_at: at(0), ts: at(60), state: "DONE" }) + "\n");
  git(root, "init", "-q");
  git(root, "add", "-A");
  git(root, "commit", "-qm", "i");
  return realpathSync(root);
}
const worktree = (root: string, name: string) => {
  const path = `${root}-${name}`;
  git(root, "worktree", "add", "-q", path, "-b", name);
  return path;
};
const session = (name: string, cwd: string) => [{ ...userRow(name, at(0), "vai"), cwd }, { ...asstRow(name, at(10), `${name}-a`, "claude-sonnet-5-5", 1, 1), cwd }];

test("a ingestão descobre os repositórios com runs.jsonl pelo Orca e pelos worktrees dos supervisores, sem duplicar nem falhar", async () => {
  const dir = tmp();
  const viaOrca = repo(dir, "via-orca", "T-20261231-via-orca");
  const viaSessao = repo(dir, "via-sessao", "T-20261231-via-sessao");
  const configurado = repo(dir, "configurado", "T-20261231-configurado");
  const semRuns = repo(dir, "sem-runs", null);
  const semGit = join(dir, "sem-git");
  mkdirSync(semGit);

  // o Orca responde igual a qualquer subcomando; só `repos` importa para a descoberta
  const bin = join(dir, "orca-falso");
  const repos = [viaOrca, semRuns, join(dir, "nao-existe")].map((path) => ({ path }));
  writeFileSync(bin, `#!/bin/sh\necho '${JSON.stringify({ ok: true, result: { repos, bots: [], worktrees: [], chats: [] } })}'\n`);
  chmodSync(bin, 0o755);

  writeLines(join(dir, "claude", "p", "supA.jsonl"), session("supA", worktree(viaSessao, "wa")));
  writeLines(join(dir, "claude", "p", "supB.jsonl"), session("supB", worktree(configurado, "wb")));
  writeLines(join(dir, "claude", "p", "supC.jsonl"), session("supC", semGit));
  writeLines(join(dir, "claude", "p", "supD.jsonl"), session("supD", join(dir, "pasta-que-nao-existe")));

  // 1º ciclo conhece as sessões; o 2º lê os repositórios achados por elas (a descoberta usa o banco do ciclo anterior)
  const { db, cfg } = await ingest(config(dir, { factory_repos: [configurado], orca_bin: bin }));
  const { ingestAll } = await import("../../src/server/ingest");
  const report = await ingestAll(db, cfg);
  expect(report).toBeTruthy();

  const folhas = (db.raw.prepare("SELECT task_id, count(*) AS n FROM run WHERE source = 'fabrica' AND role = 'supervisor' GROUP BY task_id ORDER BY task_id").all() as any[]).map((r) => [r.task_id, r.n]);
  expect(folhas).toEqual([
    ["T-20261231-configurado", 1], // configurado e também achado pelo worktree da sessão: uma vez só
    ["T-20261231-via-orca", 1],
    ["T-20261231-via-sessao", 1],
  ]);
  expect(db.raw.prepare("SELECT value FROM meta WHERE key = 'orca_error_since'").get()).toBeUndefined();
  db.close();
});
