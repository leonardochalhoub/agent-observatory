// F6b ao-vivo-titulo: o estado ("ao vivo" / "dados de hh:mm:ss") fica na linha do título do cabeçalho da execução, que tem até 3 linhas e até 120 px a 1280x720.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const abrir = async (browser: any, app: any, w: number, h: number) => {
  const page: Page = await (await browser.newContext({ colorScheme: "light", viewport: { width: w, height: h } })).newPage();
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await expect(page.getByTestId("cab-total")).toBeVisible();
  await expect(page.getByTestId("aviso-conexao")).toBeVisible();
  await page.mouse.move(0, 0);
  return page;
};
const PORTES = [[1280, 720], [1440, 900]] as const;

test("AT-1: a 1280 e a 1440 o estado fica na mesma linha visual do título (mesmo topo, 4 px de folga)", async ({ browser, start }) => {
  const app = await start();
  for (const [w, h] of PORTES) {
    const page = await abrir(browser, app, w, h);
    const t = (await page.getByTestId("cab-titulo").boundingBox())!;
    const a = (await page.getByTestId("aviso-conexao").boundingBox())!;
    expect(Math.abs(a.y - t.y), `${w}: topo do estado ${a.y} x topo do título ${t.y}`).toBeLessThanOrEqual(4);
    await expect(page.getByTestId("aviso-conexao"), `${w}: texto do estado`).toHaveText(/ao vivo|dados de \d{2}:\d{2}:\d{2}/);
  }
});

test("AT-2: a 1280 e a 1440 o cabeçalho tem no máximo 3 linhas visuais", async ({ browser, start }) => {
  const app = await start();
  for (const [w, h] of PORTES) {
    const page = await abrir(browser, app, w, h);
    const linhas = await page.getByTestId("run-cabecalho").evaluate((c) => {
      const topos = [...c.querySelectorAll("a.ghost, .cab-titulo, .aviso-conexao, [role=tablist], [data-testid^=cab-]")].filter((e) => (e as HTMLElement).checkVisibility()).map((e) => Math.round(e.getBoundingClientRect().top)).sort((x, y) => x - y);
      const agrupadas: number[] = [];
      for (const t of topos) if (!agrupadas.length || t - agrupadas[agrupadas.length - 1] > 8) agrupadas.push(t);
      return agrupadas.length;
    });
    expect(linhas, `${w}: linhas do cabeçalho`).toBeLessThanOrEqual(3);
  }
});

test("AT-3: a 1280x720 o cabeçalho tem até 120 px e o estado cabe dentro dele", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1280, 720);
  const c = (await page.getByTestId("run-cabecalho").boundingBox())!;
  expect(c.height, `altura do cabeçalho ${c.height}`).toBeLessThanOrEqual(120);
  const a = (await page.getByTestId("aviso-conexao").boundingBox())!;
  expect(a.y).toBeGreaterThanOrEqual(c.y);
  expect(a.y + a.height).toBeLessThanOrEqual(c.y + c.height + 0.5);
  expect(a.x + a.width).toBeLessThanOrEqual(c.x + c.width + 0.5);
});

test("AT-4: o estado fica à direita do título, sem cobrir as abas", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1280, 720);
  const t = (await page.getByTestId("cab-titulo").boundingBox())!;
  const a = (await page.getByTestId("aviso-conexao").boundingBox())!;
  const abas = (await page.getByRole("tablist").boundingBox())!;
  expect(a.x, "estado à direita do título").toBeGreaterThanOrEqual(t.x + 1);
  expect(a.x + a.width, "estado termina antes das abas").toBeLessThanOrEqual(abas.x + 0.5);
});
