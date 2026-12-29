// a opacidade e o raio do cartão em andamento viram tokens comuns,
// e a cor de hoje não muda. Sem app: só o CSS do globals.css, numa página vazia. Dados inventados.
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

const GLOBALS = fileURLToPath(new URL("../../src/app/globals.css", import.meta.url));

/** Um elemento de prova lê os tokens como o navegador os entrega: a cor, a opacidade e o raio de cima. */
async function tokens(page: Page): Promise<{ cor: string; alfa: string; raio: string }> {
  return page.evaluate(() => {
    const prova = document.createElement("i");
    prova.style.color = "var(--run-g)";
    prova.style.opacity = "var(--run-alfa)";
    prova.style.paddingTop = "var(--run-raio)";
    document.body.append(prova);
    const s = getComputedStyle(prova);
    return { cor: s.color, alfa: s.opacity, raio: s.paddingTop };
  });
}

const tema = (page: Page, nome: "light" | "dark") => page.evaluate((n) => document.documentElement.setAttribute("data-theme", n), nome);

test.beforeEach(async ({ page }) => {
  await page.setContent("<!doctype html><html><head></head><body></body></html>");
  await page.addStyleTag({ path: GLOBALS });
});

test("B-1 o --run-g do cartão em andamento tem a cor de hoje, claro e escuro", async ({ page }) => {
  await tema(page, "light");
  expect((await tokens(page)).cor).toBe("rgba(8, 145, 200, 0.28)");
  await tema(page, "dark");
  expect((await tokens(page)).cor).toBe("rgba(127, 216, 255, 0.4)");
});

test("B-2 a opacidade e o raio do cartão em andamento são tokens, com o mesmo valor de hoje nos dois temas", async ({ page }) => {
  await tema(page, "light");
  expect(await tokens(page)).toMatchObject({ alfa: "0.28", raio: "12px" });
  await tema(page, "dark");
  expect(await tokens(page)).toMatchObject({ alfa: "0.4", raio: "12px" });
});

test("B-3 o --run-g sai do --run-alfa: mudar o token muda a cor do cartão", async ({ page }) => {
  await tema(page, "light");
  await page.evaluate(() => document.documentElement.style.setProperty("--run-alfa", "0.5"));
  expect((await tokens(page)).cor).toBe("rgba(8, 145, 200, 0.5)");
});
