import type { Page } from "@playwright/test";
import { expect, node, openRun, test } from "./app";

const moving = (page: Page) =>
  page.evaluate(() => [
    ...document.getAnimations().filter((a) => a.playState === "running" && Number(a.effect?.getComputedTiming().endTime) > 10).map((a) => String((a as any).animationName ?? (a as any).transitionProperty)),
    ...[...document.querySelectorAll("animate, animateMotion, animateTransform")].map((e) => e.tagName),
  ]);
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test("E-UI três zonas a 1440 px (duas com o detalhe aberto), folha inferior a 390 px, sem animação e tabela de agentes pelo teclado", async ({ browser, start }) => {
  const app = await start();

  const wide = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  let page = await wide.newPage();
  await openRun(page, app, "sup-main");
  await node(page, "sup-main").click();
  // F6c: com o detalhe aberto a lista some e ficam duas zonas (centro e detalhe); sem o detalhe, as três
  const zones = [page.getByTestId("graph"), page.getByTestId("detail")];
  for (const z of zones) await expect(z).toBeVisible();
  await expect(page.getByTestId("run-list")).toBeHidden();
  const [graph, detail] = await Promise.all(zones.map(async (z) => (await z.boundingBox())!));
  expect(graph!.x + graph!.width).toBeLessThanOrEqual(detail!.x + 1);
  expect(detail!.x + detail!.width).toBeLessThanOrEqual(1441);
  expect(graph!.width).toBeGreaterThanOrEqual(780);
  await page.getByTestId("detail").getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(page.getByTestId("detail")).toHaveCount(0);
  const [list, graph3] = await Promise.all([page.getByTestId("run-list"), page.getByTestId("graph")].map(async (z) => { await expect(z).toBeVisible(); return (await z.boundingBox())!; }));
  expect(list!.x + list!.width).toBeLessThanOrEqual(graph3!.x + 1);
  expect(graph3!.width).toBeGreaterThan(list!.width);
  expect(await moving(page)).toEqual([]);

  await openRun(page, app, "sup-main"); // sem o painel aberto, a única tabela é a de agentes
  await page.getByTestId("tab-tabela").click();
  await expect(page.getByTestId("tab-tabela")).toHaveAttribute("aria-selected", "true");
  const rows = page.locator("table tbody tr");
  await expect(rows).toHaveCount(3);
  await page.getByTestId("tab-tabela").focus();
  const reached = new Set<number>();
  for (let i = 0; i < 80 && reached.size < 3; i++) {
    await page.keyboard.press("Tab");
    const row = await page.evaluate(() => {
      const tr = document.activeElement?.closest("tbody tr");
      return tr ? [...document.querySelectorAll("table tbody tr")].indexOf(tr) : -1;
    });
    if (row >= 0) reached.add(row);
  }
  expect([...reached].sort()).toEqual([0, 1, 2]);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("detail")).toBeVisible();
  await wide.close();

  const narrow = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  page = await narrow.newPage();
  await openRun(page, app, "sup-main");
  await expect.poll(() => noSideScroll(page)).toBeLessThanOrEqual(0);
  await node(page, "sup-main").tap();
  await expect(page.getByTestId("card-open")).toHaveCount(0);
  const sheet = page.getByTestId("detail");
  await expect(sheet).toBeVisible();
  await expect.poll(async () => {
    const b = (await sheet.boundingBox())!;
    return [Math.round(b.x), Math.round(b.width), Math.round(b.y + b.height), b.y > 0];
  }).toEqual([0, 390, 844, true]);
  expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
  expect(await moving(page)).toEqual([]);
  await narrow.close();
});
