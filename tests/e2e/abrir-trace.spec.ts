// F9a abrir-trace no navegador: worker e juiz abrem por id; o pai tem título curto; o detalhe leva ao trace; os Passos do worker aparecem.
// Fixtures sintéticas. Mensagens esperadas na base: ATE-1 "Chamado por" com o texto cru do preâmbulo (toHaveText não casa); ATE-2 o botão não existe
// (toBeVisible falha em getByTestId("abrir-trace")); ATE-3 é guarda (passa na base).
import { join } from "node:path";
import { asstRow, expect, node, test, writeRows } from "./app";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
const user = (session: string, s: number, text: string) => ({ type: "user", uuid: `${session}-u${s}`, sessionId: session, cwd: `/home/fake/${session}`, gitBranch: "main", timestamp: at(s), message: { role: "user", content: text } });
const tool = (session: string, s: number, ref: string, output: string) => [
  { ...asstRow(session, at(s), ref, 1), message: { id: ref, model: "claude-x", content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: "x" } }] } },
  { type: "user", uuid: `${ref}-r`, sessionId: session, cwd: `/home/fake/${session}`, gitBranch: "main", timestamp: at(s + 20), message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: output }] } },
];
const brief = (id: string) => `You are working inside Orca. You are a dispatched worker.\n... --task-id task_1 --dispatch-id ${id}`;
const ready = (id: string) => `dispatchId=${id} taskId=task_1 runId=run_1 state=ready agent=claude`;

const prepare = (dir: string) => {
  const w = (name: string, rows: unknown[]) => writeRows(join(dir, "claude", "f-trace", `${name}.jsonl`), rows);
  w("at-coord", [user("at-coord", 0, "MARCADOR-PEDIDO coordene"), asstRow("at-coord", at(5), "ac1", 10), ...tool("at-coord", 90, "ac2", ready("ctx_a1"))]);
  w("at-sup", [user("at-sup", 100, brief("ctx_a1")), asstRow("at-sup", at(105), "as1", 20), ...tool("at-sup", 280, "as2", ready("ctx_b1"))]);
  w("at-w", [user("at-w", 300, brief("ctx_b1")), asstRow("at-w", at(305), "aw1", 40), ...tool("at-w", 310, "aw2", "feito")]);
};

test("ATE-1 o worker abre por id: o pai tem título curto e os Passos dele aparecem", async ({ page, start }) => {
  const app = await start({ prepare, calls: undefined });
  await page.goto(app.url(`/?run=${app.runId("at-w")}`));
  const parte = page.getByTestId("parte-de");
  await expect(parte).toBeVisible();
  await expect(parte).toHaveText(/^Chamado por Claude · /);
  await expect(parte).not.toContainText("You are working inside Orca");
  await expect(parte.getByRole("link")).toHaveAttribute("href", `/?run=${app.runId("at-coord")}`);
  await page.getByTestId("tab-arquitetura").click();
  await expect(page.getByRole("table", { name: "Passos da execução" }).first()).toBeVisible();
  await expect(page.getByTestId("span").first()).toBeVisible();
});

test("ATE-2 'Abrir o trace' no detalhe do worker e do supervisor leva a /?run=<id>; na própria execução não aparece", async ({ page, start }) => {
  const app = await start({ prepare, calls: undefined });
  await page.goto(app.url(`/?run=${app.runId("at-coord")}`));
  await page.getByTestId("tab-arquitetura").click();
  for (const ext of ["at-sup", "at-w"]) {
    await node(page, ext).click();
    const botao = page.getByTestId("abrir-trace");
    await expect(botao).toBeVisible();
    await expect(botao).toHaveText("Abrir o trace");
    await expect(botao).toHaveAttribute("href", `/?run=${app.runId(ext)}`);
    await page.keyboard.press("Escape");
  }
  // na tela do próprio worker, o detalhe dele não repete o botão
  await page.goto(app.url(`/?run=${app.runId("at-w")}`));
  await page.getByTestId("tab-arquitetura").click();
  await node(page, "at-w").click();
  await expect(page.getByTestId("agent-card")).toBeVisible();
  await expect(page.getByTestId("abrir-trace")).toHaveCount(0);
});

// F11 3c: o juiz cujo pai vem por `participated` (sem spawn) agora abre por id; era a guarda "não encontrado" da F9a
test("ATE-3 o juiz com pai só por participated abre por id (F11 3c)", async ({ page, start }) => {
  const app = await start();
  const { runs } = await app.json("/api/runs");
  const juiz = runs.find((r: any) => r.role === "judge");
  expect(juiz).toBeTruthy();
  await page.goto(app.url(`/?run=${juiz.id}`));
  await expect(page.getByTestId("graph")).toBeVisible();
  await expect(page.getByText("Execução não encontrada.")).toHaveCount(0);
});
