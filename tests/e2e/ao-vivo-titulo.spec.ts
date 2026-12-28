// F6b ao-vivo-titulo: o estado ("ao vivo" / "dados de hh:mm:ss") fica na faixa (tarefa 327); o cabeçalho da execução tem até 3 linhas e até 120 px a 1280x720.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const abrir = async (browser: any, app: any, w: number, h: number) => {
  const page: Page = await (await browser.newContext({ colorScheme: "light", viewport: { width: w, height: h } })).newPage();
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await expect(page.getByTestId("cab-total")).toBeVisible();
  await expect(page.locator(".ao-pilula")).toBeVisible();
  await page.mouse.move(0, 0);
  return page;
};
const PORTES = [[1280, 720], [1440, 900]] as const;

test("AT-1: a 1280 e a 1440 o estado fica na faixa, fora do cabeçalho da execução, com a hora dos dados", async ({ browser, start }) => {
  const app = await start();
  for (const [w, h] of PORTES) {
    const page = await abrir(browser, app, w, h);
    await expect(page.locator("[data-testid=faixa] .ao-pilula"), `${w}: texto do estado`).toHaveText(/Ao vivo.*dados de \d{2}:\d{2}:\d{2}/);
    await expect(page.getByTestId("run-cabecalho").locator(".ao-vivo")).toHaveCount(0);
  }
});

test("AT-2: a 1280 e a 1440 o cabeçalho tem no máximo 3 linhas visuais", async ({ browser, start }) => {
  const app = await start();
  for (const [w, h] of PORTES) {
    const page = await abrir(browser, app, w, h);
    const linhas = await page.getByTestId("run-cabecalho").evaluate((c) => {
      const topos = [...c.querySelectorAll("a.ghost, .cab-titulo, .ao-vivo, [role=tablist], [data-testid^=cab-]")].filter((e) => (e as HTMLElement).checkVisibility()).map((e) => Math.round(e.getBoundingClientRect().top)).sort((x, y) => x - y);
      const agrupadas: number[] = [];
      for (const t of topos) if (!agrupadas.length || t - agrupadas[agrupadas.length - 1] > 8) agrupadas.push(t);
      return agrupadas.length;
    });
    expect(linhas, `${w}: linhas do cabeçalho`).toBeLessThanOrEqual(3);
  }
});

test("AT-3: a 1280x720 o cabeçalho tem até 120 px", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1280, 720);
  const c = (await page.getByTestId("run-cabecalho").boundingBox())!;
  expect(c.height, `altura do cabeçalho ${c.height}`).toBeLessThanOrEqual(120);
});
