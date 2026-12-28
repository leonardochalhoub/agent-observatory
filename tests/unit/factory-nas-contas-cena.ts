// F243 factory-nas-contas: cena inventada das contas por factory (Factory Aurora, Horta e Padaria). Relógio fixo; nada real.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { vi } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { tmp } from "./helpers";

export const AGORA = new Date("2026-12-22T22:00:00.000Z"); // terça, 19h em São Paulo
/** Instante de `n` minutos antes de AGORA, em texto ISO (como o banco guarda). */
export const min = (n: number): string => new Date(AGORA.getTime() - n * 60_000).toISOString();
export const SEM = "sem-factory";

export const YAML = `- { id: aurora, nome: Factory Aurora, resumo: a, repos: [aurora-app] }
- { id: horta, nome: Factory Horta, resumo: h, repos: [horta-app] }
- { id: padaria, nome: Factory Padaria, resumo: p, repos: [padaria-site] }
`;

/** Banco novo; OBS_DB e OBS_FACTORIES apontam para ele. `yaml` null: sem factories.yaml. Quem chama faz unstubAllEnvs. */
export function prepara(yaml: string | null = YAML): Db {
  const dir = tmp();
  const banco = join(dir, "obs.db");
  if (yaml !== null) writeFileSync(join(dir, "factories.yaml"), yaml);
  vi.stubEnv("OBS_DB", banco);
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", dir);
  return openDb(banco);
}

/** Execução Claude com um uso de 1000 tokens entrada: `ini` e `fim` são minutos antes de AGORA. */
export function execucao(db: Db, id: number, cwd: string, ini: number, fim: number, modelo = "claude-sonnet-5-5"): void {
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, project, cwd, started_at, ended_at, outcome, mtime, task_id) VALUES (?, ?, 'claude-code', 'main', NULL, '', ?, ?, ?, 'done', ?, NULL)")
    .run(id, `r${id}`, cwd, min(ini), min(fim), AGORA.getTime());
  db.raw.prepare(`INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins)
    VALUES ('claude-code', ?, ?, ?, 'anthropic', ?, 1000, 10, 0, 0, 0, 'fake.jsonl', 1, ?, '{}')`).run(`m${id}`, id, min(ini), modelo, min(ini));
}

/** Supervisor da fábrica com a primeira linha de gate (`aceita`) da tarefa `tarefa`. Sem uso: não entra no custo. */
export function supervisor(db: Db, id: number, cwd: string, tarefa: string, aceita: boolean, ini: number): void {
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, project, cwd, started_at, ended_at, outcome, mtime, task_id) VALUES (?, ?, 'fabrica', 'main', 'supervisor', '', ?, ?, ?, 'done', ?, ?)")
    .run(id, `s${id}`, cwd, min(ini), min(ini - 10), AGORA.getTime(), tarefa);
  db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'gate', 'run', ?, 'fake.jsonl', 1, ?, ?)")
    .run(id, min(ini - 10), JSON.stringify({ accepted: aceita }), min(ini - 10), `g${id}`);
}

/** As quatro execuções de base: aurora 1; horta 2 (r2 de 60 min e r3 de 10 min); sem factory 1 (com modelo sem preço). */
export function cenaBase(db: Db): void {
  execucao(db, 1, "/home/fake/orca/workspaces/aurora-app/canteiro", 120, 100);
  execucao(db, 2, "/home/fake/orca/workspaces/horta-app/canteiro", 120, 60);
  execucao(db, 3, "/home/fake/orca/workspaces/horta-app/canteiro", 50, 40);
  execucao(db, 4, "/home/fake/avulsa", 30, 20, "modelo-sem-preco");
}

/** Os dois supervisores do aceite: horta aceita de primeira; aurora não. */
export function cenaAceite(db: Db): void {
  supervisor(db, 5, "/home/fake/orca/workspaces/horta-app/canteiro", "T-1", true, 300);
  supervisor(db, 6, "/home/fake/orca/workspaces/aurora-app/canteiro", "T-2", false, 200);
}
