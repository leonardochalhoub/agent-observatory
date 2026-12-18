import { expect, node, test } from "./app";

const ICON = { done: "✓", failed: "✕", running: "▶", idle: "○", unknown: "?" } as Record<string, string>;
const WORD = { done: "concluído", failed: "falhou", running: "em andamento", idle: "ocioso", unknown: "desconhecido" } as Record<string, string>;

test("cada nó tem o status da execução, em atributo e em texto; cada ligação diz de quem, para quem e o tipo", async ({ page, start }) => {
  const app = await start();
  const { runs } = await app.json("/api/runs");
  let judged: any;
  for (const r of runs.filter((r: any) => r.source === "fabrica" && r.role === "supervisor")) {
    const tree = await app.json(`/api/runs/${r.id}/tree`);
    if (tree.nodes.some((n: any) => n.role === "judge")) { judged = { id: r.id, tree }; break; }
  }
  const id = app.runId("tree-main");
  for (const { id: run, tree } of [{ id, tree: await app.json(`/api/runs/${id}/tree`) }, judged]) {
    await page.goto(app.url(`/?run=${run}`));
    await expect(page.getByTestId("node")).toHaveCount(tree.nodes.length);
    for (const n of tree.nodes) {
      await expect(node(page, n.externalId)).toHaveAttribute("data-status", n.status);
      // F6c: o estado é uma linha só, "✓ concluído*"; "inferido" fica no title (e na legenda)
      const estado = node(page, n.externalId).getByTestId("node-estado");
      await expect(estado).toHaveText(new RegExp(`^${ICON[n.status]} ${WORD[n.status]}\\*?( \\(inferido\\))?$`));
      if (n.statusInferred) await expect(estado).toHaveAttribute("title", "inferido");
      else await expect(estado).not.toHaveAttribute("title", /./);
    }
    const ext = (i: number) => tree.nodes.find((n: any) => n.id === i).externalId;
    const judges = new Set(tree.nodes.filter((n: any) => n.role === "judge").map((n: any) => n.id));
    const want = [
      ...tree.edges.filter((e: any) => !judges.has(e.from) && !judges.has(e.to)).map((e: any) => `${ext(e.from)}>${ext(e.to)}:${e.kind}`),
      ...[...judges].map((j: any) => `${ext(j)}>${ext(tree.root)}:evaluation`),
    ].sort();
    await expect
      .poll(() => page.getByTestId("edge").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-from")}>${e.getAttribute("data-to")}:${e.getAttribute("data-kind")}`).sort()))
      .toEqual(want);
  }
});
