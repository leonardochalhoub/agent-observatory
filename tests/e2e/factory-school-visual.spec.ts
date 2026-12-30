// T-20261230-factory-school-prova: o visual da aula na página pronta, em 1272x649 e 390x844: primeira tela, rolagem lateral, contraste nos dois temas e ampliação pelo teclado.
import type { Page } from "@playwright/test";
import { CAMADAS, PERCURSO, ROTULOS } from "../../src/lib/factory-school";
import { expect, test } from "./app";

async function abre(page: Page, app: { origin: string; url: (p: string) => string }) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.goto(app.url("/factory-school"));
  await expect(page.locator(".aula-percurso li")).toHaveCount(PERCURSO.length);
}
const caixa = async (page: Page, seletor: string) => (await page.locator(seletor).first().boundingBox())!;
const primeira = `section#${CAMADAS[0]!.id}`;

test("FV-1 em 1272x649 e 390x844 o percurso e o começo da primeira camada estão na primeira tela, sem rolagem lateral", async ({ page, start }) => {
  const app = await start();
  for (const [width, height] of [[1272, 649], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await abre(page, app);
    await page.screenshot({ path: `test-results/factory-school-${width}.png` });
    const percurso = await caixa(page, ".aula-percurso");
    if (width === 1272) {
      expect(Math.round(percurso.height), "altura do percurso").toBe(152);
      expect((await caixa(page, `${primeira} summary`)).y, "título da primeira camada").toBeLessThan(height - 40);
    } else {
      expect(percurso.y + percurso.height, "fim do percurso").toBeLessThanOrEqual(680);
      expect((await caixa(page, `${primeira} summary + p`)).y, "começo da resposta").toBeLessThan(height - 16);
      for (const li of await page.locator(".aula-percurso li").all()) expect((await li.boundingBox())!.height).toBe(48);
    }
    const larguras = () => page.evaluate(() => document.documentElement.scrollWidth);
    expect(await larguras(), `${width} px`).toBeLessThanOrEqual(width);
    // nenhum texto do percurso é cortado nem sai do bloco (as setas de volta ficam abaixo das etapas de propósito)
    const cortados = await page.locator(".aula-percurso").evaluate((bloco) => {
      const b = bloco.getBoundingClientRect();
      return [...bloco.querySelectorAll("h2, span, small")].filter((e) => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 || r.left < b.left - 1 || r.right > b.right + 1 || r.bottom > b.bottom + 1; }).map((e) => e.textContent);
    });
    expect(cortados, `${width} px`).toEqual([]);
    await page.locator(".aula details").evaluateAll((d) => d.forEach((x) => x.setAttribute("open", "")));
    expect(await larguras(), `${width} px, tudo aberto`).toBeLessThanOrEqual(width);
  }
});

test("FV-2 nos temas claro e escuro cada estado tem texto, com contraste de 4,5:1", async ({ page, start }) => {
  const app = await start();
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await abre(page, app);
    const percurso = page.locator(".aula-percurso");
    for (const texto of [ROTULOS.avanco, ROTULOS.decisao, ROTULOS.validada, ROTULOS.corrigir, ROTULOS.proximo]) await expect(percurso.getByText(texto, { exact: true })).toBeVisible();
    const razoes = await percurso.locator("h2, span, small").evaluateAll((els) => {
      const luz = (cor: string) => {
        const [r, g, b] = cor.match(/[\d.]+/g)!.slice(0, 3).map((v) => { const c = Number(v) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const fundo = (e: Element | null): string => {
        const cor = e ? getComputedStyle(e).backgroundColor : "rgb(255, 255, 255)";
        return e && /, 0\)$|transparent/.test(cor) ? fundo(e.parentElement) : cor;
      };
      return els.map((e) => { const [a, b] = [luz(getComputedStyle(e).color), luz(fundo(e))]; return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); });
    });
    expect(Math.min(...razoes), colorScheme).toBeGreaterThanOrEqual(4.5);
    await page.screenshot({ path: `test-results/factory-school-${colorScheme}.png` });
  }
});

test("FV-3 as três imagens ampliam pelo teclado, Esc fecha e o foco volta", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await page.locator(".aula details").evaluateAll((d) => d.forEach((x) => x.setAttribute("open", "")));
  const figuras = page.locator(".aula-figura");
  await expect(figuras).toHaveCount(3);
  for (const figura of await figuras.all()) {
    await expect(figura.locator("figcaption")).not.toBeEmpty();
    await expect(figura.locator(":scope > svg[role=img]")).toHaveAttribute("aria-label", /.+/);
    // o arquivo de cada recorte existe
    const href = (await figura.locator("image").first().getAttribute("href"))!;
    expect((await page.request.get(app.url(href))).status(), href).toBe(200);
    const botao = figura.getByRole("button", { name: "Ampliar imagem" });
    await botao.focus();
    await page.keyboard.press("Enter");
    await expect(figura.locator("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(figura.locator("dialog")).toBeHidden();
    await expect(botao).toBeFocused();
  }
  await figuras.nth(2).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/factory-school-figura.png" });
});
