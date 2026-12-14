import { expect, node, test } from "./app";

test("nó do juiz mostra o julgamento; Juízes em linha separada do total", async ({ page, start }) => {
  const app = await start();
  const { runs } = await app.json("/api/runs");
  let found: any;
  for (const r of runs.filter((r: any) => r.source === "fabrica" && r.role === "supervisor")) {
    const tree = await app.json(`/api/runs/${r.id}/tree`);
    if (tree.nodes.some((n: any) => n.role === "judge" && n.judgment?.passes === 1)) { found = { r, tree }; break; }
  }
  const judges = found.tree.nodes.filter((n: any) => n.role === "judge");
  const j = judges.find((n: any) => n.judgment?.passes === 1);
  expect(found.tree.judges.agents).toBe(0); // sem chamadas: nada a somar, e nada inventado
  await page.goto(app.url(`/?run=${found.r.id}`));
  const card = node(page, j.externalId);
  await expect(card).toContainText(`veredito: ${j.judgment.verdict}`);
  await expect(card).toContainText("passes: 1");
  await expect(card).toContainText(/início: \d{2}\/\d{2}/);
  await expect(card).toContainText(/duração: \d/);
  await expect(card).toContainText("tipo: não registrado");
  await expect(page.getByTestId("graph-total")).toContainText("Total");
  await expect(page.getByTestId("graph-judges")).toContainText(`Juízes (${judges.length}): custo não registrado`);
  // o cartão do juiz, mais alto, não cobre o do supervisor
  const a = (await card.boundingBox())!;
  const b = (await node(page, found.r.externalId).boundingBox())!;
  expect(a.y + a.height).toBeLessThan(b.y);
});

test("sem juiz chamado não há nó nem linha de juízes", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await expect(page.getByTestId("graph-total")).toContainText("Total");
  await expect(page.getByTestId("graph-judges")).toHaveCount(0);
  await expect(page.getByTestId("graph").getByText("veredito:")).toHaveCount(0);
});
