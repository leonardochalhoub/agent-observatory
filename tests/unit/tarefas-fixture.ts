// Fixture sintética das tarefas (F11): 2 bots, itens com despachos; os itens 14 e 15 reaproveitam sessões já ligadas.
import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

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
export const PAGES: Record<string, Record<string, { items: unknown[]; nextCursor?: string }>> = {
  "bot-a": {
    "": {
      items: [item("u11", 11, "bot-a", "Tarefa sintética um", "Resumo sintético um", "needs_you", [link("ctx_a10", "Despacho parado sintético", "stopped", 20, 300), link("ctx_a20", "", "completed", 400, 900, "ctx_a21"), { kind: "automation", ref: "auto1" }])],
      nextCursor: "p2",
    },
    p2: { items: [item("u12", 12, "bot-a", "Tarefa sintética dois", "Resumo sintético dois", "done", [link("ctx_b10", "Despacho sem sessão", "completed", 1000, 1100)])] },
  },
  "bot-b": {
    "": {
      items: [
        item("u13", 13, "bot-b", "Tarefa sintética três", null, "planned", []),
        // reaproveita o supervisor do item 11 (mesmo ref): a soma da tarefa não depende do item 11
        item("u14", 14, "bot-b", "Tarefa sintética quatro", "Resumo sintético quatro", "in_progress", [link("ctx_a10", "Mesmo supervisor", "stopped", 20, 300)]),
        // dois despachos que chegam à mesma sessão (o segundo é o latest do primeiro): a sessão conta uma vez
        item("u15", 15, "bot-b", "Tarefa sintética cinco", "Resumo sintético cinco", "done", [link("ctx_a20", "", "completed", 400, 900, "ctx_a21"), link("ctx_a21", "", "completed", 950, 990)]),
      ],
    },
  },
};

/** `orca` sintético: bots, conversas e worktrees vazios; os itens vêm paginados por bot (`--cursor`). */
export function orcaStub(dir: string, name: string, pages: typeof PAGES | null, fail = false): string {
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
export function transcripts(dir: string) {
  const claude = (name: string, rows: unknown[]) => writeLines(join(dir, "claude", "p", `${name}.jsonl`), rows);
  claude("sup1", [userRow("sup1", at(30), brief("ctx_a10")), ...tool("sup1", 200, "sup1-t", ready("ctx_c10")), asstRow("sup1", at(260), "sup1-a", MODEL, 10, 5)]);
  claude("w1", [userRow("w1", at(230), brief("ctx_c10")), asstRow("w1", at(250), "w1-a", MODEL, 7, 3)]);
  claude("sup2", [userRow("sup2", at(410), brief("ctx_a21")), asstRow("sup2", at(500), "sup2-a", MODEL, 4, 2)]);
  claude("avulsa", [userRow("avulsa", at(600), "pedido solto"), asstRow("avulsa", at(610), "av-a", MODEL, 1, 1)]);
}

export async function scene(pages: typeof PAGES | null = PAGES, fail = false) {
  const dir = tmp();
  transcripts(dir);
  const orca_bin = orcaStub(dir, "orca", pages, fail);
  return { dir, ...(await ingest(config(dir, { orca_bin }))) };
}

