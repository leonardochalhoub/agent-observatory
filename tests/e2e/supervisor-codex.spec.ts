import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, node, openCard, openRun, test } from "./app";

const ESP = "agentspec:architect:genai-architect";
const at = (second: number) => new Date(Date.UTC(2026, 11, 26, 12, 59, second)).toISOString();

function scene(dir: string) {
  const codexDir = join(dir, "codex", "sessions");
  mkdirSync(codexDir, { recursive: true });
  const codex = (file: string, name: string, cwd: string, started: number, rows: unknown[]) => writeFileSync(join(codexDir, file), [
    { type: "session_meta", timestamp: at(started), payload: { session_id: name, cwd } }, ...rows,
  ].map((r) => JSON.stringify(r) + "\n").join(""));
  codex("supervisor-sol.jsonl", "sol-session", "/home/fake/sol", 50, [
    { type: "turn_context", timestamp: at(51), payload: { model: "gpt-6.2-sol", effort: "high" } },
    { type: "response_item", timestamp: at(52), payload: { type: "function_call", name: "shell", call_id: "ready-luna", arguments: "{}" } },
    { type: "response_item", timestamp: at(53), payload: { type: "function_call_output", call_id: "ready-luna", output: "dispatchId=ctx_ab12 taskId=task_1 state=ready agent=codex" } },
    { type: "token_usage_record", timestamp: at(54), payload: { response_id: "sol-cost", model: "gpt-6.2-sol", usage: { input_tokens: 500, cached_input_tokens: 0, cache_write_input_tokens: 0, output_tokens: 50, total_tokens: 550 } } },
  ]);
  codex("worker-luna.jsonl", "luna-session", "/tmp/cvg-wt-luna", 55, [
    { type: "response_item", timestamp: at(55), payload: { type: "message", role: "user", content: [{ text: "You are working inside Orca. You are a dispatched worker.\n--task-id task_1 --dispatch-id ctx_ab12\n=== TASK ===\nPapel: worker Luna | agentspec:python:python-developer\nFaça o trabalho." }] } },
    { type: "turn_context", timestamp: at(56), payload: { model: "gpt-6-luna", effort: "high" } },
    { type: "token_usage_record", timestamp: at(57), payload: { response_id: "luna-cost", model: "gpt-6-luna", usage: { input_tokens: 1000, cached_input_tokens: 0, cache_write_input_tokens: 0, output_tokens: 100, total_tokens: 1100 } } },
    { type: "event_msg", payload: { type: "task_started" } },
  ]);
  const birth = join(dir, "nascimentos.jsonl");
  writeFileSync(birth, [
    { papel: "supervisor", motor: "codex", sessao: "sol-session", nome: "Sol", especialista: ESP, orca: "orca-test" },
    { pasta: "/tmp/cvg-wt-luna", papel: "executor", pai: "sol-session", esforco: "high" },
  ].map((r) => JSON.stringify(r) + "\n").join(""));
  const cfgPath = join(dir, "observatory.json");
  const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
  cfg.nascimentos = birth;
  writeFileSync(cfgPath, JSON.stringify(cfg));
}

test("Sol Codex e WORKER Codex Luna em andamento aparecem no grafo e no cartão com custo próprio", async ({ page, start }) => {
  const app = await start({ prepare: scene, env: { OBS_NOW: "2026-12-26T13:00:00.000Z" } });
  await openRun(page, app, "sol-session");
  const sol = node(page, "sol-session");
  const luna = node(page, "luna-session");
  await expect(sol).toContainText("SUPERVISOR");
  await expect(sol).toContainText("Sol");
  await expect(sol).toContainText("próprio: ≈ US$");
  await expect(luna).toContainText("WORKER");
  await expect(luna).toContainText("Luna");
  await expect(luna).toContainText("Em andamento");
  await expect(luna).toContainText("≈ US$");
  await expect(luna).toBeVisible();
  const card = await openCard(page, sol);
  await expect(card).toContainText("Sol");
  await expect(card).toContainText("genai-architect");
  await expect(card).toContainText("Só este agente");
  await expect(card).toContainText("Com os filhos");
  await expect(card).toContainText("US$");
  const workerCard = await openCard(page, luna);
  await expect(workerCard).toContainText("WORKER");
  await expect(workerCard).toContainText("Luna");
  await expect(workerCard).toContainText("Só este agente");
  await expect(workerCard).toContainText("US$");
});
