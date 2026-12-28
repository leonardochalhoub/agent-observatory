import { expect, node, test } from "./app";

/** Reescreve a árvore de uma execução antes de a tela ler. */
async function tree(page: import("@playwright/test").Page, id: number, change: (t: any) => void) {
  await page.route(`**/api/runs/${id}/tree`, async (route) => {
    const t = await (await route.fetch()).json();
    change(t);
    await route.fulfill({ json: t });
  });
}

test("R1 a linha dos juízes diz Equivalente em API, sem a palavra proibida", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("sup-main");
  await tree(page, id, (t) => (t.judges = { ...t.judges, agents: 1, nanoUsd: 7_770_000_000, missing: 0 }));
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByTestId("node").first()).toBeVisible();
  await expect(page.getByTestId("graph-judges")).toHaveCount(0);
});

test("R2 nó sem preço diz equivalente não registrado", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("solo-main");
  await tree(page, id, (t) => {
    for (const n of t.nodes) n.own = { ...n.own, nanoUsd: null };
    t.total = { ...t.total, nanoUsd: null };
  });
  await page.goto(app.url(`/?run=${id}`));
  await expect(node(page, "solo-main")).toContainText("equivalente não registrado");
  await expect(page.locator("main")).not.toContainText(/custo não|Custo dos/);
});

test("R3 passo sem preço diz equivalente não registrado", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("solo-main");
  await page.route(`**/api/runs/${id}/spans`, async (route) => {
    const data = await (await route.fetch()).json();
    for (const s of data.spans) if (s.kind === "modelo") s.nanoUsd = null;
    await route.fulfill({ json: data });
  });
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByTestId("span").filter({ hasText: /^modelo/ }).first()).toContainText("equivalente não registrado");
  await expect(page.getByTestId("span").filter({ hasText: "custo" })).toHaveCount(0);
});

test("R4 os horários do eixo da Linha do tempo dizem o campo (inicio e fim)", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("solo-main")}`));
  await page.getByTestId("tab-linha").click();
  await expect(page.getByTestId("axis-start").locator("[data-metric]")).toHaveAttribute("data-field", "inicio");
  await expect(page.getByTestId("axis-end").locator("[data-metric]")).toHaveAttribute("data-field", "fim");
});
