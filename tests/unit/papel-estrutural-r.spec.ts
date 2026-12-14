// Papel estrutural pela posição na árvore: tabela de papelDaPosicao, cabeçalho de contagem e runTree que recalcula a cada leitura.
// Só fixtures sintéticas: banco temporário com linhas escritas à mão, nenhum transcript nem medidor real.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { cabecalho, papelDaPosicao, type Papel } from "../../src/lib/papel";
import { openDb } from "../../src/server/db";
import { runTree } from "../../src/server/metrics";

const dirs: string[] = [];
const novoBanco = () => {
  const d = mkdtempSync(join(tmpdir(), "obs-papel-c2-"));
  dirs.push(d);
  return openDb(join(d, "obs.db"));
};
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

const SEM = { juiz: false, executor: false, raiz: false, comFilhos: false, pai: null } as const;
const PAPEIS: Papel[] = ["supervisor", "worker", "sub-worker", "agente", "executor", "juiz"];

describe("papelDaPosicao: uma linha por situação da tabela", () => {
  it.each([
    ["juiz", { ...SEM, juiz: true }, "juiz"],
    ["executor", { ...SEM, executor: true }, "executor"],
    ["raiz com filhos", { ...SEM, raiz: true, comFilhos: true }, "supervisor"],
    ["raiz sem filhos", { ...SEM, raiz: true }, "agente"],
    ["filho da raiz", { ...SEM, pai: "raiz" as const }, "worker"],
    ["filho de não-raiz", { ...SEM, pai: "outro" as const }, "sub-worker"],
    ["sem pai de delegação e fora da raiz", { ...SEM, pai: null }, "worker"],
  ])("tabela: %s", (_, situacao, esperado) => {
    expect(papelDaPosicao(situacao)).toBe(esperado);
  });

  it("raiz sem filhos: agente, nunca não declarado", () => {
    expect(papelDaPosicao({ ...SEM, raiz: true })).toBe("agente");
  });

  it("filho de raiz: worker", () => {
    expect(papelDaPosicao({ ...SEM, pai: "raiz" })).toBe("worker");
  });

  it("filho de não-raiz: sub-worker", () => {
    expect(papelDaPosicao({ ...SEM, pai: "outro" })).toBe("sub-worker");
  });

  it("juiz vence executor e raiz", () => {
    expect(papelDaPosicao({ ...SEM, juiz: true, executor: true, raiz: true, comFilhos: true, pai: "raiz" })).toBe("juiz");
  });

  it("executor vence supervisor", () => {
    expect(papelDaPosicao({ ...SEM, executor: true, raiz: true, comFilhos: true })).toBe("executor");
  });

  it("sem pai de delegação e fora da raiz: worker, nunca não declarado", () => {
    expect(papelDaPosicao({ ...SEM, pai: null })).toBe("worker");
  });

  it("nenhuma combinação devolve nulo nem fora dos seis papéis", () => {
    const bools = [false, true];
    for (const juiz of bools)
      for (const executor of bools)
        for (const raiz of bools)
          for (const comFilhos of bools)
            for (const pai of ["raiz", "outro", null] as const) {
              const p = papelDaPosicao({ juiz, executor, raiz, comFilhos, pai });
              expect(PAPEIS).toContain(p);
            }
  });
});

describe("cabecalho: a contagem sai dos mesmos papéis dos nós", () => {
  it("1 supervisor, 3 workers, 1 sub-worker, 2 juízes (fixture sintética)", () => {
    expect(cabecalho("supervisor", ["worker", "worker", "worker", "sub-worker", "juiz", "juiz"])).toBe(
      "1 supervisor, 3 workers, 1 sub-worker, 2 juízes",
    );
  });

  it("um agente só: 1 agente, 0 workers, 0 juízes", () => {
    expect(cabecalho("agente", [])).toBe("1 agente, 0 workers, 0 juízes");
  });

  it("singular: 1 worker, 1 juiz", () => {
    expect(cabecalho("supervisor", ["worker", "juiz"])).toBe("1 supervisor, 1 worker, 1 juiz");
  });

  it("sub-workers só entram quando há pelo menos um; no plural são sub-workers", () => {
    expect(cabecalho("supervisor", ["worker"])).toBe("1 supervisor, 1 worker, 0 juízes");
    expect(cabecalho("supervisor", ["sub-worker", "sub-worker"])).toBe("1 supervisor, 0 workers, 2 sub-workers, 0 juízes");
  });

  it("executor da Fábrica conta como worker na contagem", () => {
    expect(cabecalho("supervisor", ["executor", "worker"])).toBe("1 supervisor, 2 workers, 0 juízes");
  });
});

describe("runTree: papel por posição, recalculado a cada leitura", () => {
  // R raiz; A e C filhos de R; B filho de A; X ligado a R só por handoff (sem delegação); J juiz da avaliação de R
  const arvore = () => {
    const db = novoBanco();
    const raw = db.raw;
    const ins = raw.prepare("INSERT INTO run (external_id, source, kind, role, name) VALUES (?, 'claude-code', ?, ?, ?)");
    ins.run("R", "main", null, "R");
    ins.run("A", "subagent", null, "A");
    ins.run("B", "subagent", null, "B");
    ins.run("C", "subagent", null, "C");
    ins.run("X", "main", null, "X");
    ins.run("J", "main", "judge", "J");
    const id = (ext: string) => (raw.prepare("SELECT id FROM run WHERE external_id = ?").get(ext) as { id: number }).id;
    const edge = raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, ?, 'sintetico', 0, 'sintetico')");
    edge.run(id("R"), id("A"), "spawn");
    edge.run(id("R"), id("C"), "spawn");
    edge.run(id("A"), id("B"), "spawn");
    edge.run(id("R"), id("X"), "handoff");
    edge.run(id("R"), id("J"), "evaluation");
    return { db, id };
  };
  const papeis = (db: ReturnType<typeof novoBanco>, rootId: number) =>
    Object.fromEntries(runTree(db, rootId).nodes.map((n) => [n.externalId, n.papel]));

  it("a posição decide cada papel e a contagem do cabeçalho bate com eles", () => {
    const { db, id } = arvore();
    const p = papeis(db, id("R"));
    expect(p).toEqual({ R: "supervisor", A: "worker", C: "worker", B: "sub-worker", X: "worker", J: "juiz" });
    const tree = runTree(db, id("R"));
    const demais = tree.nodes.filter((n) => n.id !== tree.root).map((n) => n.papel);
    expect(cabecalho(tree.nodes.find((n) => n.id === tree.root)!.papel, demais)).toBe("1 supervisor, 3 workers, 1 sub-worker, 1 juiz");
    db.close();
  });

  it("banco com papel worker gravado numa raiz: runTree recalcula e devolve supervisor", () => {
    const { db, id } = arvore();
    db.raw.prepare("UPDATE run SET papel = 'worker' WHERE external_id = 'R'").run();
    expect(papeis(db, id("R")).R).toBe("supervisor");
    db.close();
  });

  it("execução de um agente só, sem filhos: a raiz é agente", () => {
    const db = novoBanco();
    db.raw.prepare("INSERT INTO run (external_id, source, kind, role, name) VALUES ('solo', 'claude-code', 'main', NULL, 'solo')").run();
    const [solo] = db.raw.prepare("SELECT id FROM run WHERE external_id = 'solo'").all() as { id: number }[];
    expect(papeis(db, solo!.id)).toEqual({ solo: "agente" });
    db.close();
  });
});
