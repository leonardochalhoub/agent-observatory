import { expect, node, test } from "./app";

const top = async (l: import("@playwright/test").Locator) => (await l.boundingBox())!.y;

test("lista leva à execução e desenha um nó por agente, em camadas", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("tree-main");
  const tree = await app.json(`/api/runs/${id}/tree`);
  await page.goto(app.url("/"));
  await page.locator(`a[href="/?run=${id}"]`).click();
  await expect(page.getByTestId("graph")).toBeVisible();
  await expect(page.getByTestId("node")).toHaveCount(tree.nodes.length);
  await expect(page.getByTestId("graph-header")).toHaveText(`1 supervisor, ${tree.nodes.length - 1} workers, 0 juízes`);
  for (const e of tree.edges.filter((e: any) => e.kind === "spawn")) {
    const ext = (n: number) => tree.nodes.find((x: any) => x.id === n).externalId;
    expect(await top(node(page, ext(e.to)))).toBeGreaterThan(await top(node(page, ext(e.from))));
  }
  await expect(page.getByTestId("graph").getByText("delegou").first()).toBeVisible();
});

test("juiz fica em cima, ligado ao supervisor; ausente é 'não registrado'", async ({ page, start }) => {
  const app = await start();
  const { runs } = await app.json("/api/runs");
  let found: any;
  for (const r of runs.filter((r: any) => r.source === "fabrica" && r.role === "supervisor")) {
    const tree = await app.json(`/api/runs/${r.id}/tree`);
    if (tree.nodes.some((n: any) => n.role === "judge")) { found = { r, tree }; break; }
  }
  const judges = found.tree.nodes.filter((n: any) => n.role === "judge");
  await page.goto(app.url(`/?run=${found.r.id}`));
  await expect(page.getByTestId("node")).toHaveCount(found.tree.nodes.length);
  await expect(page.getByTestId("graph-header")).toContainText(`${judges.length} juízes`.replace(/^1 juízes$/, "1 juiz"));
  await expect(page.locator(".react-flow__edge")).not.toHaveCount(0);
  await expect(page.getByTestId("graph").getByText("avalia").first()).toBeVisible();
  for (const j of judges) {
    expect(await top(node(page, j.externalId))).toBeLessThan(await top(node(page, found.r.externalId)));
    await expect(node(page, j.externalId)).toContainText("não registrado");
  }
});

test("execução inexistente avisa em vez de desenhar", async ({ page, start }) => {
  const app = await start();
  for (const bad of ["999999", "123a", ""]) {
    await page.goto(app.url(`/?run=${bad}`));
    await expect(page.getByText("Execução não encontrada")).toBeVisible();
    await expect(page.getByTestId("graph")).toHaveCount(0);
    await expect(page.locator(".stale")).toHaveCount(0);
  }
});

test("id que a lista não mostra (juiz, executor, filho) não abre grafo", async ({ page, start }) => {
  const app = await start();
  const { runs } = await app.json("/api/runs");
  await page.goto(app.url("/"));
  await expect(page.locator('a[href^="/?run="]').first()).toBeVisible();
  const listed = await page.locator('a[href^="/?run="]').evaluateAll((as) => as.map((a) => a.getAttribute("href")!.slice("/?run=".length)));
  const hidden = runs.filter((r: any) => !listed.includes(String(r.id)));
  const judge = hidden.find((r: any) => r.role === "judge");
  expect(judge).toBeTruthy();
  // um de cada tipo que a lista esconde
  const sample = new Map<string, any>(hidden.map((r: any) => [`${r.source}/${r.kind}/${r.role}`, r]));
  for (const r of [judge, ...sample.values()]) {
    await page.goto(app.url(`/?run=${r.id}`));
    await expect(page.getByText("Execução não encontrada")).toBeVisible();
    await expect(page.getByTestId("graph")).toHaveCount(0);
    await expect(page.locator(".stale")).toHaveCount(0);
  }
});
