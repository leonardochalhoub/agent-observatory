// F9a workers-um-a-um: o grafo mostra um retângulo por worker (nome, especialidade, modelo · esforço, estado, custo) num contêiner
// "N workers" que começa aberto e se recolhe pelo teclado; clicar no retângulo abre o detalhe direto. Fixture "six-main" (6 workers).
// Mensagens esperadas na base (medidas): WU-1 `expect(locator).toHaveCount(expected)` com 1 nó e 1 grupo no grafo; WU-2 não acha `workers-toggle`;
// WU-3 não acha `node-especialista`; WU-4 e WU-5 `workers-toggle` não achado; WU-6 guarda (passa na base); WU-7 contagem de nós (1 e não 9).
import { expect, node, test } from "./app";

const curta = (n: any) => (n.especialista ? `${String(n.especialista).split(":").pop()}${n.catalogo ? ` · ${n.catalogo}` : ""}` : n.semEspecialista);

test("WU-1 um retângulo por worker, sem grupo de workers, e o contêiner começa aberto", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("six-main");
  const tree = await app.json(`/api/runs/${id}/tree`);
  const workers = tree.nodes.filter((n: any) => n.id !== tree.root && n.role !== "judge");
  expect(workers).toHaveLength(6);
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByTestId("node")).toHaveCount(7);
  await expect(page.getByTestId("node-group")).toHaveCount(0);
  for (const w of workers) await expect(node(page, w.externalId)).toBeVisible();
  const toggle = page.getByTestId("workers-toggle");
  await expect(toggle).toHaveCount(1);
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(toggle).toContainText("6 WORKERS");
});

test("WU-2 a face do worker tem nome, especialidade, modelo · esforço, estado e custo", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("six-main");
  const tree = await app.json(`/api/runs/${id}/tree`);
  await page.goto(app.url(`/?run=${id}`));
  for (const w of tree.nodes.filter((n: any) => n.id !== tree.root && n.role !== "judge")) {
    const no = node(page, w.externalId);
    await expect(no.getByTestId("node-especialista")).toHaveText(curta(w));
    await expect(no.getByTestId("node-estado")).toBeVisible();
    await expect(no.getByTestId("node-own-usd")).toBeVisible();
    // o nome curto fica à vista ("Haiku 5.5"); o técnico, na dica do mouse
    await expect(no).toContainText(w.model?.replace(/^claude-([a-z])([a-z]+)-(\d+)-(\d+)$/, (_: string, a: string, b: string, n: string, k: string) => `${a.toUpperCase()}${b} ${n}.${k}`) ?? "não registrado");
    await expect(no).toContainText(w.name);
  }
  // o supervisor também mostra o especialista (ou o que ele é), nunca "não declarado"
  await expect(node(page, "six-main").getByTestId("node-especialista")).toHaveText(curta(tree.nodes.find((n: any) => n.id === tree.root)));
});

test("WU-3 o contêiner recolhe e abre pelo teclado; recolhido, volta o grupo 'Ver os 6'", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("six-main")}`));
  const toggle = page.getByTestId("workers-toggle");
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByTestId("node-group")).toHaveCount(1);
  await expect(page.getByTestId("node-group")).toContainText("Ver os 6");
  await expect(page.getByTestId("node")).toHaveCount(1);
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("node-group")).toHaveCount(0);
  await expect(page.getByTestId("node")).toHaveCount(7);
});

test("WU-4 clicar no retângulo abre o detalhe do worker direto, sem lista de grupo", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("six-main")}`));
  await expect(page.getByTestId("workers-toggle")).toBeVisible();
  await node(page, "agent-six-3").click();
  await expect(page.getByTestId("agent-card")).toBeVisible();
  await expect(page.getByTestId("grupo-lista")).toHaveCount(0);
});

test("WU-5 a 390 px não há rolagem horizontal fora do grafo, com o contêiner aberto", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(app.url(`/?run=${app.runId("six-main")}`));
  await page.getByRole("button", { name: "Abrir o grafo", exact: true }).click();
  await page.locator(".barra-mais").click();
  await expect(page.getByTestId("workers-toggle")).toBeVisible();
  const { rolagem, largura } = await page.evaluate(() => ({ rolagem: document.documentElement.scrollWidth, largura: window.innerWidth }));
  expect(rolagem).toBeLessThanOrEqual(largura);
});

test("WU-6 (guarda) os totais não mudam: o total da raiz é o de antes, com os 6 workers", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("six-main");
  const tree = await app.json(`/api/runs/${id}/tree`);
  const soma = tree.nodes.reduce((s: number, n: any) => s + (n.own.tokens.total ?? 0), 0);
  expect(tree.total.tokens.total).toBe(soma);
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByTestId("graph")).toBeVisible();
});

// F9a sub-workers: o que um worker delegou aparece num retângulo abaixo dele, com a aresta "delegou"; quem não delegou não ganha nó vazio.
// Árvore sintética por mock da resposta da árvore (mesma técnica de grafo-layout.spec.ts), com 6 workers do mesmo papel e 2 sub-workers do primeiro.
test("WU-7 sub-worker abaixo do worker que o chamou, com a aresta delegou, e sem nó vazio nos outros", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const extra = (id: number, ext: string, over: object) => ({ ...boss, id, externalId: ext, name: ext, hasChildren: false, judgment: null, role: null, ...over });
    const workers = Array.from({ length: 6 }, (_, i) => extra(5000 + i, `w${i}`, { papel: "worker", hasChildren: i === 0 }));
    const subs = [0, 1].map((i) => extra(6000 + i, `s${i}`, { papel: "sub-worker" }));
    await route.fulfill({
      json: {
        ...tree,
        nodes: [{ ...boss, hasChildren: true }, ...workers, ...subs],
        edges: [...workers.map((w) => ({ from: tree.root, to: w.id, kind: "spawn" })), ...subs.map((s) => ({ from: 5000, to: s.id, kind: "spawn" }))],
      },
    });
  });
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await expect(page.getByTestId("node")).toHaveCount(9);
  await expect(page.getByTestId("node-group")).toHaveCount(0);
  const topo = async (ext: string) => (await node(page, ext).boundingBox())!;
  const w0 = await topo("w0");
  for (const s of ["s0", "s1"]) expect((await topo(s)).y).toBeGreaterThan(w0.y + w0.height - 1);
  await expect(page.locator('[data-testid="edge"][data-from="w0"][data-to="s0"]')).toHaveCount(1);
  await expect(page.locator('[data-testid="edge"][data-from="w0"][data-to="s1"]')).toHaveCount(1);
  await expect(page.locator('[data-testid="edge"][data-from="w3"]')).toHaveCount(0);
});
