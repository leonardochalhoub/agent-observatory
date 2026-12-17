import { expect, node, openRun, test } from "./app";

test("GA-1 clique no nó abre o painel uma vez, com o foco no título e o cartão do agente dentro; Esc devolve o foco ao nó", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  await node(page, "tree-main").click();
  const painel = page.getByTestId("detail");
  await expect(painel).toHaveCount(1);
  await expect(painel.getByTestId("agent-card")).toHaveCount(1);
  await expect(page.getByTestId("agent-card")).toHaveCount(1);
  const titulo = painel.locator("h2");
  await expect(titulo).toHaveAttribute("tabindex", "-1");
  await expect(titulo).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(painel).toHaveCount(0);
  await expect(page.locator('.react-flow__node:focus [data-testid="node"]')).toHaveAttribute("data-external-id", "tree-main");
});

for (const tecla of ["Enter", " "]) {
  test(`GA-2 ${tecla === " " ? "Espaço" : tecla} no nó abre o painel e foca o título, também na segunda vez`, async ({ page, start }) => {
    const app = await start();
    await openRun(page, app, "tree-main");
    const no = page.locator(".react-flow__node").filter({ has: node(page, "tree-main") });
    for (let vez = 0; vez < 2; vez++) {
      await expect(async () => {
        await no.press(tecla, { timeout: 2_000 });
        await expect(page.getByTestId("detail").locator("h2")).toBeFocused({ timeout: 1_000 });
      }).toPass({ timeout: 30_000 });
    }
    await expect(page.getByTestId("detail")).toHaveCount(1);
  });
}

test("GA-3 a 390, um toque na linha da árvore abre o painel do agente; Fechar devolve o foco à linha", async ({ browser, start }) => {
  const app = await start();
  const movel = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await movel.newPage();
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  const linha = page.locator('[data-testid="tree-item"][data-tree-id="agent-tree-w1"]').getByRole("button");
  await expect(linha).toHaveCount(1);
  expect((await linha.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await linha.tap();
  await expect(page.getByTestId("detail").locator("h2")).toBeFocused();
  await expect(page.getByTestId("detail").getByTestId("card-own")).toBeVisible();
  await page.getByTestId("detail").getByRole("button", { name: "Fechar", exact: true }).tap();
  await expect(page.getByTestId("detail")).toHaveCount(0);
  await expect(linha).toBeFocused();
  await movel.close();
});

test("GA-4 a 390, um toque no nó abre o painel direto, sem botão intermediário", async ({ browser, start }) => {
  const app = await start();
  const movel = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await movel.newPage();
  await openRun(page, app, "tree-main");
  await node(page, "tree-main").tap();
  await expect(page.getByTestId("detail").getByTestId("agent-card")).toBeVisible();
  await expect(page.getByTestId("card-open")).toHaveCount(0);
  await movel.close();
});
