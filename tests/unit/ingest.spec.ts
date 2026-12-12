import { appendFileSync, copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { ingestAll } from "../../src/server/ingest";
import { provenance } from "../../src/server/metrics";
import { allRuns, asstRow, config, count, expected, fixtures, ingest, nodeOf, runOf, tableCounts, tmp, userRow, walk, writeLines } from "./helpers";

const T = "2026-12-12T12:00:00.000Z";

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
    for (const id of ["solo-main", "sup-main", "agent-sup-a", "agent-sup-b"]) expect(nodeOf(db, id).own.calls).toBe(expected.sessions[id].calls);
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
    expect(count(db, "ingest_issue")).toBe(0);
    db.close();
  });

  test("E-ING-3 F-DIRTY: linhas válidas entram, uma ignorada por JSON e uma por tipo, sem exceção", async () => {
    const fx = fixtures();
    const dir = tmp();
    const cfgPath = config(dir);
    mkdirSync(join(dir, "claude", "f-dirty"), { recursive: true });
    copyFileSync(join(fx.dir, "claude", "f-dirty", "dirty-main.jsonl"), join(dir, "claude", "f-dirty", "dirty-main.jsonl"));
    const { db, report } = await ingest(cfgPath);
    expect(report.ignored).toBe(2);
    const issues = db.raw.prepare("SELECT * FROM ingest_issue").all() as any[];
    expect(issues.length).toBeGreaterThanOrEqual(1);
    expect(issues.filter((i) => Number(i.line) === 3)).toHaveLength(1); // a linha do JSON inválido
    expect(JSON.stringify(issues)).not.toContain("isto não é json");
    const want = expected.sessions["dirty-main"];
    const own = nodeOf(db, "dirty-main").own;
    expect(own.calls).toBe(want.calls);
    expect(own.missing).toBe(want.missing);
    expect(own.nanoUsd).toBe(want.nanoUsd);
    expect(own.tokens).toMatchObject(want.tokens);
    db.close();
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
    writeLines(file, base); // menor que antes
    const third: any = await ingestAll(db, cfg);
    expect(third.linesRead).toBe(2);
    expect(count(db, "event")).toBe(events);
    expect(count(db, "usage")).toBe(usage);
    db.close();
  });

  test("E-HIST arquivo apagado: o histórico fica e a origem é marcada como removida", async () => {
    const fx = fixtures();
    const { db, cfg } = await ingest(fx.configPath);
    const before = tableCounts(db);
    const file = walk(join(fx.dir, "claude", "f-solo")).find((f) => f.endsWith("solo-main.jsonl"))!;
    rmSync(file);
    await ingestAll(db, cfg);
    const after = tableCounts(db);
    for (const t of ["run", "event", "usage"]) expect(after[t], t).toBe(before[t]);
    const run = runOf(db, "solo-main");
    expect(run.originRemoved).toBe(true);
    expect(runOf(db, "sup-main").originRemoved).toBe(false);
    expect(nodeOf(db, "solo-main").own.nanoUsd).toBe(expected.sessions["solo-main"].nanoUsd);
    const items = provenance(db, { runId: run.id }) as any[];
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((i) => i.originRemoved === true && i.sourcePath.endsWith("solo-main.jsonl"))).toBe(true);
    db.close();
  });
});
