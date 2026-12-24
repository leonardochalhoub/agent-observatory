import { expect, node, test, abrirGrupo, recolher } from "./app";

test("cada agente aparece uma vez: o grupo de 6 lista os 6 no painel, sem nó solto", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("six-main");
  const tree = await app.json(`/api/runs/${id}/tree`);
  expect(tree.nodes).toHaveLength(7);
  await page.goto(app.url(`/?run=${id}`));
  await recolher(page); // F9a: o contêiner dos workers abre aberto; o grupo é o estado recolhido
  await expect(page.getByTestId("node")).toHaveCount(1);
  await expect(page.getByTestId("node-group")).toHaveCount(1);
  await abrirGrupo(page);
  await expect(page.getByTestId("grupo-linha")).toHaveCount(6);
  for (let i = 1; i <= 6; i++) await expect(page.locator(`[data-testid="grupo-linha"][data-external-id="agent-six-${i}"]`)).toHaveCount(1);
});

test("o total não repete o cartão do supervisor, com qualquer número de workers", async ({ page, start }) => {
  const app = await start();
  for (const [name, nodes] of [["solo-main", 1], ["codex-caller", 2], ["sup-main", 3], ["six-main", 7]] as const) {
    await page.goto(app.url(`/?run=${app.runId(name)}`));
    await expect(page.getByTestId("node"), name).toHaveCount(nodes);
    await expect(page.getByTestId("graph-total"), name).toHaveCount(0);
    await expect(node(page, name), name).toContainText(/US\$|equivalente não registrado/);
  }
});

// F71 sobras-do-desenho (folha 5): um cartão só não é ampliado além de 0,8 (openView, anexo M item 4)
test("um cartão só: o zoom do desenho não passa de 0,8", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("solo-main")}`));
  await expect(page.getByTestId("node")).toHaveCount(1);
  // 0,8 é o teto de um cartão só; 1e-6 é a folga de ponto flutuante da matriz do DOM
  await expect.poll(() => page.getByTestId("graph").evaluate((g) => new DOMMatrix(getComputedStyle(g.querySelector<HTMLElement>(".react-flow__viewport")!).transform).a)).toBeLessThanOrEqual(0.8 + 1e-6);
});

test("total e custo dos juízes aparecem só quando trazem valor que nenhum cartão mostra", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("sup-main");
  let change: (tree: any) => void = () => {};
  await page.route(`**/api/runs/${id}/tree`, async (route) => {
    const tree = await (await route.fetch()).json();
    change(tree);
    await route.fulfill({ json: tree });
  });
  const open = async () => {
    await page.goto(app.url(`/?run=${id}`));
    await expect(page.getByTestId("node")).toHaveCount(3);
  };
  change = (t) => (t.total = { ...t.total, nanoUsd: 987e9, missing: 0 });
  await open();
  await expect(page.getByTestId("cab-total")).toContainText("Equivalente em API: ≈ US$ 987,00");
});

test("o total das chamadas não repete custo, e some quando há uma chamada só", async ({ page, start }) => {
  const app = await start();
  for (const name of ["solo-main", "sup-main", "codex-caller"]) {
    const id = app.runId(name);
    const { spans } = await app.json(`/api/runs/${id}/spans`);
    const calls = spans.filter((s: any) => s.kind === "modelo").length;
    await page.goto(app.url(`/?run=${id}`));
    await expect(page.getByTestId("span").first()).toBeVisible();
    const total = page.getByTestId("spans-total");
    await expect(total, name).toHaveCount(calls > 1 ? 1 : 0);
    if (calls > 1) await expect(total, name).toHaveText(/^Total das chamadas: ([\d.]+ tokens|tokens não registrados)$/);
  }
});
