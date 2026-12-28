import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { AgentCard } from "../../src/components/AgentCard";
import { lerNascimentos, supervisoresDoRegistro } from "../../src/server/derive";
import { listRuns, runTree } from "../../src/server/metrics";
import { config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 26, 12, 0, s)).toISOString();
const ESP = "agentspec:architect:genai-architect";
const workerTask = "You are working inside Orca. You are a dispatched worker.\n" +
  "orca_session_id: orca-test\n--task-id task_1 --dispatch-id ctx_ab12\n=== TASK ===\nPapel: worker Luna | agentspec:python:python-developer\nFaça o trabalho.";

test("registro Codex preserva identidade Sol; WORKER Codex Luna recebe despacho, fica ativo e mostra custo próprio", async () => {
  const dir = tmp();
  const codexDir = join(dir, "codex");
  const codex = (name: string, cwd: string, started: number, rows: unknown[]) => writeLines(join(codexDir, `${name}.jsonl`), [
    { type: "session_meta", timestamp: at(started), payload: { session_id: name, cwd } }, ...rows,
  ]);
  codex("sol-session", "/repo/sol", 0, [
    { type: "turn_context", timestamp: at(1), payload: { model: "gpt-6.2-sol", effort: "high" } },
    { type: "response_item", timestamp: at(2), payload: { type: "function_call", name: "shell", call_id: "ready-luna", arguments: "{}" } },
    { type: "response_item", timestamp: at(3), payload: { type: "function_call_output", call_id: "ready-luna", output: "{\\\"dispatchId\\\":\\\"ctx_ab12\\\",\\\"state\\\":\\\"ready\\\",\\\"agent\\\":\\\"codex\\\"}" } },
    { type: "token_usage_record", timestamp: at(4), payload: { response_id: "sol-cost", model: "gpt-6.2-sol", usage: { input_tokens: 500, cached_input_tokens: 0, cache_write_input_tokens: 0, output_tokens: 50, total_tokens: 550 } } },
  ]);
  const worker = "luna-session";
  codex(worker, "/tmp/cvg-wt-luna", 5, [
    { type: "response_item", timestamp: at(5), payload: { type: "message", role: "user", content: [{ text: workerTask }] } },
    { type: "turn_context", timestamp: at(6), payload: { model: "gpt-6-luna", effort: "high" } },
    { type: "token_usage_record", timestamp: at(7), payload: { response_id: "luna-cost", model: "gpt-6-luna", usage: { input_tokens: 1000, cached_input_tokens: 0, cache_write_input_tokens: 0, output_tokens: 100, total_tokens: 1100 } } },
    { type: "event_msg", payload: { type: "task_started" } },
  ]);
  const birth = join(dir, "nascimentos.jsonl");
  writeFileSync(birth, [
    JSON.stringify({ papel: "supervisor", motor: "codex", sessao: "sol-session", nome: "Sol", especialista: ESP, orca: "orca-test" }),
    JSON.stringify({ pasta: "/tmp/cvg-wt-luna", papel: "executor", pai: "sol-session", esforco: "high" }),
  ].join("\n") + "\n");
  const parsed = lerNascimentos(birth);
  expect(parsed[0]).toMatchObject({ motor: "codex", nome: "Sol", orca: "orca-test" });
  const { db } = await ingest(config(dir, { codex_roots: [codexDir], nascimentos: birth }));
  // Metadado Orca sintético: o título do despacho vem do registro real da tarefa, indexado pelo dispatchId no pedido.
  db.raw.prepare("INSERT INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify({ items: [{ title: "Cartão Codex", dispatches: [{ ref: "ctx_ab12", latest: null, title: "", state: "working" }] }] }));
  const sol = listRuns(db).find((r) => r.externalId === "sol-session")!;
  const tree = runTree(db, sol.id);
  const card = tree.nodes.find((n) => n.externalId === "sol-session")!;
  const luna = tree.nodes.find((n) => n.externalId === worker)!;
  expect([card.papel, card.name, card.especialista]).toEqual(["supervisor", "Sol", ESP]);
  expect(Number(card.own.nanoUsd)).toBeGreaterThan(0);
  expect([luna.papel, luna.status, luna.source, luna.name]).toEqual(["worker", "running", "codex", "Luna"]);
  expect(Number(luna.own.nanoUsd)).toBeGreaterThan(0);
  expect(tree.edges.map((e) => [e.kind, e.inferred, e.evidence])).toEqual([
    ["spawn", false, expect.stringContaining("state=ready")],
  ]);
  const markup = renderToStaticMarkup(createElement(AgentCard, { node: card, subtreeRunning: false, inferida: false }));
  expect(markup).toContain("Sol");
  expect(markup).toContain(ESP.split(":").at(-1)!);
  expect(markup).toContain("Só este agente");
  expect(markup).toContain("Com os filhos");
  expect(markup).toMatch(/US\$|USD|\$/);
  const workerMarkup = renderToStaticMarkup(createElement(AgentCard, { node: luna, subtreeRunning: false, inferida: false }));
  expect(workerMarkup).toContain("WORKER");
  expect(workerMarkup).toContain("Luna");
  expect(workerMarkup).toContain("Cartão Codex");
  expect(workerMarkup).toMatch(/US\$|USD|\$/);
  expect(workerMarkup).toContain("em andamento");
  db.close();
});

test("Claude continua reconhecido pelo registro antigo sem motor", async () => {
  const dir = tmp();
  const worker = "claude-supervisor";
  writeLines(join(dir, "claude", "p", `${worker}.jsonl`), [userRow(worker, at(0), "trabalho")]);
  const birth = join(dir, "nascimentos.jsonl");
  writeFileSync(birth, JSON.stringify({ papel: "supervisor", sessao: worker, nome: "Clara", especialista: ESP }) + "\n");
  const { db } = await ingest(config(dir, { nascimentos: birth }));
  const node = runTree(db, listRuns(db).find((r) => r.externalId === worker)!.id).nodes[0]!;
  expect([node.papel, node.name, node.especialista]).toEqual(["supervisor", "Clara", ESP]);
  db.close();
});

test("motor codex não reconhece sessão Claude como supervisor", () => {
  const byExt = new Map([["session", { id: 8, source: "claude-code", kind: "main" }]]);
  const linhas = [{ papel: "supervisor", pai: "", pasta: "", sessao: "session", motor: "codex", nome: "Sol", orca: "orca", especialista: ESP, esforco: null }];
  expect(supervisoresDoRegistro(byExt, linhas).supervisores.size).toBe(0);
});

test("WORKER Claude mantém o pai provado pelo dispatch diante de pai diferente no nascimento", async () => {
  const dir = tmp();
  const tool = (session: string, ref: string, output: string) => [
    { ...userRow(session, at(0), "vai"), cwd: `/repo/${session}` },
    { type: "assistant", uuid: `${session}-tool`, sessionId: session, cwd: `/repo/${session}`, timestamp: at(2), message: { id: ref, type: "message", role: "assistant", model: "claude-x", content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: "dispatch" } }], usage: { input_tokens: 1, output_tokens: 1 } } },
    { type: "user", uuid: `${session}-result`, sessionId: session, cwd: `/repo/${session}`, timestamp: at(3), message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: output }] } },
  ];
  writeLines(join(dir, "claude", "p", "dispatch-parent.jsonl"), tool("dispatch-parent", "ready", "dispatchId=ctx_ab12 state=ready"));
  writeLines(join(dir, "claude", "p", "birth-parent.jsonl"), [userRow("birth-parent", at(0), "pai diferente")]);
  writeLines(join(dir, "claude", "p", "luna-session.jsonl"), [{ ...userRow("luna-session", at(5), workerTask), cwd: "/tmp/cvg-wt-luna" }]);
  const birth = join(dir, "nascimentos.jsonl");
  writeFileSync(birth, JSON.stringify({ pasta: "/tmp/cvg-wt-luna", papel: "executor", pai: "birth-parent" }) + "\n");
  const { db } = await ingest(config(dir, { nascimentos: birth }));
  const edges = db.raw.prepare("SELECT f.external_id AS sender, t.external_id AS target, e.origin FROM edge e JOIN run f ON f.id=e.from_id JOIN run t ON t.id=e.to_id WHERE e.kind='spawn' AND t.external_id='luna-session'").all();
  expect(edges).toEqual([{ sender: "dispatch-parent", target: "luna-session", origin: "dispatch" }]);
  db.close();
});

test("nascimento atribui workers Codex por sessão única e pai por sessão ou identidade Orca", async () => {
  const dir = tmp();
  const codexDir = join(dir, "codex");
  const codex = (name: string, cwd: string, started: number, rows: unknown[]) => writeLines(join(codexDir, `${name}.jsonl`), [
    { type: "session_meta", timestamp: at(started), payload: { session_id: name, cwd } }, ...rows,
  ]);
  const child = (name: string, cwd: string, started: number) => codex(name, cwd, started, [
    { type: "turn_context", timestamp: at(started + 1), payload: { model: "gpt-6-luna", effort: "high" } },
    { type: "token_usage_record", timestamp: at(started + 2), payload: { response_id: `${name}-cost`, model: "gpt-6-luna", usage: { input_tokens: 1000, cached_input_tokens: 0, cache_write_input_tokens: 0, output_tokens: 100, total_tokens: 1100 } } },
  ]);
  codex("sol-session", "/repo/sol", 0, [
    { type: "turn_context", timestamp: at(1), payload: { model: "gpt-6-sol", effort: "high" } },
    { type: "response_item", timestamp: at(2), payload: { type: "function_call", name: "shell", call_id: "unrelated-loop-end", arguments: "{}" } },
    { type: "response_item", timestamp: at(40), payload: { type: "function_call_output", call_id: "unrelated-loop-end", output: "FUNDO=worktree removed" } },
  ]);
  child("codex-orca-parent", "/tmp/cvg-wt-codex-orca", 5);
  child("codex-session-parent", "/tmp/cvg-wt-codex-session", 10);
  codex("codex-no-birth", "/tmp/cvg-wt-codex-no-birth", 15, [
    { type: "turn_context", timestamp: at(16), payload: { model: "gpt-6-luna", effort: "high" } },
    { type: "token_usage_record", timestamp: at(17), payload: { response_id: "no-birth-cost", model: "gpt-6-luna", usage: { input_tokens: 1000, cached_input_tokens: 0, cache_write_input_tokens: 0, output_tokens: 100, total_tokens: 1100 } } },
    { type: "event_msg", timestamp: at(30), payload: { type: "task_complete" } },
  ]);
  child("codex-ambiguous-a", "/tmp/cvg-wt-codex-ambiguous", 20);
  child("codex-ambiguous-b", "/tmp/cvg-wt-codex-ambiguous", 25);
  const birth = join(dir, "nascimentos.jsonl");
  writeFileSync(birth, [
    { papel: "supervisor", motor: "codex", sessao: "sol-session", nome: "Sol", especialista: ESP, orca: "orca-parent" },
    { pasta: "/tmp/cvg-wt-codex-orca", papel: "executor", pai: "orca-parent", especialista: "agentspec:python:python-developer" },
    { pasta: "/tmp/cvg-wt-codex-session", papel: "executor", pai: "sol-session", especialista: "agentspec:python:python-developer" },
    { pasta: "/tmp/cvg-wt-codex-ambiguous", papel: "executor", pai: "sol-session", especialista: "agentspec:python:python-developer" },
  ].map((r) => JSON.stringify(r)).join("\n") + "\n");
  const { db } = await ingest(config(dir, { codex_roots: [codexDir], nascimentos: birth }));
  const ids = Object.fromEntries(listRuns(db).map((r) => [r.externalId, r.id]));
  const tree = runTree(db, ids["sol-session"]!);
  const nodes = new Map(tree.nodes.map((n) => [n.externalId, n]));
  const edges = db.raw.prepare("SELECT f.external_id AS sender, t.external_id AS target, e.inferred FROM edge e JOIN run f ON f.id=e.from_id JOIN run t ON t.id=e.to_id WHERE e.kind='spawn'").all();
  expect(edges).toEqual([
    { sender: "sol-session", target: "codex-orca-parent", inferred: 0 },
    { sender: "sol-session", target: "codex-session-parent", inferred: 0 },
  ]);
  for (const id of ["codex-orca-parent", "codex-session-parent"]) {
    const node = nodes.get(id)!;
    expect([node.papel, node.especialista]).toEqual(["worker", "agentspec:python:python-developer"]);
    expect(Number(node.own.nanoUsd)).toBeGreaterThan(0);
    const markup = renderToStaticMarkup(createElement(AgentCard, { node, subtreeRunning: false, inferida: false }));
    expect(markup).toContain("python-developer");
    expect(markup).toMatch(/US\$|USD|\$/);
  }
  for (const id of ["codex-no-birth", "codex-ambiguous-a", "codex-ambiguous-b"]) {
    const run = db.raw.prepare("SELECT papel, especialista FROM run WHERE external_id = ?").get(id);
    expect(run).toEqual({ papel: null, especialista: null });
  }
  db.close();
});
