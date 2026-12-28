import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { expected, fixtures, npmRun, reconcile, REPO, tmp } from "./helpers";

function replace(file: string, from: string, to: string) {
  const s = readFileSync(file, "utf8");
  expect(s).toContain(from);
  writeFileSync(file, s.replace(from, to));
}

/** Banco novo, ingerido por `npm run ingest`; a reconciliação compara o banco como está. */
function prepare(extra: Record<string, string> = {}) {
  const fx = fixtures();
  const env = { OBS_CONFIG: fx.configPath, OBS_DB: join(tmp(), "obs.db"), ...extra };
  npmRun("ingest", env);
  return { fx, env };
}

describe("mutação", () => {
  test("E-MUT preço, token e aresta alterados são acusados pela reconciliação", () => {
    // controle: sem mutação não há diferença (senão acusar não provaria nada)
    const token = prepare();
    const clean = reconcile(token.env);
    expect(clean.diffs).toEqual([]);
    expect(clean.ok).toBe(true);

    // token: a fonte muda depois da ingestão
    replace(join(token.fx.dir, "claude", "f-solo", "solo-main.jsonl"), '"output_tokens":400', '"output_tokens":407');
    const t = reconcile(token.env);
    expect(t.ok).toBe(false);
    const out = t.diffs.find((d) => d.externalId === "solo-main" && /output/.test(d.field));
    expect(out, JSON.stringify(t.diffs)).toBeTruthy();
    expect([out.app, out.oracle]).toEqual([expected.sessions["solo-main"].tokens.output, expected.sessions["solo-main"].tokens.output + 7]);

    // preço: o app usa uma tabela alterada; o oráculo tem a própria
    const prices = JSON.parse(readFileSync(join(REPO, "config", "prices.json"), "utf8"));
    for (const r of prices.rows) if (r.model === "claude-sonnet-5-5") r.input = 3;
    const mutated = join(tmp(), "prices.json");
    writeFileSync(mutated, JSON.stringify(prices));
    const p = reconcile(prepare({ OBS_PRICES: mutated }).env);
    expect(p.ok).toBe(false);
    const usd = p.diffs.find((d) => d.externalId === "solo-main" && d.field === "nanoUsd");
    expect(usd, JSON.stringify(p.diffs)).toBeTruthy();
    expect([usd.app, usd.oracle]).toEqual([expected.sessions["solo-main"].nanoUsd + 100_000, expected.sessions["solo-main"].nanoUsd]);

    // aresta: some a prova de que a sessão Claude criou a Codex. O reconcile.py não lista arestas:
    // o scripts/reconcile.ts precisa rederivá-las da fonte e comparar com o banco (field contém "edge").
    const edge = prepare();
    replace(join(edge.fx.dir, "claude", "f-codex", "codex-caller.jsonl"), "session id: codex-child", "sem identificador");
    const e = reconcile(edge.env);
    expect(e.ok).toBe(false);
    expect(e.diffs.some((d) => ["codex-caller", "codex-child"].includes(d.externalId) && /edge/i.test(d.field)), JSON.stringify(e.diffs)).toBe(true);
  }, 600_000);
});
