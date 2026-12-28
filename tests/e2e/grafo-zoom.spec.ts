import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, node, recolher, test } from "./app";

// 48 cópias sintéticas do w2: 51 agentes abaixo do supervisor
const many = (dir: string) => {
  const base = join(dir, "claude/f-tree/tree-main/subagents/agent-tree-w2");
  const jsonl = readFileSync(`${base}.jsonl`, "utf8");
  const meta = readFileSync(`${base}.meta.json`, "utf8");
  for (let i = 10; i < 58; i++) {
    writeFileSync(base.replace("w2", `z${i}`) + ".jsonl", jsonl.replaceAll("tree-w2", `tree-z${i}`).replaceAll("msg-w2", `msg-z${i}`));
    writeFileSync(base.replace("w2", `z${i}`) + ".meta.json", meta.replaceAll("tree-w2", `tree-z${i}`).replaceAll("toolu_w2", `toolu_z${i}`));
  }
};

const width = async (page: Page) => (await node(page, "tree-main").boundingBox())!.width;
const inside = async (page: Page) => {
  const g = (await page.getByTestId("graph").boundingBox())!;
  const boxes = await Promise.all((await page.locator(".react-flow__node").all()).map(async (n) => (await n.boundingBox())!));
  return boxes.filter((b) => b.x >= g.x && b.y >= g.y && b.x + b.width <= g.x + g.width && b.y + b.height <= g.y + g.height).length;
};

test("muitos nós: abre legível no supervisor, botões aproximam, afastam e centralizam tudo; arrastar e rolar movem", async ({ page, start }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const app = await start({ prepare: many });
  const id = app.runId("tree-main");
  const tree = await app.json(`/api/runs/${id}/tree`);
  await page.goto(app.url(`/?run=${id}`));
  await recolher(page); // F9a: os 50 workers abrem um a um; este teste mede o grupo recolhido
  await page.getByRole("button", { name: "Ir ao SUPERVISOR", exact: true }).click();
  // os 50 irmãos viram um grupo (a lista abre no painel): o grafo tem o que sobra
  expect(tree.nodes.length).toBeGreaterThan(50);
  await expect(page.getByTestId("node-group")).toHaveCount(1);

  // abre: texto legível (escala >= 0.85 do conteúdo de 128px do cartão), supervisor centrado e visível
  await expect.poll(() => width(page)).toBeGreaterThanOrEqual(108); // 128px de conteúdo x 0.85
  const g = (await page.getByTestId("graph").boundingBox())!;
  const boss = (await node(page, "tree-main").boundingBox())!;
  expect(Math.abs(boss.x + boss.width / 2 - (g.x + g.width / 2))).toBeLessThan(5);
  expect(boss.y).toBeGreaterThanOrEqual(g.y);
  expect(boss.y + boss.height).toBeLessThanOrEqual(g.y + g.height);

  // os botões ficam na barra própria, fora da caixa dos nós
  await expect(page.getByTestId("graph-controls")).toBeVisible();

  // nenhum cartão sobre outro
  const boxes = await Promise.all((await page.locator(".react-flow__node").all()).map(async (n) => (await n.boundingBox())!));
  for (const [i, a] of boxes.entries())
    for (const b of boxes.slice(i + 1))
      expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);

  const before = await width(page);
  await page.getByRole("button", { name: "Aproximar", exact: true }).press("Enter");
  await expect.poll(() => width(page)).toBeGreaterThan(before * 1.1);
  await page.getByRole("button", { name: "Afastar", exact: true }).click();
  await expect.poll(() => width(page)).toBeLessThan(before * 1.05);
  await page.getByRole("button", { name: "Centralizar tudo", exact: true }).click();
  await expect.poll(() => inside(page)).toBe(await page.locator(".react-flow__node").count());

  // rolar move sem mudar a escala; arrastar também
  await page.getByTestId("graph").scrollIntoViewIfNeeded();
  const at = (await page.getByTestId("graph").boundingBox())!;
  const fitted = await width(page);
  const y = async () => (await node(page, "tree-main").boundingBox())!.y;
  const y0 = await y();
  await page.mouse.move(at.x + 20, at.y + at.height / 2);
  await page.mouse.wheel(0, 100);
  await expect.poll(y).toBeLessThan(y0 - 30);
  expect(await width(page)).toBeCloseTo(fitted, 0);
  const y1 = await y();
  await page.mouse.down();
  await page.mouse.move(at.x + 20, at.y + at.height / 2 + 80, { steps: 5 });
  await page.mouse.up();
  await expect.poll(y).toBeGreaterThan(y1 + 50);
});
