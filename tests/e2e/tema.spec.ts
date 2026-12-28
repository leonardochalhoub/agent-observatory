import { mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, node, openCard, openFinops, openRun, REPO, test } from "./app";

test("E-TEMA claro e escuro sem violação de contraste, com screenshots fora do git", async ({ browser, start }) => {
  const app = await start();
  const out = join(REPO, "data", "screenshots");
  mkdirSync(out, { recursive: true });
  const backgrounds: Record<string, string> = {};

  for (const scheme of ["light", "dark"] as const) {
    const context = await browser.newContext({ colorScheme: scheme, viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    const check = async (name: string) => {
      const { violations, passes } = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
      expect(passes.length + violations.length, `${scheme} ${name}: axe avaliou texto`).toBeGreaterThan(0);
      expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").flatMap((v) => v.nodes.map((n) => n.html)), `${scheme} ${name}`).toEqual([]);
      const path = join(out, `${name}-${scheme === "light" ? "claro" : "escuro"}.png`);
      const since = Date.now() - 5_000;
      await page.screenshot({ path, fullPage: true });
      expect(statSync(path).mtimeMs).toBeGreaterThan(since);
    };

    await page.goto(app.url("/execucoes"));
    await expect(page.getByTestId("run-item").first()).toBeVisible();
    backgrounds[scheme] = await page.evaluate(() => {
      const solid = [document.body, document.documentElement].map((e) => getComputedStyle(e).backgroundColor).find((c) => c !== "rgba(0, 0, 0, 0)");
      return solid ?? "";
    });
    await check("execucoes");
    await openRun(page, app, "sup-main");
    await check("grafo");
    await openCard(page, node(page, "sup-main"));
    await check("cartao");
    await page.keyboard.press("Escape");
    await node(page, "sup-main").click();
    await expect(page.getByTestId("detail")).toBeVisible();
    await check("detalhe");
    await openFinops(page, app);
    await check("finops");
    await page.goto(app.url("/ingestao"));
    await expect(page.locator("main")).toBeVisible();
    await check("ingestao");

    // o botão grava o tema oposto no <html> e muda o fundo
    const other = scheme === "light" ? "dark" : "light";
    const before = await page.evaluate(() => getComputedStyle(document.body).backgroundColor + getComputedStyle(document.body).color);
    await page.getByTestId("tema").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", other);
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor + getComputedStyle(document.body).color)).not.toBe(before);
    await check(`ingestao-botao-${other}`);
    await context.close();
  }
  expect(backgrounds.light).toBeTruthy();
  expect(backgrounds.dark).not.toBe(backgrounds.light);
});
