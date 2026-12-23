// F8b abrir-filho no navegador: /?run=<filha despachada> abre a subárvore dela com a linha "Chamado por <coordenadora>" e link para a raiz.
// Fixtures sintéticas no formato do despacho do Orca. Mensagem esperada na base: "Execução não encontrada." no lugar do grafo (AF-E1).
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
  const w = (name: string, rows: unknown[]) => writeRows(join(dir, "claude", "f-despacho", `${name}.jsonl`), rows);
  w("af-coord", [user("af-coord", 0, "coordene"), asstRow("af-coord", at(5), "ac1", 10), ...tool("af-coord", 90, "ac2", ready("ctx_f1"))]);
  w("af-sup", [user("af-sup", 100, brief("ctx_f1")), asstRow("af-sup", at(105), "as1", 20), ...tool("af-sup", 280, "as2", ready("ctx_f2"))]);
  w("af-w", [user("af-w", 300, brief("ctx_f2")), asstRow("af-w", at(305), "aw1", 40)]);
};

test("AF-E1 a filha abre com os nós dela, sem a coordenadora, e a linha leva à raiz", async ({ page, start }) => {
  const app = await start({ prepare, calls: undefined });
  await page.goto(app.url(`/?run=${app.runId("af-sup")}`));
  await expect(page.getByText("Execução não encontrada.")).toHaveCount(0);
  await page.getByTestId("tab-arquitetura").click();
  await expect(page.getByTestId("graph")).toBeVisible();
  await expect(node(page, "af-sup")).toBeVisible();
  await expect(node(page, "af-w")).toBeVisible();
  await expect(node(page, "af-coord")).toHaveCount(0);
  const parte = page.getByTestId("parte-de");
  await expect(parte).toContainText("Chamado por");
  await expect(parte.getByRole("link")).toHaveAttribute("href", `/?run=${app.runId("af-coord")}`);
});

test("AF-E2 a raiz não tem a linha e o id inexistente segue 'não encontrada'", async ({ page, start }) => {
  const app = await start({ prepare, calls: undefined });
  await page.goto(app.url(`/?run=${app.runId("af-coord")}`));
  await page.getByTestId("tab-arquitetura").click();
  await expect(page.getByTestId("graph")).toBeVisible();
  await expect(node(page, "af-coord")).toBeVisible();
  await expect(page.getByTestId("parte-de")).toHaveCount(0);
  await page.goto(app.url("/?run=999999"));
  await expect(page.getByText("Execução não encontrada.").first()).toBeVisible();
});
