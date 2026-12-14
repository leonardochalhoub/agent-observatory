import { expect, node, test } from "./app";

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
      await expect(node(page, n.externalId)).toContainText(`estado: ${WORD[n.status]}${n.statusInferred ? " (inferido)" : ""}`);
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

test("grafo pequeno não deixa vão até a lista Passos; o grande não passa de 70% da janela", async ({ page, start }) => {
  const app = await start();
  for (const width of [1280, 500]) {
    await page.setViewportSize({ width, height: 1400 });
    for (const run of ["solo-main", "tree-main"]) {
      await page.goto(app.url(`/?run=${app.runId(run)}`));
      await expect(page.getByTestId("node").first()).toBeVisible();
      await expect
        .poll(async () => {
          const box = (await page.getByTestId("graph").boundingBox())!;
          let lowest = 0;
          for (const n of await page.locator(".react-flow__node").all()) {
            const b = (await n.boundingBox())!;
            lowest = Math.max(lowest, b.y + b.height);
          }
          const gap = box.y + box.height - lowest;
          // no mínimo de 360px sobra o que sobrar; fora dele, só a margem
          return box.height <= 980 && gap >= 0 && (gap <= 24 || Math.round(box.height) === 360) ? "ok" : `altura ${box.height}, vão ${gap}`;
        }, { message: `${run} ${width}` })
        .toBe("ok");
    }
  }
  // janela baixa: os 70% mandam sobre o mínimo de 360px
  await page.setViewportSize({ width: 1280, height: 480 });
  await page.goto(app.url(`/?run=${app.runId("solo-main")}`));
  await expect.poll(async () => (await page.getByTestId("graph").boundingBox())!.height).toBeLessThanOrEqual(336);
});
