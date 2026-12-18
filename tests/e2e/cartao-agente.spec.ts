import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, node, test } from "./app";

// acrescenta à sessão do w2 uma chamada com o contexto pedido (entrada + cache lido + cache escrito)
const call = (input: number) => (dir: string) => {
  const file = join(dir, "claude/f-tree/tree-main/subagents/agent-tree-w2.jsonl");
  const last = JSON.parse(readFileSync(file, "utf8").trim().split("\n").at(-1)!);
  last.uuid = `ctx-${input}`;
  last.message.id = `msg-ctx-${input}`;
  last.message.usage = { input_tokens: input, output_tokens: 1, cache_read_input_tokens: 1000, cache_creation_input_tokens: 500 };
  appendFileSync(file, JSON.stringify(last) + "\n");
};

test("com filhos tem próprio e total; sem filhos um custo só e nenhum texto 'sem workers'", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  const boss = node(page, "tree-main");
  await expect(boss).toContainText("próprio: ≈ US$");
  await expect(boss).toContainText("com os filhos: ≈ US$");
  await expect(boss).not.toContainText("sem workers");
  await expect(boss).toContainText("claude-opus-5 · ");
  await boss.click();
  await expect(page.getByTestId("agent-card")).toContainText("temperatura: 1,0 · padrão da API");
  await expect(page.getByTestId("agent-card")).toContainText("contexto máximo: 1.000");
  await page.keyboard.press("Escape");
  await expect(boss).not.toContainText(">200k");
  const leaf = node(page, "agent-tree-neto");
  await expect(leaf).not.toContainText("sem workers");
  await expect(leaf).not.toContainText("com os filhos");
  await expect(leaf).not.toContainText("próprio:");
  await leaf.click();
  await expect(page.getByTestId("agent-card")).toContainText("contexto máximo: 100.001");
  await node(page, "agent-tree-w2").click();
  await expect(page.getByTestId("agent-card")).toContainText("contexto máximo: não registrado");
  await page.keyboard.press("Escape");

  const boxes = await Promise.all((await page.getByTestId("node").all()).map(async (n) => (await n.boundingBox())!));
  for (const [i, a] of boxes.entries())
    for (const b of boxes.slice(i + 1))
      expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
});

for (const [input, total, seal] of [[198_500, "200.000", false], [198_501, "200.001", true]] as const)
  test(`contexto ${total}: selo ${seal ? "presente" : "ausente"}`, async ({ page, start }) => {
    const app = await start({ prepare: call(input), calls: undefined });
    await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
    await node(page, "agent-tree-w2").click();
    const card = page.getByTestId("agent-card");
    await expect(card).toContainText(`contexto máximo: ${total}`);
    await expect(card.getByText(">200k")).toHaveCount(seal ? 1 : 0);
  });

test("juiz não é filho: supervisor só com juiz fica 'sem workers' e o juiz não traz a linha", async ({ page, start }) => {
  const app = await start();
  const { runs } = await app.json("/api/runs");
  let found: any;
  for (const r of runs.filter((r: any) => r.source === "fabrica" && r.role === "supervisor")) {
    const tree = await app.json(`/api/runs/${r.id}/tree`);
    if (tree.nodes.some((n: any) => n.role === "judge")) { found = { r, tree }; break; }
  }
  await page.goto(app.url(`/?run=${found.r.id}`));
  const judge = node(page, found.tree.nodes.find((n: any) => n.role === "judge").externalId);
  await judge.click();
  await expect(page.getByTestId("agent-card")).toContainText("temperatura:");
  await expect(judge).not.toContainText("sem workers");
  await expect(judge).not.toContainText("com os filhos");
});
