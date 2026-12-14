import { expect, node, test } from "./app";

test("cartão do juiz mostra a sessão casada, ou 'não registrado' com o motivo", async ({ page, start }) => {
  const app = await start();
  const { runs } = await app.json("/api/runs");
  const judge = runs.find((r: any) => r.source === "fabrica" && r.role === "judge");
  const boss = runs.find((r: any) => r.role === "supervisor" && r.source === "fabrica" && r.taskId === judge.taskId);
  await page.goto(app.url(`/?run=${boss.id}`));
  const card = node(page, judge.externalId);
  const s = judge.session;
  if (s.reason) {
    await expect(card).toContainText("modelo, tokens, custo e effort: não registrado");
    await expect(card).toContainText(`motivo: ${s.reason}`);
  } else {
    await expect(card).toContainText(s.inferred ? "sessão: inferida" : "sessão: identificada pela tarefa");
    await expect(card).toContainText(`modelo: ${s.model ?? "não registrado"}`);
    await expect(card).toContainText("effort: não registrado");
  }
  const a = (await card.boundingBox())!;
  const b = (await node(page, boss.externalId).boundingBox())!;
  expect(a.y + a.height).toBeLessThan(b.y);
});
