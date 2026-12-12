import { spawnSync } from "node:child_process";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { finops } from "../../src/server/metrics";
import { expected, expectMetric, fixtures, ingest, nodeOf, reconcile, REPO, tmp } from "../unit/helpers";

const SCRIPT = join(REPO, "tests", "oracle", "reconcile.py");
let fx: { configPath: string; dir: string };
let db: any;
let dbPath: string;
let oracle: any;

beforeAll(async () => {
  fx = fixtures();
  ({ db, dbPath } = await ingest(fx.configPath));
  const r = spawnSync("python3", ["-I", SCRIPT, "--config", fx.configPath, "--json"], { encoding: "utf8" });
  expect(r.status, r.stderr).toBe(0);
  oracle = JSON.parse(r.stdout).sessions;
}, 60_000);
afterAll(() => db?.close());

function compare(pick: (project: string) => boolean) {
  const ids = Object.keys(expected.sessions).filter((id) => pick(expected.sessions[id].project));
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ids) {
    expect(oracle[id], id).toEqual(expected.sessions[id]);
    const node = nodeOf(db, id);
    expect(node.project, id).toBe(expected.sessions[id].project);
    const own = node.own;
    expectMetric(own, oracle[id], `app x oráculo ${id}`);
    expectMetric(own, expected.sessions[id], `app x gabarito ${id}`);
  }
}

describe("oráculo", () => {
  test("E-ORACLE diferença zero entre app, reconcile.py e gabarito", () => {
    expect(readFileSync(SCRIPT, "utf8")).not.toMatch(/src\/|from src|import src/);
    compare((p) => ["f-solo", "f-time", "f-bill", "f-bill-api"].includes(p) || p.startsWith("f-tree"));
  }, 30_000);

  test("E-CX-ORACLE Codex: app igual ao reconcile.py; a divergência com o state_5 aparece no relatório", () => {
    compare((p) => p === "f-codex");
    const cfg = { ...JSON.parse(readFileSync(fx.configPath, "utf8")), codex_state: join(fx.dir, expected.codexState.path) };
    const path = join(tmp(), "observatory.json");
    writeFileSync(path, JSON.stringify(cfg));
    const report = reconcile({ OBS_CONFIG: path, OBS_DB: dbPath });
    expect(report.diffs).toEqual([]);
    const state = report.external.filter((x) => x.source === "codex-state");
    const want = expected.codexState.divergent["codex-child"];
    expect(state.map((x) => [x.externalId, x.app, x.reference, x.diff])).toEqual([["codex-child", want.rolloutTotal, want.tokensUsed, 50]]);
    // TODAS as sessões do state_5 foram comparadas, também as que conferem
    const threads = (file: string) => {
      const s = new DatabaseSync(file, { readOnly: true });
      const rows = s.prepare("SELECT id, tokens_used FROM threads ORDER BY id").all() as any[];
      s.close();
      return rows.map((r) => [r.id as string, Number(r.tokens_used)] as const);
    };
    const allChecked = (r: typeof report, rows: ReturnType<typeof threads>) =>
      expect(r.checked.filter((x) => x.source === "codex-state").map((x) => [x.externalId, x.app, x.reference, x.diff]).sort()).toEqual(
        rows.map(([id, used]) => [id, expected.sessions[id].tokens.total, used, Math.abs(expected.sessions[id].tokens.total - used)]));
    const original = threads(cfg.codex_state);
    expect(original.map(([id]) => id)).toEqual(["codex-bad", "codex-child", "codex-dup", "codex-edge", "codex-judge", "codex-legacy", "codex-main"]);
    allChecked(report, original);

    // cópia com todas as linhas alteradas, para os dois lados: reference vem do arquivo (não do app) e diff é o módulo
    const copy = join(tmp(), "state_5.sqlite");
    copyFileSync(cfg.codex_state, copy);
    const s = new DatabaseSync(copy);
    original.forEach(([id, used], i) => s.prepare("UPDATE threads SET tokens_used = ? WHERE id = ?").run(used + (i % 2 ? -7 : 7) * (i + 1), id));
    s.close();
    writeFileSync(path, JSON.stringify({ ...cfg, codex_state: copy }));
    const moved = reconcile({ OBS_CONFIG: path, OBS_DB: dbPath });
    allChecked(moved, threads(copy));
    expect(moved.external.filter((x) => x.source === "codex-state").map((x) => x.externalId).sort()).toEqual(original.map(([id]) => id));
  }, 240_000);

  test("E-COSTSTATE cost-state igual confere; divergente aparece com as duas parcelas sem mudar o total", () => {
    const report = reconcile({ OBS_CONFIG: fx.configPath, OBS_DB: dbPath });
    expect(report.diffs).toEqual([]);
    expect(report.ok).toBe(true);
    // solo-main tem cost-state igual: fica fora de external, mas tem de aparecer em checked
    const cost = report.external.filter((x) => x.source === "cost-state");
    expect(cost.map((x) => x.externalId)).toEqual(["bill-login"]);
    const usd = (v: number) => (v > 1000 ? v / 1e9 : v); // aceita US$ ou nanoUsd
    expect(usd(cost[0].app)).toBeCloseTo(0.012, 9);
    expect(usd(cost[0].reference)).toBeCloseTo(0.013, 9);
    expect(usd(cost[0].diff)).toBeCloseTo(0.001, 9); // EVALS: "as duas parcelas e a diferença"; diff = |app - reference|
    const checked = report.checked.filter((x) => x.source === "cost-state");
    expect(checked.map((x) => x.externalId).sort()).toEqual(["bill-login", "solo-main"]);
    const solo = checked.find((x) => x.externalId === "solo-main");
    expect(usd(solo.app)).toBeCloseTo(0.0417, 9);
    expect(usd(solo.reference)).toBeCloseTo(0.0417, 9);
    expect(usd(solo.diff)).toBeCloseTo(0, 9);
    const r: any = finops(db, { period: "intervalo", from: "2026-12-09", to: "2026-12-09", project: "f-bill", now: new Date(expected.periods.now) });
    const diffs = r.quality.costStateDiffs;
    expect(Array.isArray(diffs) ? diffs.length : diffs).toBe(1);
    expect(nodeOf(db, "bill-login").own.nanoUsd).toBe(expected.sessions["bill-login"].nanoUsd);
    expect(r.total.nanoUsd).toBe(expected.sessions["bill-login"].nanoUsd + expected.sessions["bill-unrecorded"].nanoUsd);
  }, 120_000);
});
