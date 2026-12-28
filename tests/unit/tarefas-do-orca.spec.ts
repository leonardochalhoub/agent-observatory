// F11 folha 1: os itens do Orca (tarefas) entram na ingestão e ligam cada despacho às sessões. Fixture sintética.
import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { mergeOrca, readOrca } from "../../src/server/adapters/orca";
import { listRuns, totalMetric } from "../../src/server/metrics";
import { asstRow, config, ingest, runOf, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
const ms = (s: number) => Date.UTC(2026, 11, 13, 10, 0, s);
const MODEL = "claude-sonnet-5-5";
const brief = (id: string) => `You are working inside Orca. You are a dispatched worker.\n... --task-id task_1 --dispatch-id ${id}`;
const ready = (id: string) => `dispatchId=${id} taskId=task_1 runId=run_1 state=ready agent=claude`;

const link = (ref: string, title: string, state: string, start: number, settled: number | null, latest: string | null = null) => ({
  kind: "dispatch", ref, latest, title, state, agent: "claude", host: null, startedAt: ms(start), settledAt: settled === null ? null : ms(settled), report: null, reason: null, pr: null,
});
const item = (uid: string, number: number, bot: string, title: string, description: string | null, status: string, links: unknown[]) => ({
  uid, number, owner: { botId: `id-${bot}`, name: bot }, title, description, doneMeans: "feito", status, links, createdAt: ms(number), updatedAt: ms(number + 1000), lastActivityAt: ms(number + 1000), closedAt: null,
});

// bot-a: item 11 (2 despachos: um parado, outro continuado por `latest`) e, na 2ª página, o item 12 (despacho sem sessão); bot-b: item 13 sem despacho
const PAGES: Record<string, Record<string, { items: unknown[]; nextCursor?: string }>> = {
  "bot-a": {
    "": {
      items: [item("u11", 11, "bot-a", "Tarefa sintética um", "Resumo sintético um", "needs_you", [link("ctx_a10", "Despacho parado sintético", "stopped", 20, 300), link("ctx_a20", "", "completed", 400, 900, "ctx_a21"), { kind: "automation", ref: "auto1" }])],
      nextCursor: "p2",
    },
    p2: { items: [item("u12", 12, "bot-a", "Tarefa sintética dois", "Resumo sintético dois", "done", [link("ctx_b10", "Despacho sem sessão", "completed", 1000, 1100)])] },
  },
  "bot-b": { "": { items: [item("u13", 13, "bot-b", "Tarefa sintética três", null, "planned", [])] } },
};

/** `orca` sintético: bots, conversas e worktrees vazios; os itens vêm paginados por bot (`--cursor`). */
function orcaStub(dir: string, name: string, pages: typeof PAGES | null, fail = false): string {
  const path = join(dir, name);
  writeFileSync(
    path,
    `#!/usr/bin/env node
const a = process.argv.slice(2);
const pages = ${JSON.stringify(pages)};
const arg = (k) => { const i = a.indexOf(k); return i < 0 ? undefined : a[i + 1]; };
let result;
if (a[0] === "worktree") result = { worktrees: [] };
else if (a[1] === "item") {
  ${fail ? "process.stderr.write('boom'); process.exit(1);" : ""}
  const page = (pages?.[arg("--bot")] ?? {})[arg("--cursor") ?? ""] ?? { items: [] };
  result = { botName: arg("--bot"), items: page.items, ...(page.nextCursor ? { nextCursor: page.nextCursor } : {}) };
} else if (a[1] === "list") result = { bots: ["bot-a", "bot-b"].map((name) => ({ id: "id-" + name, name })) };
else result = { chats: [] };
console.log(JSON.stringify({ ok: true, result }));
`,
  );
  chmodSync(path, 0o755);
  return path;
}

const tool = (session: string, s: number, ref: string, output: string) => [
  { ...asstRow(session, at(s), ref, MODEL, 1, 1), message: { id: ref, model: MODEL, content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: "x" } }] } },
  { ...userRow(session, at(s + 20), "", s), message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: output }] } },
];

/** Transcripts: sup1 (despacho ctx_a10) chama o worker w1; sup2 abre pelo `latest` ctx_a21; o despacho ctx_b10 não tem sessão. */
function transcripts(dir: string) {
  const claude = (name: string, rows: unknown[]) => writeLines(join(dir, "claude", "p", `${name}.jsonl`), rows);
  claude("sup1", [userRow("sup1", at(30), brief("ctx_a10")), ...tool("sup1", 200, "sup1-t", ready("ctx_c10")), asstRow("sup1", at(260), "sup1-a", MODEL, 10, 5)]);
  claude("w1", [userRow("w1", at(230), brief("ctx_c10")), asstRow("w1", at(250), "w1-a", MODEL, 7, 3)]);
  claude("sup2", [userRow("sup2", at(410), brief("ctx_a21")), asstRow("sup2", at(500), "sup2-a", MODEL, 4, 2)]);
  claude("avulsa", [userRow("avulsa", at(600), "pedido solto"), asstRow("avulsa", at(610), "av-a", MODEL, 1, 1)]);
}

async function scene(pages: typeof PAGES | null = PAGES, fail = false) {
  const dir = tmp();
  transcripts(dir);
  const orca_bin = orcaStub(dir, "orca", pages, fail);
  return { dir, ...(await ingest(config(dir, { orca_bin }))) };
}

const tarefasMod = async () => {
  const mod = await import("../../src/server/tarefas").catch(() => null);
  expect(mod, "src/server/tarefas.ts existe e exporta tarefasDoOrca").not.toBeNull();
  return mod!;
};

describe("F11 tarefas-do-orca", () => {
  test("T-1 o adapter lê os itens de todos os bots, com paginação, e guarda os despachos", async () => {
    const dir = tmp();
    const state = await readOrca(orcaStub(dir, "orca", PAGES));
    const items = ((state as any).items ?? []) as any[];
    expect(items.map((i) => i.number).sort()).toEqual([11, 12, 13]);
    const um = items.find((i) => i.number === 11);
    expect(um).toMatchObject({ title: "Tarefa sintética um", description: "Resumo sintético um", status: "needs_you", bot: "bot-a" });
    expect(um.dispatches.map((d: any) => [d.ref, d.latest, d.state, d.title])).toEqual([
      ["ctx_a10", null, "stopped", "Despacho parado sintético"],
      ["ctx_a20", "ctx_a21", "completed", ""],
    ]);
    expect(items.find((i) => i.number === 13)).toMatchObject({ bot: "bot-b", description: null, dispatches: [] });
  });

  test("T-2 o Orca só mostra o presente: item que sumiu fica, marcado; o que mudou vale o novo; estado antigo sem itens segue lendo", () => {
    const base = { chats: {}, worktrees: [] };
    const velho = { uid: "u13", number: 13, title: "antigo", description: null, status: "planned", bot: "bot-b", createdAt: 1, updatedAt: 1, dispatches: [] };
    const outro = { ...velho, uid: "u11", number: 11, title: "antes" };
    const semItens = mergeOrca(base as any, { ...base, items: [outro] } as any) as any;
    expect(semItens.items, "mergeOrca devolve os itens").toBeDefined();
    expect(semItens.items.map((i: any) => i.number)).toEqual([11]);
    const depois = mergeOrca({ ...base, items: [velho, outro] } as any, { ...base, items: [{ ...outro, title: "agora" }] } as any) as any;
    expect(depois.items, "mergeOrca guarda os itens que sumiram").toBeDefined();
    const por = (n: number) => depois.items.find((i: any) => i.number === n);
    expect(por(11)).toMatchObject({ title: "agora" });
    expect(por(11).gone).toBeFalsy();
    expect(por(13)).toMatchObject({ title: "antigo", gone: true });
  });

  test("T-3 cada despacho liga às sessões: o parado leva o supervisor e o worker, o continuado casa pelo latest, o sem sessão não inventa nó", async () => {
    const { db } = await scene();
    const { tarefasDoOrca } = await tarefasMod();
    const id = (ext: string) => runOf(db, ext).id as number;
    const tarefas = tarefasDoOrca(db) as any[];
    expect(tarefas.map((t) => t.numero)).toEqual([13, 12, 11]);
    const um = tarefas.find((t) => t.numero === 11);
    expect(um).toMatchObject({ titulo: "Tarefa sintética um", resumo: "Resumo sintético um", estado: "needs_you", bot: "bot-a" });
    expect(um.despachos.map((d: any) => d.ref)).toEqual(["ctx_a10", "ctx_a20"]);
    const [parado, continuado] = um.despachos;
    expect(parado).toMatchObject({ titulo: "Despacho parado sintético", estado: "stopped", semSessao: false });
    expect(parado.execucoes[0]).toBe(id("sup1"));
    expect([...parado.execucoes].sort()).toEqual([id("sup1"), id("w1")].sort());
    expect(continuado).toMatchObject({ titulo: "Tarefa sintética um", latest: "ctx_a21", estado: "completed", semSessao: false });
    expect(continuado.execucoes).toEqual([id("sup2")]);
    expect([...um.execucoes].sort()).toEqual([id("sup1"), id("w1"), id("sup2")].sort());
    const dois = tarefas.find((t) => t.numero === 12);
    expect(dois.despachos).toHaveLength(1);
    expect(dois.despachos[0]).toMatchObject({ ref: "ctx_b10", semSessao: true, execucoes: [] });
    expect(dois.execucoes).toEqual([]);
    const tres = tarefas.find((t) => t.numero === 13);
    expect(tres).toMatchObject({ resumo: null, despachos: [], execucoes: [], bot: "bot-b" });
    // nada inventado: a sessão avulsa e só as 4 sessões dos transcripts
    expect(new Set((listRuns(db) as any[]).map((r) => r.externalId)).size).toBe(4);
  });

  test("T-4 a execução do supervisor despachado se chama pelo título do despacho, ou pelo do item; o worker segue como era", async () => {
    const { db } = await scene();
    expect(runOf(db, "sup1").label).toBe("Despacho parado sintético");
    expect(runOf(db, "sup2").label).toBe("Tarefa sintética um");
    expect(runOf(db, "w1").label).not.toMatch(/Despacho parado sintético|Tarefa sintética/);
    expect(runOf(db, "avulsa").label).toBe("pedido solto");
  });

  test("T-5 ler os itens não muda o total nem as execuções; sem itens ou com o Orca falhando nada quebra", async () => {
    const com = await scene();
    const sem = await scene({ "bot-a": {}, "bot-b": {} });
    const falha = await scene(PAGES, true);
    expect(JSON.stringify(totalMetric(com.db))).toBe(JSON.stringify(totalMetric(sem.db)));
    for (const outra of [sem, falha]) {
      expect((listRuns(outra.db) as any[]).map((r) => r.id).sort()).toEqual((listRuns(com.db) as any[]).map((r) => r.id).sort());
      expect(JSON.stringify(totalMetric(outra.db))).toBe(JSON.stringify(totalMetric(com.db)));
    }
    const { tarefasDoOrca } = await tarefasMod();
    expect(tarefasDoOrca(sem.db)).toEqual([]);
    expect(tarefasDoOrca(falha.db)).toEqual([]);
    expect(runOf(sem.db, "sup1").label).not.toBe("Despacho parado sintético");
    const dir = tmp();
    transcripts(dir);
    const { db } = await ingest(config(dir));
    expect(tarefasDoOrca(db)).toEqual([]);
  });
});
