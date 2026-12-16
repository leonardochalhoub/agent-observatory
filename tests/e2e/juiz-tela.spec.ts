import { expect, node, test } from "./app";

test("nó do juiz mostra o julgamento; sem total repetido", async ({ page, start }) => {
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
  const no = node(page, j.externalId);
  await no.hover();
  const card = page.getByTestId("agent-card");
  await expect(card).toContainText(`veredito: ${j.judgment.verdict}`);
  await expect(card).toContainText("passes: 1");
  await expect(card).toContainText(/início: \d{2}\/\d{2}/);
  await expect(card).toContainText(/duração: \d/);
  await expect(card).toContainText("tipo: não registrado");
  // juízes sem chamada: total e soma dos juízes repetiriam o que os cartões já dizem
  await expect(page.getByTestId("graph-total")).toHaveCount(0);
  await expect(page.getByTestId("graph-judges")).toHaveCount(0);
  // o cartão do juiz, mais alto, não cobre o do supervisor
  await page.mouse.move(0, 0);
  await page.keyboard.press("Escape");
  const a = (await no.boundingBox())!;
  const b = (await node(page, found.r.externalId).boundingBox())!;
  expect(a.y + a.height).toBeLessThan(b.y);
});

test("sem juiz chamado não há nó nem linha de juízes", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await expect(page.getByTestId("graph-total")).toHaveCount(0);
  await expect(page.getByTestId("graph-judges")).toHaveCount(0);
  await expect(page.getByTestId("graph").getByText("veredito:")).toHaveCount(0);
});

test("custo dos juízes só aparece se não repetir o cartão de um juiz", async ({ page, start }) => {
  const app = await start();
  const { runs } = await app.json("/api/runs");
  let id = 0;
  for (const r of runs.filter((r: any) => r.source === "fabrica" && r.role === "supervisor")) {
    const tree = await app.json(`/api/runs/${r.id}/tree`);
    if (tree.nodes.some((n: any) => n.role === "judge")) { id = r.id; break; }
  }
  let onCard = false;
  await page.route(`**/api/runs/${id}/tree`, async (route) => {
    const tree = await (await route.fetch()).json();
    tree.judges = { ...tree.judges, nanoUsd: 5e9, missing: 0 };
    tree.total = { ...tree.total, nanoUsd: 12e9, missing: 0 };
    if (onCard) tree.nodes.find((n: any) => n.role === "judge").own = tree.judges;
    await route.fulfill({ json: tree });
  });
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByTestId("cab-total")).toContainText("Equivalente em API: ≈ US$ 12,00");
  await expect(page.getByTestId("graph-judges")).toHaveCount(0);
  await expect(page.getByTestId("graph-total")).toHaveCount(0);
  onCard = true;
  await page.reload();
  await expect(page.getByTestId("cab-total")).toBeVisible();
  await expect(page.getByTestId("graph-judges")).toHaveCount(0);
});
