import { appendFileSync, copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { ingestAll } from "../../src/server/ingest";
import { provenance } from "../../src/server/metrics";
import { allRuns, asstRow, config, count, dbBytes, expected, expectMetric, fixtures, ingest, nodeOf, runOf, tableCounts, tmp, userRow, walk, writeLines } from "./helpers";

const T = "2026-12-12T12:00:00.000Z";

/** session_meta, turn_context e um gerador de registro de uso, tirados do rollout codex-child. */
function codexRows() {
  const source = walk(join(fixtures().dir, "codex")).find((f) => f.endsWith("-codex-child.jsonl"))!;
  const [meta, turn, usage] = readFileSync(source, "utf8").split("\n");
  return { meta, turn, record: (id: string) => usage.replace("resp_child", id) };
}

function codexTree(lines: string[]) {
  const dir = tmp();
  const rollout = join(dir, "codex", "rollout-teste.jsonl");
  mkdirSync(join(dir, "codex"), { recursive: true });
  writeFileSync(rollout, lines.join("\n") + "\n");
  return { rollout, cfgPath: config(dir, { codex_roots: [join(dir, "codex")] }) };
}

describe("ingestão", () => {
  test("E-ING-1 ingerir duas vezes e reler do zero não duplica; subagentes presentes", async () => {
    const fx = fixtures();
    const { db, cfg } = await ingest(fx.configPath);
    const first = tableCounts(db);
    await ingestAll(db, cfg);
    expect(tableCounts(db)).toEqual(first);
    db.raw.exec("DELETE FROM cursor");
    const again: any = await ingestAll(db, cfg);
    expect(again.linesRead).toBeGreaterThan(0);
    expect(tableCounts(db)).toEqual(first);
    const runs = allRuns(db);
    for (const id of ["solo-main", "sup-main", "agent-sup-a", "agent-sup-b"]) expect(runs.has(id), id).toBe(true);
    expect(runs.get("agent-sup-a").kind).toBe("subagent");
    // contagem de linhas igual não basta: um UPSERT que soma dobraria os valores
    for (const id of ["solo-main", "sup-main", "agent-sup-a", "agent-sup-b"]) expectMetric(nodeOf(db, id).own, expected.sessions[id], id);
    db.close();
  });

  test("E-ING-2 linha pela metade não vira evento nem erro; completa vira exatamente um", async () => {
    const dir = tmp();
    const cfgPath = config(dir);
    const file = join(dir, "claude", "p", "half.jsonl");
    mkdirSync(join(dir, "claude", "p"), { recursive: true });
    const line = JSON.stringify(userRow("half", T, "pedido pela metade"));
    writeFileSync(file, line.slice(0, 40));
    const { db, cfg } = await ingest(cfgPath);
    expect(count(db, "event")).toBe(0);
    expect(count(db, "ingest_issue")).toBe(0);
    appendFileSync(file, line.slice(40) + "\n");
    await ingestAll(db, cfg);
    expect(count(db, "event")).toBe(1);
    expect((db.raw.prepare("SELECT body FROM event").get() as any).body).toContain("pedido pela metade");
    expect(count(db, "ingest_issue")).toBe(0);
    db.close();

    // o mesmo com um rollout do Codex: session_meta, turn_context e o registro de uso pela metade
    const source = walk(join(fixtures().dir, "codex")).find((f) => f.endsWith("-codex-child.jsonl"))!;
    const text = readFileSync(source, "utf8");
    const cut = text.length - 40;
    const cxDir = tmp();
    const rollout = join(cxDir, "codex", "rollout-half.jsonl");
    mkdirSync(join(cxDir, "codex"), { recursive: true });
    writeFileSync(rollout, text.slice(0, cut));
    const cx = await ingest(config(cxDir, { codex_roots: [join(cxDir, "codex")] }));
    expect([count(cx.db, "usage"), count(cx.db, "ingest_issue")]).toEqual([0, 0]);
    appendFileSync(rollout, text.slice(cut));
    await ingestAll(cx.db, cx.cfg);
    expect([count(cx.db, "usage"), count(cx.db, "ingest_issue")]).toEqual([1, 0]);
    cx.db.close();
  });

  test("E-ING-3 F-DIRTY: linhas válidas entram, uma ignorada por JSON e uma por tipo, sem exceção", async () => {
    const fx = fixtures();
    const dir = tmp();
    const cfgPath = config(dir);
    mkdirSync(join(dir, "claude", "f-dirty"), { recursive: true });
    copyFileSync(join(fx.dir, "claude", "f-dirty", "dirty-main.jsonl"), join(dir, "claude", "f-dirty", "dirty-main.jsonl"));
    const file = join(dir, "claude", "f-dirty", "dirty-main.jsonl");
    const lines = readFileSync(file, "utf8").split("\n");
    expect(lines[3]).toContain("future-thing");
    // o tipo desconhecido imita uma chamada: quem o aceitar pela forma grava o marcador
    lines[3] = JSON.stringify({
      ...JSON.parse(lines[3]), uuid: "FAKE-tipo-novo", message: { id: "msg_future", role: "assistant", model: "claude-sonnet-5-5",
        content: [{ type: "text", text: "FAKE-corpo-de-tipo-novo" }], usage: { input_tokens: 9, output_tokens: 9 } },
    });
    writeFileSync(file, lines.join("\n"));
    const { db, report, dbPath } = await ingest(cfgPath);
    expect(report.ignored).toBe(2);
    const issues = db.raw.prepare("SELECT * FROM ingest_issue").all() as any[];
    expect(issues.length).toBeGreaterThanOrEqual(1);
    const [json, type] = [3, 4].map((n) => issues.filter((i) => Number(i.line) === n));
    expect([json.length, type.length], JSON.stringify(issues)).toEqual([1, 1]); // JSON inválido e tipo desconhecido
    expect(json[0].reason && type[0].reason).toBeTruthy();
    expect(type[0].reason).not.toBe(json[0].reason);
    expect(JSON.stringify(issues)).not.toMatch(/isto não é json|FAKE-corpo/);
    for (const mark of ["FAKE-corpo-de-tipo-novo", "FAKE-tipo-novo", "msg_future"]) expect(dbBytes(dbPath), mark).not.toContain(mark);
    // sem a linha desconhecida o banco tem as mesmas linhas: ela não gerou registro algum
    const clean = tmp();
    const cleanCfg = config(clean);
    mkdirSync(join(clean, "claude", "f-dirty"), { recursive: true });
    writeFileSync(join(clean, "claude", "f-dirty", "dirty-main.jsonl"), lines.filter((_, i) => i !== 3).join("\n"));
    const without = await ingest(cleanCfg);
    const { ingest_issue: _a, ...got } = tableCounts(db);
    const { ingest_issue: _b, ...want2 } = tableCounts(without.db);
    expect(got).toEqual(want2);
    without.db.close();
    const want = expected.sessions["dirty-main"];
    const own = nodeOf(db, "dirty-main").own;
    expect(own.calls).toBe(want.calls);
    expect(own.missing).toBe(want.missing);
    expect(own.nanoUsd).toBe(want.nanoUsd);
    expect(own.tokens).toMatchObject(want.tokens);
    db.close();

    // o mesmo num rollout do Codex
    const { meta, turn, record } = codexRows();
    const cx = codexTree([meta, turn, "{isto não é json", JSON.stringify({ timestamp: T, type: "future_thing", payload: { text: "FAKE-corpo-de-tipo-novo" } }), record("resp_dirty")]);
    const dirty = await ingest(cx.cfgPath);
    expect(dirty.report.ignored).toBe(2);
    expect((dirty.db.raw.prepare("SELECT line FROM ingest_issue ORDER BY line").all() as any[]).map((i) => Number(i.line))).toEqual([3, 4]);
    expect(count(dirty.db, "usage")).toBe(1);
    expect(dbBytes(dirty.dbPath)).not.toContain("FAKE-corpo-de-tipo-novo");
    dirty.db.close();
  });

  test("E-ING-4 só as linhas novas são lidas; arquivo trocado por um menor é relido sem duplicar", async () => {
    const dir = tmp();
    const cfgPath = config(dir);
    const file = join(dir, "claude", "p", "grow.jsonl");
    const base = [userRow("grow", T, "começo"), asstRow("grow", "2026-12-12T12:00:05.000Z", "msg-g1", "claude-sonnet-5-5", 10, 10)];
    writeLines(file, base);
    const { db, cfg, report } = await ingest(cfgPath);
    expect(report.linesRead).toBe(2);
    appendFileSync(file, JSON.stringify(asstRow("grow", "2026-12-12T12:00:09.000Z", "msg-g2", "claude-sonnet-5-5", 5, 5)) + "\n");
    const second: any = await ingestAll(db, cfg);
    expect(second.linesRead).toBe(1);
    const events = count(db, "event");
    const usage = count(db, "usage");
    expect(usage).toBe(2);
    // menor que antes, com uma chamada inédita: reler do zero tem de achá-la sem repetir a primeira
    writeLines(file, [base[0], asstRow("grow", "2026-12-12T12:00:11.000Z", "msg-g3", "claude-sonnet-5-5", 7, 7)]);
    const third: any = await ingestAll(db, cfg);
    expect(third.linesRead).toBe(2);
    expect(count(db, "event")).toBe(events + 1);
    expect(count(db, "usage")).toBe(usage + 1);
    expectMetric(nodeOf(db, "grow").own, { calls: 3, tokens: { input: 22, output: 22 } }, "grow");
    db.close();

    // o mesmo num rollout do Codex
    const { meta, turn, record } = codexRows();
    const cx = codexTree([meta, turn, record("resp_a")]);
    const grown = await ingest(cx.cfgPath);
    appendFileSync(cx.rollout, record("resp_b") + "\n");
    expect(((await ingestAll(grown.db, grown.cfg)) as any).linesRead).toBe(1);
    expect(count(grown.db, "usage")).toBe(2);
    writeFileSync(cx.rollout, [meta, turn, record("resp_c")].join("\n") + "\n"); // menor
    expect(((await ingestAll(grown.db, grown.cfg)) as any).linesRead).toBe(3);
    expect((grown.db.raw.prepare("SELECT message_id FROM usage ORDER BY message_id").all() as any[]).map((r) => r.message_id)).toEqual(["resp_a", "resp_b", "resp_c"]);
    grown.db.close();
  });

  test("E-HIST arquivo apagado: o histórico fica e a origem é marcada como removida", async () => {
    const fx = fixtures();
    const { db, cfg } = await ingest(fx.configPath);
    const before = tableCounts(db);
    const contents = () => ["SELECT type, name, body FROM event", "SELECT message_id, model, input, output, cache_read FROM usage"]
      .map((sql) => (db.raw.prepare(sql).all() as any[]).map((r) => JSON.stringify(r)).sort());
    const saved = contents();
    expect(saved[0].join()).toContain("analise o arquivo sintético");
    const file = walk(join(fx.dir, "claude", "f-solo")).find((f) => f.endsWith("solo-main.jsonl"))!;
    rmSync(file);
    rmSync(walk(join(fx.dir, "codex")).find((f) => f.endsWith("-codex-main.jsonl"))!);
    await ingestAll(db, cfg);
    const after = tableCounts(db);
    for (const t of ["run", "event", "usage"]) expect(after[t], t).toBe(before[t]);
    expect(contents()).toEqual(saved); // as mesmas linhas, não só a mesma quantidade
    const run = runOf(db, "solo-main");
    expect(run.originRemoved).toBe(true);
    expect(runOf(db, "sup-main").originRemoved).toBe(false);
    expect(nodeOf(db, "solo-main").own.nanoUsd).toBe(expected.sessions["solo-main"].nanoUsd);
    const items = provenance(db, { runId: run.id }) as any[];
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((i) => i.originRemoved === true && i.sourcePath.endsWith("solo-main.jsonl"))).toBe(true);
    expect(runOf(db, "codex-main").originRemoved).toBe(true);
    expect(nodeOf(db, "codex-main").own.nanoUsd).toBe(expected.sessions["codex-main"].nanoUsd);
    const cx = provenance(db, { runId: runOf(db, "codex-main").id }) as any[];
    expect(cx.length).toBeGreaterThan(0);
    expect(cx.every((i) => i.originRemoved === true && i.sourcePath.endsWith("-codex-main.jsonl"))).toBe(true);
    db.close();
  });
});
