// F21 folha 2 quem-chamou no navegador: o cabeçalho da execução diz quem a chamou, se foi sem supervisor, e o papel verdadeiro dela.
// Mensagens esperadas na base: a linha diz "Parte de" e a contagem diz sempre "1 supervisor".
import { join } from "node:path";
import { asstRow, expect, node, test, writeRows } from "./app";

const PY = "agentspec:python:python-developer";
const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
const user = (session: string, s: number, content: unknown) => ({ type: "user", uuid: `${session}-u${s}`, sessionId: session, cwd: `/home/fake/${session}`, gitBranch: "main", timestamp: at(s), message: { role: "user", content } });
const comando = (session: string, s: number, saida: string) => [
  asstRow(session, at(s), `${session}-${s}`, 1, "claude-x", [{ type: "tool_use", id: `${session}-${s}`, name: "Bash", input: { command: "x" } }]),
  user(session, s + 20, [{ type: "tool_result", tool_use_id: `${session}-${s}`, content: saida }]),
];
const pedido = (id: string, tarefa: string) => `You are working inside Orca. You are a dispatched worker.\n--task-id t --dispatch-id ${id}\n=== TASK ===\n${tarefa}`;
const pronto = (id: string) => JSON.stringify({ result: { dispatchId: id, state: "ready" } });
const prepare = (dir: string) => {
  const w = (name: string, rows: unknown[]) => writeRows(join(dir, "claude", "qc", `${name}.jsonl`), rows);
  w("qc-conversa", [user("qc-conversa", 0, "MARCADOR conversa comum"), ...comando("qc-conversa", 90, pronto("ctx_c1")), ...comando("qc-conversa", 390, pronto("ctx_c2"))]);
  w("qc-direto", [user("qc-direto", 100, pedido("ctx_c1", `Papel: worker Davi | ${PY}; leia a definição dele.\nFaça x`)), asstRow("qc-direto", at(105), "qd1", 20)]);
  w("qc-sup", [user("qc-sup", 400, pedido("ctx_c2", "Papel: supervisor Caio | agentspec:architect:genai-architect; leia")), ...comando("qc-sup", 490, pronto("ctx_c3"))]);
  w("qc-w", [user("qc-w", 500, pedido("ctx_c3", `Papel: worker Ana | ${PY}; leia`)), asstRow("qc-w", at(505), "qw1", 40)]);
};

test("QT-1 worker chamado direto: diz quem chamou, que foi sem supervisor, e mostra papel e especialista", async ({ page, start }) => {
  const app = await start({ prepare, calls: undefined });
  for (const [w, h] of [[1248, 790], [984, 662]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(app.url(`/?run=${app.runId("qc-direto")}`));
    const parte = page.getByTestId("parte-de");
    await expect(parte).toHaveText(/^Chamado por .+, sem SUPERVISOR$/);
    await expect(parte.getByRole("link")).toHaveAttribute("href", `/?run=${app.runId("qc-conversa")}`);
    await expect(page.getByTestId("cab-contagem")).toHaveText("1 WORKER");
    await expect(node(page, "qc-direto").getByTestId("node-especialista")).toHaveText("python-developer · AgentSpec");
    await expect(page.getByText(/conversa direta|não declarado/)).toHaveCount(0);
  }
});

test("QT-2 worker de um supervisor, e o próprio supervisor: quem chamou, sem o aviso", async ({ page, start }) => {
  const app = await start({ prepare, calls: undefined });
  await page.goto(app.url(`/?run=${app.runId("qc-w")}`));
  await expect(page.getByTestId("parte-de")).toHaveText(/^Chamado por .+/);
  await expect(page.getByTestId("parte-de")).not.toContainText("sem SUPERVISOR");
  await page.goto(app.url(`/?run=${app.runId("qc-sup")}`));
  await expect(page.getByTestId("cab-contagem")).toHaveText("1 SUPERVISOR · 1 WORKER · 0 JUÍZES");
  await expect(page.getByTestId("parte-de")).not.toContainText("sem SUPERVISOR");
});

test("QT-3 conversa comum que chamou agentes: a contagem não inventa supervisor sozinho", async ({ page, start }) => {
  const app = await start({ prepare, calls: undefined });
  await page.goto(app.url(`/?run=${app.runId("qc-conversa")}`));
  await expect(page.getByTestId("parte-de")).toHaveCount(0);
  await expect(page.getByTestId("cab-contagem")).toHaveText("1 SUPERVISOR · 3 WORKERS · 0 JUÍZES");
});
