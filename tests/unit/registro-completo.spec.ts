// F13a registro-completo: o painel lê o registro inteiro de cada Fábrica. (1) A hora do fim vem de `ended_at` quando a linha
// não traz `ts` (o folha.py mudou o nome do campo em 15/12). (2) O clone principal pode estar num branch atrasado ou sem o
// registro: valem também os registros dos worktrees do mesmo repositório, sem repetir folha nem mudar o projeto.
// Repositórios e linhas sintéticos.
import { execFileSync } from "node:child_process";
import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { openDb } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import { asstRow, config, ingest, reconcile, tmp, userRow, writeLines } from "./helpers";

afterEach(() => void vi.restoreAllMocks());

const at = (min: number) => new Date(Date.UTC(2026, 11, 22, 12, min)).toISOString();
const linha = (task: string, min: number, extra: object = {}) => ({ task_id: `T-20261222-${task}`, started_at: at(min), ended_at: at(min + 5), executor: "claude", judge: "codex", verify: "pass", accepted: true, state: "SETTLED", ...extra });
const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd, stdio: "pipe" });
const registro = (pasta: string, linhas: object[]) => writeLines(join(pasta, "factory", "runs.jsonl"), linhas);

/** Repositório git com um commit e sem registro no clone principal. */
function repo(dir: string, nome: string): string {
  const raiz = join(dir, nome);
  mkdirSync(raiz, { recursive: true });
  writeFileSync(join(raiz, "README"), nome);
  git(raiz, "init", "-q");
  git(raiz, "add", "-A");
  git(raiz, "commit", "-qm", "i");
  return realpathSync(raiz);
}
const worktree = (raiz: string, pasta: string): string => {
  git(raiz, "worktree", "add", "-q", pasta, "-b", basename(pasta));
  return realpathSync(pasta);
};
/** Uma sessão Claude na pasta: é por ela que a ingestão acha o repositório. */
const sessao = (dir: string, nome: string, cwd: string) =>
  writeLines(join(dir, "claude", "p", `${nome}.jsonl`), [{ ...userRow(nome, at(0), "vai"), cwd }, { ...asstRow(nome, at(1), `${nome}-a`, "claude-sonnet-5-5", 1, 1), cwd }]);

/** Por folha: projeto, quantas linhas de supervisor, tentativas, eventos de resultado e vereditos. */
const folhas = (db: any) =>
  (db.raw.prepare(`SELECT s.task_id AS t, s.project AS p, count(*) AS n,
      (SELECT count(*) FROM run e WHERE e.source = 'fabrica' AND e.role = 'executor' AND e.task_id = s.task_id) AS x,
      (SELECT count(*) FROM event g JOIN run r ON r.id = g.run_id WHERE r.source = 'fabrica' AND r.task_id = s.task_id AND g.name = 'run') AS g,
      (SELECT count(*) FROM decision d WHERE d.task_id = s.task_id) AS d
    FROM run s WHERE s.source = 'fabrica' AND s.role = 'supervisor' GROUP BY s.task_id, s.project ORDER BY s.task_id, s.project`).all() as any[]).map((r) => [r.t.slice(11), r.p, r.n, r.x, r.g, r.d]);
const horas = (db: any, folha: string) => {
  const um = (sql: string) => (db.raw.prepare(sql).get(`T-20261222-${folha}`) as any)?.v;
  return [
    um("SELECT ended_at AS v FROM run WHERE source = 'fabrica' AND role = 'supervisor' AND task_id = ?"),
    um("SELECT g.ts AS v FROM event g JOIN run r ON r.id = g.run_id WHERE g.name = 'run' AND r.task_id = ?"),
    um("SELECT ts AS v FROM decision WHERE task_id = ?"),
  ];
};

test("RC-1 a hora do fim vem de ended_at quando falta ts; com os dois, vale ts", async () => {
  const dir = tmp();
  registro(join(dir, "proj"), [linha("nova", 0), linha("antiga", 10, { ts: at(16) })]);
  const { db } = await ingest(config(dir, { factory_repos: [join(dir, "proj")] }));
  expect(horas(db, "nova")).toEqual([at(5), at(5), at(5)]);
  expect(horas(db, "antiga")).toEqual([at(16), at(16), at(16)]);
  db.close();
});

test("RC-2 banco da versão 6: as horas que faltavam entram, e nada se repete", async () => {
  const dir = tmp();
  registro(join(dir, "proj"), [linha("um", 0), linha("um", 10), linha("dois", 20)]);
  const { db, cfg, dbPath } = await ingest(config(dir, { factory_repos: [join(dir, "proj")] }));
  const antes = folhas(db);
  // o banco como a versão 6 o deixava: sem a hora do fim, e o veredito com `null` na chave
  for (const t of [at(5), at(15), at(25)]) db.raw.prepare("UPDATE decision SET key = replace(key, ?, 'null'), ts = NULL WHERE ts = ?").run(t, t);
  db.raw.exec("UPDATE event SET ts = NULL WHERE name = 'run'; UPDATE run SET ended_at = NULL, end_path = NULL, end_line = NULL WHERE source = 'fabrica'; PRAGMA user_version = 6");
  db.close();
  const novo = openDb(dbPath);
  await ingestAll(novo, cfg);
  expect(folhas(novo)).toEqual(antes);
  expect(horas(novo, "dois")).toEqual([at(25), at(25), at(25)]);
  expect((novo.raw.prepare("SELECT count(*) AS n FROM event WHERE name = 'run' AND ts IS NULL").get() as any).n).toBe(0);
  expect((novo.raw.prepare("SELECT count(*) AS n FROM decision WHERE ts IS NULL").get() as any).n).toBe(0);
  novo.close();
});

test("RC-3 clone principal sem registro: valem os dos worktrees, cada folha uma vez, no projeto do repositório", async () => {
  const dir = tmp();
  const raiz = repo(dir, "escola");
  const [a, b] = [worktree(raiz, join(dir, "w", "azul")), worktree(raiz, join(dir, "w", "verde"))];
  const comum = [linha("um", 0), linha("dois", 10)];
  registro(a, [...comum, linha("so-azul", 20)]);
  registro(b, [...comum, linha("so-verde", 30)]);
  sessao(dir, "sup", b);
  const { db, cfg } = await ingest(config(dir));
  await ingestAll(db, cfg);
  expect(folhas(db)).toEqual([["dois", "escola", 1, 1, 1, 1], ["so-azul", "escola", 1, 1, 1, 1], ["so-verde", "escola", 1, 1, 1, 1], ["um", "escola", 1, 1, 1, 1]]);
  db.close();
});

test("RC-4 repositório configurado com o clone atrasado: as linhas novas do worktree entram no mesmo projeto", async () => {
  const dir = tmp();
  const raiz = repo(dir, "caixa");
  registro(raiz, [linha("um", 0)]);
  registro(worktree(raiz, join(dir, "w", "novo")), [linha("um", 0), linha("dois", 10)]);
  const cfg = config(dir, { factory_repos: [raiz] });
  const { db, dbPath } = await ingest(cfg);
  expect(folhas(db)).toEqual([["dois", "caixa", 1, 1, 1, 1], ["um", "caixa", 1, 1, 1, 1]]);
  // a conferência independente lê os mesmos registros
  expect(reconcile({ OBS_CONFIG: cfg, OBS_DB: dbPath }).diffs).toEqual([]);
  // a mesma pasta de repositório nas duas: a busca por folha depende disso
  expect((db.raw.prepare("SELECT DISTINCT cwd FROM run WHERE source = 'fabrica'").all() as any[]).map((r) => r.cwd)).toEqual([raiz]);
  db.close();
});

test("RC-5 configurado que já é worktree, ou cópia sem git do próprio painel: representa o repositório, sem repetir", async () => {
  const dir = tmp();
  const outro = repo(dir, "mirante");
  const [fixo, irmao] = [worktree(outro, join(dir, "w", "fixo")), worktree(outro, join(dir, "w", "irmao"))];
  registro(fixo, [linha("m-um", 0)]);
  registro(irmao, [linha("m-um", 0), linha("m-dois", 5)]);
  // a prévia do painel é uma cópia sem git, na pasta onde o processo roda
  const copia = join(realpathSync(dir), "previa");
  registro(copia, [linha("p-um", 10)]);
  const painel = repo(dir, "agent-observatory");
  registro(worktree(painel, join(dir, "w", "v1")), [linha("p-um", 10), linha("p-dois", 20)]);
  sessao(dir, "sup-m", irmao);
  sessao(dir, "sup-p", painel);
  vi.spyOn(process, "cwd").mockReturnValue(copia);
  const { db, cfg } = await ingest(config(dir, { factory_repos: [copia, fixo] }));
  await ingestAll(db, cfg);
  expect(folhas(db)).toEqual([["m-dois", "fixo", 1, 1, 1, 1], ["m-um", "fixo", 1, 1, 1, 1], ["p-dois", "agent-observatory", 1, 1, 1, 1], ["p-um", "agent-observatory", 1, 1, 1, 1]]);
  db.close();
});

test("RC-6 cópia nova do registro não conta como novidade, e a pasta de um executor nem é lida", async () => {
  const dir = tmp();
  const raiz = repo(dir, "caixa");
  registro(raiz, [linha("um", 0), linha("dois", 10)]);
  const { db, cfg } = await ingest(config(dir, { factory_repos: [raiz] }));
  registro(worktree(raiz, join(dir, "w", "copia")), [linha("um", 0), linha("dois", 10)]);
  registro(worktree(raiz, join(dir, "w", "cvg-wt-AbC123")), [linha("do-executor", 20)]);
  const r = await ingestAll(db, cfg);
  expect([r.runIds, r.inserted]).toEqual([[], 0]);
  expect(folhas(db).map((f) => f[0])).toEqual(["dois", "um"]);
  db.close();
});
