import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { runDetail } from "../../src/server/metrics";
import { allRuns, expected, fixtures, ingest, TASK } from "./helpers";

let db: any;
let decisions: any[];
beforeAll(async () => {
  db = (await ingest(fixtures().configPath)).db;
  const all = [...allRuns(db).values()].flatMap((r) => (runDetail(db, r.id) as any).decisions);
  decisions = [...new Map(all.map((d: any) => [JSON.stringify(d), d])).values()];
}, 60_000);
afterAll(() => db?.close());

describe("fábrica", () => {
  test("E-FAB tarefa, execução, juiz, veredito e decisão com evidência", () => {
    const runs = allRuns(db);
    for (const id of new Set<string>(expected.factoryEdges.flatMap((e: any) => [e.from, e.to]))) {
      expect(runs.has(id), id).toBe(true);
      expect(runs.get(id).source, id).toBe("fabrica");
      expect(runs.get(id).kind, id).toBe("fabrica_role");
      expect(runs.get(id).taskId, id).toBe(TASK);
    }
    // veredito do juiz com quem, por quê e evidência; porquê ausente é null (a UI diz "não registrado"), nunca ""
    const verdict = decisions.find((d) => d.what === "pass");
    expect([verdict?.who, verdict?.why, verdict?.taskId]).toEqual(["codex", "juiz manteve: evidência sintética", TASK]);
    expect(String(verdict.evidenceRef)).toMatch(/factory\/runs\.jsonl$/);
    for (const d of decisions) {
      expect(d.who && d.what && d.evidenceRef, JSON.stringify(d)).toBeTruthy();
      expect(d.why === null || d.why.trim() !== "", JSON.stringify(d)).toBe(true);
    }
  });

  test("E-DEC conjunto completo de decisões: quem, o quê, por quê, quando e evidência", () => {
    // Declarado à mão a partir de fabricaFixtures. Convenções: `what` é o nome do campo/valor da fonte
    // (signed_off, verify pass, accepted) e `evidenceRef` é o arquivo, relativo à raiz do repo da fábrica.
    // Lição e ADR não têm quem nem quando: não são decisões.
    const want = [
      { who: "dono-fake", what: "signed_off", why: null, evidenceRef: `cvg/tasks/${TASK}.md`, at: "2026-12-12T17:50:00.000Z", taskId: TASK },
      { who: "codex", what: "pass", why: "juiz manteve: evidência sintética", evidenceRef: "factory/runs.jsonl", at: "2026-12-12T18:10:00.000Z", taskId: TASK },
      { who: "supervisor-fake", what: "accepted", why: null, evidenceRef: `cvg/.taskspec/acceptance/${TASK}/att-fake-1.json`, at: "2026-12-12T18:11:00.000Z", taskId: TASK },
    ];
    const got = decisions
      .map((d) => ({ who: d.who, what: d.what, why: d.why, evidenceRef: String(d.evidenceRef).replace(/^.*\/fabrica\//, ""), at: new Date(d.at).toISOString(), taskId: d.taskId }))
      .sort((a, b) => a.at.localeCompare(b.at));
    expect(got).toEqual(want);
    // a deduplicação entre execuções não pode esconder decisão repetida dentro de uma
    for (const r of allRuns(db).values()) {
      const own = (runDetail(db, r.id) as any).decisions.map((d: any) => `${d.what}|${d.at}|${d.evidenceRef}`);
      expect(new Set(own).size, r.externalId).toBe(own.length);
    }
  });
});
