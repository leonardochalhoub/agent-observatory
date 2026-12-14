import { join } from "node:path";
import { asstRow, expect, expectUsd, node, openRun, S, SUB, test, writeRows } from "./app";

test("E-LIVE linha acrescentada aparece em até 3 s, sem mover os nós e sem recarregar", async ({ page, start }) => {
  const app = await start();
  const subscribed = page.waitForRequest((r) => r.url().includes("/api/stream"));
  await openRun(page, app, "sup-main");
  await (await subscribed).response();
  await expect(page.getByTestId("node")).toHaveCount(3);
  await expectUsd(node(page, "sup-main").getByTestId("node-subtree-usd"), SUB["sup-main"].subtree.nanoUsd);
  const ids = ["sup-main", "agent-sup-a", "agent-sup-b"];
  const positions = () => Promise.all(ids.map(async (id) => {
    const b = (await node(page, id).boundingBox())!;
    return [Math.round(b.x), Math.round(b.y)];
  }));
  // espera o enquadramento inicial do grafo assentar
  let before = await positions();
  await expect.poll(async () => {
    const now = await positions();
    const same = JSON.stringify(now) === JSON.stringify(before);
    before = now;
    return same;
  }, { intervals: [300] }).toBe(true);
  await page.evaluate(() => ((window as any).__semRecarga = true));

  // opus: 100.000 de saída = US$ 2,00
  writeRows(join(app.dir, "claude", "f-sup", "sup-main.jsonl"), [asstRow("sup-main", "2026-12-12T13:21:00.000Z", "msg-live", 100_000, "claude-opus-5-5")]);
  const appended = Date.now();
  await expectUsd(node(page, "sup-main").getByTestId("node-subtree-usd"), SUB["sup-main"].subtree.nanoUsd + 2_000_000_000, 3000);
  await expectUsd(node(page, "sup-main").getByTestId("node-own-usd"), S["sup-main"].nanoUsd + 2_000_000_000, Math.max(1, 3000 - (Date.now() - appended)));
  expect(await positions()).toEqual(before);
  expect(await page.evaluate(() => (window as any).__semRecarga)).toBe(true);
});
