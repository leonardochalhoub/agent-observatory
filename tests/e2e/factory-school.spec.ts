// T-20261230-factory-school-rota: a aula abre pelo endereço, o índice leva à parte e a abre, e a página não rola para o lado.
import { CAMADAS, DATA_AULA, PARTES, VERSAO_AULA } from "../../src/lib/factory-school";
import { expect, test } from "./app";

test.use({ viewport: { width: 1272, height: 649 } });

test("FS-1 a aula abre pelo endereço, com as partes em ordem, o índice, a versão e a data", async ({ page, start }) => {
  const app = await start();
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.goto(app.url("/factory-school"));
  const aula = page.locator(".aula");
  await expect(aula.getByRole("heading", { level: 1, name: "Factory School" })).toBeVisible();
  await expect(aula.getByText(`Versão ${VERSAO_AULA}`)).toBeVisible();
  await expect(aula.locator(`time[datetime="${DATA_AULA}"]`)).toBeVisible();
  expect(await aula.locator(":scope > section[id]").evaluateAll((s) => s.map((x) => x.id))).toEqual(PARTES.map((p) => p.id));
  expect(await aula.locator("nav a").evaluateAll((a) => a.map((x) => x.getAttribute("href")))).toEqual(PARTES.map((p) => `#${p.id}`));
});

test("FS-2 o índice leva à camada e a abre; Enter e Espaço fecham e abrem", async ({ page, start }) => {
  const app = await start();
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.goto(app.url("/factory-school"));
  const detalhe = (id: string) => page.locator(`section#${id} > details`);
  const [primeira, quarta] = [CAMADAS[0]!.id, CAMADAS[3]!.id];
  await expect(detalhe(primeira)).toHaveAttribute("open", "");
  await expect(detalhe(quarta)).not.toHaveAttribute("open", "");
  const link = page.locator(`.aula nav a[href="#${quarta}"]`);
  await link.click();
  await expect(detalhe(quarta)).toHaveAttribute("open", "");
  await expect(detalhe(quarta).locator("summary")).toBeInViewport();
  const titulo = detalhe(quarta).locator("summary");
  await titulo.focus();
  await page.keyboard.press("Enter");
  await expect(detalhe(quarta)).not.toHaveAttribute("open", "");
  await page.keyboard.press("Space");
  await expect(detalhe(quarta)).toHaveAttribute("open", "");
  // o mesmo link, já no endereço, abre de novo a parte que a pessoa fechou
  await page.keyboard.press("Enter");
  await link.click();
  await expect(detalhe(quarta)).toHaveAttribute("open", "");
  // o endereço direto da camada já a abre
  await page.goto(app.url(`/factory-school#${CAMADAS[6]!.id}`));
  await page.reload();
  await expect(detalhe(CAMADAS[6]!.id)).toHaveAttribute("open", "");
});

test("FS-3 em 1272 e em 390, com tudo aberto, a página não rola para o lado", async ({ page, start }) => {
  const app = await start();
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  for (const width of [1272, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 649 });
    await page.goto(app.url("/factory-school"));
    await page.locator(".aula details").evaluateAll((d) => d.forEach((x) => x.setAttribute("open", "")));
    await expect(page.locator(".aula table")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width} px`).toBeLessThanOrEqual(width);
  }
});
