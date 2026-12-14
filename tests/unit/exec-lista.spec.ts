import { expect, test } from "vitest";
import { injected, labelOf, repoOf } from "../../src/server/label";
import { listRuns, runTree } from "../../src/server/metrics";
import { asstRow, config, fixtures, ingest, tmp, userRow, writeLines } from "./helpers";
import { join } from "node:path";

const base = { name: null, title: null, role: null, kind: "main", startedAt: "2026-12-14T02:30:00Z" };
const UUID = "3f2b8c1a-9d4e-4f6a-8b2c-1a2b3c4d5e6f";

test("nome: dado > título > 1ª linha do pedido > papel · projeto · hora; UUID e 'Home' nunca", () => {
  expect(labelOf({ ...base, name: "Dado", title: "T" }, "pedido", "p")).toBe("Dado");
  expect(labelOf({ ...base, name: UUID, title: "Título" }, "pedido", "p")).toBe("Título");
  expect(labelOf({ ...base, name: "Home", title: `sessão ${UUID}` }, "\n# Arrumar o grafo\nresto", "p")).toBe("Arrumar o grafo");
  expect(labelOf(base, "You are working inside Orca.\n=== TASK ===\nFolha da lista\nmais", "p")).toBe("Folha da lista");
  expect(labelOf(base, "<system-reminder>\nx\n</system-reminder>\nPedido real", "p")).toBe("Pedido real");
  expect(labelOf(base, "<context>\n=== TASK ===\nCitada\n</context>\nPedido de verdade", "p")).toBe("Pedido de verdade");
  expect(labelOf(base, '<pasted_content id="a">\ncolado\n</pasted_content id="a">\nO pedido', "p")).toBe("O pedido");
  expect(labelOf(base, "<context>\n<context>citado</context>\ninjetado\n</context>\nPedido real", "p")).toBe("Pedido real");
  expect(labelOf(base, "<context>dados</context> instrução injetada\nPedido real", "p")).toBe("Pedido real");
  expect(labelOf(base, "Corrigir <context>interno</context> o grafo", "p")).toBe("Corrigir o grafo");
  expect(labelOf(base, "<environment_context>x</environment_context>\nYou are working inside Orca.\nInstruções", "p")).toBe("sessão · p · 23:30");
  expect(labelOf(base, "<Box>\n<Box />\nTexto interno\n</Box>\nPedido real", "p")).toBe("Pedido real");
  expect(labelOf(base, 'Trocar "a  b" por "a b"', "p")).toBe('Trocar "a  b" por "a b"');
  // sem nada: hora de São Paulo
  expect(labelOf(base, null, "p")).toBe("sessão · p · 23:30");
  expect(labelOf({ ...base, role: "Manager", startedAt: null }, "  ", "p")).toBe("Manager · p");
  expect(labelOf({ ...base, kind: "bot", role: "Manager", name: "Fechar o mês" }, null, "p")).toBe("Manager · Fechar o mês");
});

test("nome: redigido antes do corte em 80", () => {
  const got = labelOf(base, `${"a ".repeat(30)}ghp_${"A1".repeat(20)} fim`, "p");
  expect(got).not.toContain("ghp_");
  expect(got.length).toBeLessThanOrEqual(80);
});

test("injetado é só o contexto do Codex, não marcação colada", () => {
  expect(injected("# AGENTS.md instructions for /x\n\n<INSTRUCTIONS>r</INSTRUCTIONS>")).toBe(true);
  expect(injected("<environment_context>x</environment_context>")).toBe(true);
  expect(injected("<user_instructions>x</user_instructions>\nPedido")).toBe(false);
  expect(injected("<div>Erro</div>")).toBe(false);
});

test("projeto curto", () => {
  expect(repoOf("/home/x/orca/workspaces/repo-a/galho", "-home-x-orca-workspaces-repo-a-galho")).toBe("repo-a");
  expect(repoOf("/home/x/.orca/bots/manager", "p")).toBe("bot manager");
  expect(repoOf("/tmp/cvg-wt-T-1-abc", "p")).toBe("cópia temporária");
  expect(repoOf("/home/x/meu-repo/", "p")).toBe("meu-repo");
  expect(repoOf(null, "meu-repo")).toBe("meu-repo");
  expect(repoOf(null, "")).toBe("não registrado");
});

test("selos batem com o grafo de cada execução", async () => {
  const { db } = await ingest(fixtures().configPath);
  try {
    let workers = 0;
    let judges = 0;
    for (const r of listRuns(db)) {
      const { nodes } = runTree(db, r.id);
      const j = nodes.filter((n) => n.role === "judge").length;
      const w = nodes.filter((n) => n.id !== r.id && n.role !== "judge").length;
      expect([r.externalId, r.workers, r.judges, r.over200k]).toEqual([r.externalId, w, j, nodes.filter((n) => (n.maxContext ?? 0) > 200_000).length]);
      workers += r.workers;
      judges += r.judges;
    }
    // juiz sozinho (a própria raiz) não vira -1 worker
    const alone = listRuns(db).filter((r) => r.role === "judge");
    expect(alone.length).toBeGreaterThan(0);
    for (const r of alone) expect([r.externalId, r.workers, r.judges]).toEqual([r.externalId, 0, 1]);
    expect(workers).toBeGreaterThan(0);
    expect(judges).toBeGreaterThan(0);
  } finally {
    db.close();
  }
});

test(">200k conta agente acima do limite, não no limite; pedido vira o nome", async () => {
  const dir = tmp();
  const cfg = config(dir);
  for (const [s, input] of [["no-limite", 200_000], ["acima", 200_001]] as const)
    writeLines(join(dir, "claude", "p", `${s}.jsonl`), [
      userRow(s, "2026-12-12T10:00:00Z", `Pedido de ${s}`),
      asstRow(s, "2026-12-12T10:00:01Z", `${s}-m`, "claude-sonnet-5-5", input, 1),
    ]);
  const { db } = await ingest(cfg);
  try {
    const by = new Map(listRuns(db).map((r) => [r.externalId, r]));
    expect([by.get("no-limite")!.over200k, by.get("acima")!.over200k]).toEqual([0, 1]);
    expect(by.get("acima")!.label).toBe("Pedido de acima");
  } finally {
    db.close();
  }
});

test("primeira mensagem é a do instante mais antigo, mesmo com outro fuso", async () => {
  const dir = tmp();
  const cfg = config(dir);
  writeLines(join(dir, "claude", "p", "fusos.jsonl"), [
    userRow("fusos", "2026-12-12T10:00:00-03:00", "Segundo", 1),
    userRow("fusos", "2026-12-12T12:00:00Z", "Primeiro", 2),
    asstRow("fusos", "2026-12-12T13:00:01Z", "fusos-m", "claude-sonnet-5-5", 1, 1),
  ]);
  const { db } = await ingest(cfg);
  try {
    expect(listRuns(db).find((r) => r.externalId === "fusos")!.label).toBe("Primeiro");
  } finally {
    db.close();
  }
});

test("no Codex, só o contexto injetado (com sublinhado) é pulado", async () => {
  const { db } = await ingest(fixtures().configPath);
  try {
    const id = (db.raw.prepare("SELECT id FROM run WHERE source = 'codex' AND name IS NULL AND title IS NULL LIMIT 1").get() as any).id;
    db.raw.prepare("DELETE FROM event WHERE run_id = ? AND type = 'message'").run(id);
    const add = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'message', 'user', ?, 'x', 1, 'x', ?)");
    add.run(id, "2026-12-12T10:00:00Z", "# AGENTS.md instructions for /x\n\n<INSTRUCTIONS>regras</INSTRUCTIONS>", "k1");
    add.run(id, "2026-12-12T10:00:01Z", "<environment_context>y</environment_context>\nPedido no mesmo texto", "k2");
    add.run(id, "2026-12-12T10:00:02Z", "Depois", "k3");
    expect(listRuns(db).find((r) => r.id === id)!.label).toContain("Pedido no mesmo texto");
  } finally {
    db.close();
  }
});

test("preâmbulo sem TASK não dá a vez à mensagem seguinte", async () => {
  const dir = tmp();
  const cfg = config(dir);
  writeLines(join(dir, "claude", "p", "orca.jsonl"), [
    userRow("orca", "2026-12-12T10:00:00Z", "You are working inside Orca.", 1),
    userRow("orca", "2026-12-12T10:01:00Z", "Continue", 2),
    asstRow("orca", "2026-12-12T10:02:00Z", "orca-m", "claude-sonnet-5-5", 1, 1),
  ]);
  const { db } = await ingest(cfg);
  try {
    expect(listRuns(db).find((r) => r.externalId === "orca")!.label).not.toContain("Continue");
  } finally {
    db.close();
  }
});
