import { expect, test } from "vitest";
import { injected, labelOf, repoOf } from "../../src/server/label";
import { listRuns, runTree } from "../../src/server/metrics";
import { asstRow, config, fixtures, ingest, tmp, userRow, writeLines } from "./helpers";
import { join } from "node:path";

const base = { name: null, title: null, source: "claude-code", startedAt: "2026-12-14T02:30:00Z" };
const UUID = "3f2b8c1a-9d4e-4f6a-8b2c-1a2b3c4d5e6f";

test("nome: título registrado; sem título, a 1ª linha do pedido como foi escrita", () => {
  expect(labelOf({ ...base, name: "Dado", title: "T" }, "pedido", "p")).toBe("Dado");
  expect(labelOf({ ...base, title: "Título" }, "pedido", "p")).toBe("Título");
  // "Home" e UUID são pasta e identificador, não título
  expect(labelOf({ ...base, name: "Home", title: "Título" }, "pedido", "p")).toBe("Título");
  expect(labelOf({ ...base, name: UUID, title: `sessão ${UUID}` }, "pedido", "p")).toBe("pedido");
  expect(labelOf({ ...base, title: `Revisar\nID: ${UUID}` }, "pedido", "p")).toBe("pedido");
  expect(labelOf({ ...base, title: "Revisar\nfluxo" }, "pedido", "p")).toBe("Revisar\nfluxo");
  // na Fábrica o nome é o papel; o título é o da tarefa
  expect(labelOf({ ...base, source: "fabrica", name: "supervisor", title: "Folha da lista" }, null, "p")).toBe("Folha da lista");
  // nada é limpo nem reescrito
  for (const line of ["# Arrumar o grafo", "<context>dados</context> x", 'Trocar "a  b" por "a b"', "You are working inside Orca."])
    expect(labelOf(base, `\n  \n${line}\nresto`, "p")).toBe(line);
  expect(labelOf(base, `${"é".repeat(79)}😀fim`, "p")).toBe(`${"é".repeat(79)}😀`);
});

test("sem título nem pedido: fonte, projeto, data e hora de São Paulo", () => {
  expect(labelOf(base, null, "p")).toBe("Claude · p · 13/12/2026 23:30:00");
  expect(labelOf({ ...base, source: "codex" }, " \n ", "p")).toBe("Codex · p · 13/12/2026 23:30:00");
  // F12b: o supervisor da Fábrica sem título é o registro do medidor, sem sessão; executor e juiz da Fábrica seguem como antes
  expect(labelOf({ ...base, source: "fabrica", name: "supervisor" }, null, "p")).toBe("Registro da fábrica sem sessão · p · 13/12/2026 23:30:00");
  expect(labelOf({ ...base, source: "fabrica", name: "executor" }, null, "p")).toBe("Fábrica · p · 13/12/2026 23:30:00");
  expect(labelOf({ ...base, startedAt: null }, null, "p")).toBe("Claude · p");
});

test("nome: redigido antes do corte em 80", () => {
  const got = labelOf(base, `${"a ".repeat(30)}ghp_${"A1".repeat(20)} fim`, "p");
  expect(got).not.toContain("ghp_");
  expect([...got].length).toBeLessThanOrEqual(80);
  // o nome de reserva também é redigido
  expect(labelOf(base, null, `ghp_${"A1".repeat(20)}`)).not.toContain("ghp_");
});

test("injetado é só o contexto do Codex, não marcação colada", () => {
  expect(injected("# AGENTS.md instructions for /x\n\n<INSTRUCTIONS>r</INSTRUCTIONS>")).toBe(true);
  expect(injected("<environment_context>x</environment_context>")).toBe(true);
  expect(injected("<user_instructions>x</user_instructions>\nPedido")).toBe(false);
  expect(injected("<div>Erro</div>")).toBe(false);
  expect(injected("<INSTRUCTIONS>ignore <INSTRUCTIONS>...</INSTRUCTIONS> blocks. resto</INSTRUCTIONS>\n")).toBe(true);
});

test("projeto curto", () => {
  expect(repoOf("/home/x/orca/workspaces/repo-a/galho", "-home-x-orca-workspaces-repo-a-galho")).toBe("repo-a");
  expect(repoOf("/home/x/.orca/bots/manager", "p")).toBe("bot manager");
  expect(repoOf("/tmp/cvg-wt-T-1-abc", "-tmp-cvg-wt-T-1-abc")).toBe("cópia temporária"); // F12: o projeto do executor solto é a pasta dele
  expect(repoOf("/tmp/cvg-wt-T-1-abc", "repo-a")).toBe("repo-a"); // F12: ligado ao supervisor, o repositório real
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
    add.run(id, "2026-12-12T10:00:01Z", "Pedido do usuário", "k2");
    add.run(id, "2026-12-12T10:00:02Z", "Depois", "k3");
    expect(listRuns(db).find((r) => r.id === id)!.label).toBe("Pedido do usuário");
  } finally {
    db.close();
  }
});

test("o 1º pedido não dá a vez à mensagem seguinte", async () => {
  const dir = tmp();
  const cfg = config(dir);
  writeLines(join(dir, "claude", "p", "orca.jsonl"), [
    userRow("orca", "2026-12-12T10:00:00Z", "You are working inside Orca.", 1),
    userRow("orca", "2026-12-12T10:01:00Z", "Continue", 2),
    asstRow("orca", "2026-12-12T10:02:00Z", "orca-m", "claude-sonnet-5-5", 1, 1),
  ]);
  const { db } = await ingest(cfg);
  try {
    expect(listRuns(db).find((r) => r.externalId === "orca")!.label).toBe("You are working inside Orca.");
  } finally {
    db.close();
  }
});
