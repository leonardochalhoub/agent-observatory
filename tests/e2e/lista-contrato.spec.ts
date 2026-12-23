import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, REPO, test } from "./app";

test("a lista segue o contrato: run-list envolve os run-item e cada um leva o data-run-id do que abre", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/execucoes"));
  const items = page.getByTestId("run-list").getByTestId("run-item");
  await expect(items.first()).toBeAttached();
  await expect(page.getByTestId("run-list")).toHaveCount(1);
  expect(await items.count()).toBe(await page.getByTestId("run-item").count());
  const pairs = await items.evaluateAll((els) => els.map((e) => [e.getAttribute("data-run-id"), e.querySelector("a")!.getAttribute("href")]));
  for (const [id, href] of pairs) expect(href).toBe(`/?run=${id}`);
});

// sem limite por ação, um controle ausente prende o teste por 4 min e a suíte não termina
test("a suíte limita cada ação a no máximo 10 s", () => {
  const config = readFileSync(join(REPO, "playwright.config.ts"), "utf8");
  const limit = Number(/actionTimeout:\s*([\d_]+)/.exec(config)?.[1]?.replaceAll("_", ""));
  expect(limit).toBeGreaterThan(0);
  expect(limit).toBeLessThanOrEqual(10_000);
});
