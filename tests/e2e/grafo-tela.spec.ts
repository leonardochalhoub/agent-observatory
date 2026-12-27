import { expect, node, test } from "./app";

const top = async (l: import("@playwright/test").Locator) => (await l.boundingBox())!.y;

test("lista leva à execução e desenha um nó por agente, em camadas", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("tree-main");
  const tree = await app.json(`/api/runs/${id}/tree`);
  await page.goto(app.url("/execucoes"));
  await page.locator(`a[href="/?run=${id}"]`).click();
  await expect(page.getByTestId("graph")).toBeVisible();
  await expect(page.getByTestId("node")).toHaveCount(tree.nodes.length);
  await expect(page.getByTestId("cab-contagem")).toHaveText(/^1 SUPERVISOR · \d+ WORKERS? · 0 JUÍZES$/);
  for (const e of tree.edges.filter((e: any) => e.kind === "spawn")) {
    const ext = (n: number) => tree.nodes.find((x: any) => x.id === n).externalId;
    expect(await top(node(page, ext(e.to)))).toBeGreaterThan(await top(node(page, ext(e.from))));
  }
  await expect(page.locator('[data-testid="edge"][aria-label="delegou"]').first()).toBeAttached();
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
  await expect(page.getByTestId("cab-contagem")).toContainText(/\d+ (JUIZ|JUÍZES)/);
  await expect(page.locator(".react-flow__edge")).not.toHaveCount(0);
  await expect(page.locator('[data-testid="edge"][aria-label="avaliação"]').first()).toBeAttached();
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

test("raízes e despachadas abrem por id mesmo fora da primeira página; outros ids ficam sem grafo", async ({ page, start }) => {
  const app = await start();
  const { runs } = await app.json("/api/runs");
  await page.goto(app.url("/execucoes"));
  await expect(page.locator('a[href^="/?run="]').first()).toBeVisible();
  const listed = await page.locator('a[href^="/?run="]').evaluateAll((as) => as.map((a) => a.getAttribute("href")!.slice("/?run=".length)));
  // F12b: o registro da Fábrica (supervisor) sai da lista, mas abre por id (detalhe "registro da fábrica sem sessão"); os demais seguem sem grafo
  const hidden = runs.filter((r: any) => !listed.includes(String(r.id)) && !(r.source === "fabrica" && r.role === "supervisor"));
  const judge = hidden.find((r: any) => r.role === "judge");
  expect(judge).toBeTruthy();
  // um de cada tipo que a lista esconde
  const sample = new Map<string, any>(hidden.map((r: any) => [`${r.source}/${r.kind}/${r.role}`, r]));
  // F8b + F9a: toda execução com mãe por spawn (worker, juiz, subagente, supervisor despachado) abre por id com a linha "Chamado por"; a que não tem mãe segue sem grafo
  const despachada = async (r: any) => !!(await app.json(`/api/runs?id=${r.id}&limit=1`)).runs[0]?.parte;
  for (const r of [judge, ...sample.values()]) {
    await page.goto(app.url(`/?run=${r.id}`));
    if (await despachada(r)) {
      await expect(page.getByTestId("parte-de")).toBeVisible();
      await expect(page.getByText("Execução não encontrada")).toHaveCount(0);
      continue;
    }
    // Uma raiz pode estar fora das linhas visíveis por paginação ou período.
    if (!r.child && (r.kind === "main" || r.kind === "bot")) {
      await expect(page.getByTestId("graph")).toBeVisible();
      continue;
    }
    await expect(page.getByText("Execução não encontrada")).toBeVisible();
    await expect(page.getByTestId("graph")).toHaveCount(0);
    await expect(page.locator(".stale")).toHaveCount(0);
  }
});
