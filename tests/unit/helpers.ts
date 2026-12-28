// Apoio comum: só usa as interfaces do CONTRACT e as tabelas/colunas do DESIGN.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, expect, vi } from "vitest";
import { loadConfig } from "../../src/server/config";
import { openDb } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import { listRuns, runTree } from "../../src/server/metrics";
import expectedJson from "../fixtures/expected.json";
import { makeFixtures } from "../fixtures/make";

export const expected = expectedJson as any;
export const REPO = fileURLToPath(new URL("../../", import.meta.url));
export const TASK = "T-20261212-fake-task";
export const TOKEN_KEYS = ["input", "output", "cacheWriteShort", "cacheWriteLong", "cacheRead", "total"] as const;

// ingestão e servidor levam mais que os 5 s padrão
vi.setConfig({ testTimeout: 60_000, hookTimeout: 120_000 });

const temps: string[] = [];
export function tmp(): string {
  const d = mkdtempSync(join(tmpdir(), "obs-eval-"));
  temps.push(d);
  return d;
}
afterAll(() => {
  for (const d of temps.splice(0)) rmSync(d, { recursive: true, force: true });
});

export const fixtures = () => makeFixtures(join(tmp(), "fx"));

/** Config mínima para árvores próprias do teste (sem Codex, Fábrica nem Orca, salvo override). */
export function config(dir: string, over: Record<string, unknown> = {}): string {
  const path = join(dir, "observatory.json");
  mkdirSync(join(dir, "claude"), { recursive: true });
  writeFileSync(path, JSON.stringify({
    port: 4317, claude_projects: join(dir, "claude"), codex_roots: [], factory_repos: [], orca_bin: null, orca_dados: null,
    default_project_filter: ["*"], timezone: "America/Sao_Paulo", max_body_bytes: 32768, billing_override: {}, nascimentos: null, ...over,
  }));
  return path;
}

export function writeLines(path: string, rows: unknown[]) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, rows.map((r) => JSON.stringify(r) + "\n").join(""));
}

export const userRow = (session: string, ts: string | null, text: string, n = 0): any => ({
  type: "user", uuid: `${session}-u${n}`, sessionId: session, cwd: "/home/fake/p", gitBranch: "main",
  ...(ts ? { timestamp: ts } : {}), message: { role: "user", content: text },
});

export const asstRow = (session: string, ts: string | null, id: string, model: string, input: number, output: number): any => ({
  type: "assistant", uuid: `${session}-${id}`, sessionId: session, cwd: "/home/fake/p", gitBranch: "main",
  ...(ts ? { timestamp: ts } : {}),
  message: {
    id, type: "message", role: "assistant", model, content: [{ type: "text", text: `ok ${id}` }],
    usage: { input_tokens: input, output_tokens: output, cache_creation_input_tokens: 0, cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 0 }, cache_read_input_tokens: 0 },
  },
});

export async function ingest(configPath: string, dbPath = join(tmp(), "obs.db")) {
  const db = openDb(dbPath);
  const cfg = loadConfig(configPath);
  const report: any = await ingestAll(db, cfg);
  return { db, cfg, report, dbPath };
}

export const tableCounts = (db: any): Record<string, number> =>
  Object.fromEntries(
    (db.raw.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as any[])
      .map((t) => [t.name, Number((db.raw.prepare(`SELECT count(*) AS n FROM "${t.name}"`).get() as any).n)]));

export const count = (db: any, table: string): number => Number((db.raw.prepare(`SELECT count(*) AS n FROM "${table}"`).get() as any).n);

/** Todas as execuções alcançáveis: a lista e os nós das árvores de cada uma. */
export function allRuns(db: any): Map<string, any> {
  const map = new Map<string, any>();
  for (const r of listRuns(db) as any[]) {
    map.set(r.externalId, r);
    for (const n of (runTree(db, r.id) as any).nodes) if (!map.has(n.externalId)) map.set(n.externalId, n);
  }
  return map;
}

export function runOf(db: any, externalId: string): any {
  const r = allRuns(db).get(externalId);
  expect(r, `execução ${externalId}`).toBeTruthy();
  return r;
}

export function treeOf(db: any, externalId: string): any {
  return runTree(db, runOf(db, externalId).id);
}

export function nodeOf(db: any, externalId: string): any {
  const id = runOf(db, externalId).id;
  return (runTree(db, id) as any).nodes.find((n: any) => n.id === id);
}

export const ms = (s: string | null) => (s === null ? null : Date.parse(s));

/** Compara um Metric com o formato do expected.json. */
export function expectMetric(got: any, want: any, label: string) {
  expect(got, label).toBeTruthy();
  if ("calls" in want) expect(got.calls, `${label}.calls`).toBe(want.calls);
  for (const k of TOKEN_KEYS) if (want.tokens && k in want.tokens) expect(got.tokens[k], `${label}.tokens.${k}`).toBe(want.tokens[k]);
  if ("nanoUsd" in want) expect(got.nanoUsd, `${label}.nanoUsd`).toBe(want.nanoUsd);
  if ("missing" in want) expect(got.missing, `${label}.missing`).toBe(want.missing);
  if (want.startedAt !== undefined) expect(ms(got.startedAt), `${label}.startedAt`).toBe(ms(want.startedAt));
  if (want.endedAt !== undefined) expect(ms(got.endedAt), `${label}.endedAt`).toBe(ms(want.endedAt));
}

/** Soma Metrics como o painel deve somar: ausência continua null. Não soma instantes: não compare startedAt/endedAt. */
export function sumMetrics(list: any[]) {
  const add = (xs: (number | null)[]) => (xs.every((x) => x === null) ? null : xs.reduce<number>((a, x) => a + (x ?? 0), 0));
  return {
    calls: list.reduce((a, m) => a + m.calls, 0),
    missing: list.reduce((a, m) => a + m.missing, 0),
    nanoUsd: add(list.map((m) => m.nanoUsd)),
    tokens: Object.fromEntries(TOKEN_KEYS.map((k) => [k, add(list.map((m) => m.tokens[k]))])),
  };
}

export function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

export const dbBytes = (dbPath: string): string =>
  ["", "-wal", "-shm"].map((s) => dbPath + s).filter((p) => existsSync(p)).map((p) => readFileSync(p).toString("utf8")).join("\n");

export function npmRun(script: string, env: Record<string, string>) {
  const r = spawnSync("npm", ["run", script], { cwd: REPO, encoding: "utf8", env: { ...process.env, ...env }, timeout: 90_000 });
  return `${r.stdout}\n${r.stderr}`;
}

/**
 * Roda `npm run reconcile` e lê o relatório em OBS_REPORT: { ok, diffs, external, checked }.
 * checked (emenda do supervisor) = TODAS as comparações externas, { externalId, source, app, reference, diff = |app - reference| };
 * external = só as divergentes.
 */
export function reconcile(env: Record<string, string>): { ok: boolean; diffs: any[]; external: any[]; checked: any[] } {
  const report = join(tmp(), "reconcile.json");
  const out = npmRun("reconcile", { ...env, OBS_REPORT: report });
  expect(existsSync(report), out).toBe(true);
  return JSON.parse(readFileSync(report, "utf8"));
}
