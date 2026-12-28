import { join } from "node:path";
import { expect, test } from "vitest";
import { config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 26, 12, 0, s)).toISOString();
const worker = (id: string) =>
  "You are working inside Orca. You are a dispatched worker.\n" +
  "orca_session_id: orca-test\n--task-id task_1 --dispatch-id " + id + "\n=== TASK ===\nPapel: worker Luna | agentspec:python:python-developer\n";

const tool = (session: string, ref: string, output: string) => [
  {
    type: "assistant",
    uuid: session + "-call",
    sessionId: session,
    cwd: "/repo/" + session,
    timestamp: at(90),
    message: {
      id: ref,
      type: "message",
      role: "assistant",
      model: "claude-x",
      content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: "dispatch" } }],
    },
  },
  {
    type: "user",
    uuid: session + "-result",
    sessionId: session,
    cwd: "/repo/" + session,
    timestamp: at(110),
    message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: output }] },
  },
];

test("liga recibo escapado por objeto local e recusa recibos ambíguos", async () => {
  const dir = tmp();
  const claude = (name: string, rows: unknown[]) =>
    writeLines(join(dir, "claude", "p", name + ".jsonl"), rows);
  const validId = "ctx_aa01";
  const invalidId = "ctx_aa02";
  claude("parent-valid", [
    userRow("parent-valid", at(0), "vai"),
    ...tool("parent-valid", "r1", "{\\\"dispatchId\\\":\\\"" + validId + "\\\",\\\"state\\\":\\\"ready\\\"}"),
  ]);
  claude("worker-valid", [userRow("worker-valid", at(100), worker(validId))]);
  claude("parent-ambiguous", [
    userRow("parent-ambiguous", at(0), "vai"),
    ...tool("parent-ambiguous", "r2", "{\"dispatchId\":\"" + invalidId + "\",\"state\":\"failed\"}\n{\"dispatchId\":\"" + invalidId + "\",\"state\":\"ready\"}"),
  ]);
  claude("worker-ambiguous", [userRow("worker-ambiguous", at(100), worker(invalidId))]);

  const { db } = await ingest(config(dir));
  const edges = db.raw.prepare(
    "SELECT f.external_id AS sender, t.external_id AS target, e.origin FROM edge e JOIN run f ON f.id=e.from_id JOIN run t ON t.id=e.to_id WHERE e.kind='spawn' ORDER BY target",
  ).all();
  expect(edges).toEqual([{ sender: "parent-valid", target: "worker-valid", origin: "dispatch" }]);
  db.close();
});
