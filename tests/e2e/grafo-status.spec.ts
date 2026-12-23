import { expect, node, test } from "./app";

// o estado de hoje sem o servidor: terminar sem prova nunca é concluído (F18a)
const LINHA = (n: any) => (n.status === "done" && !n.statusInferred ? "✓ Concluído" : n.status === "running" ? "● Em andamento" : n.status === "idle" ? "○ Ocioso" : n.status === "failed" ? "✕ Com erro" : "– Sem resultado");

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
      // F18a: o estado é uma linha só, ícone e texto, sem asterisco; o title traz o motivo ou a prova
      const estado = node(page, n.externalId).getByTestId("node-estado");
      await expect(estado).toHaveText(LINHA(n));
      await expect(estado).toHaveAttribute("title", /./);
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
