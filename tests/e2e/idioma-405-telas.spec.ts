// Tarefa 405: a 390x844 o fluxo da Factory cabe na tela, e a 1272x649 o botão do tema não sai da barra, nos três idiomas.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const IDS = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release", "retorno"];
const FLUXO = { periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" }, registro: "lido", etapas: Object.fromEntries([...IDS, "supervisor"].map((id) => [id, { n: 0, parcial: false, itens: [] }])) };
const IDIOMAS = ["pt", "es", "en"] as const;

async function abre(browser: any, url: string, idioma: string, width: number, height: number) {
  const contexto = await browser.newContext({ viewport: { width, height } });
  await contexto.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: new URL("/", url).href }]);
  const page: Page = await contexto.newPage();
  await page.route("**/api/factories/fluxo*", (r) => r.fulfill({ json: FLUXO }));
  await page.goto(url);
  return page;
}

test("IT-1 a 390x844 nenhuma peça do fluxo passa da borda nem fica cortada", async ({ browser, start }) => {
  const app = await start();
  for (const idioma of IDIOMAS) {
    const page = await abre(browser, app.url("/factories"), idioma, 390, 844);
    await expect(page.getByTestId("fluxo-etapa-release")).toBeVisible();
    const ruins = await page.getByTestId("fluxo").evaluate((raiz) =>
      [...raiz.querySelectorAll<HTMLElement>('button[data-testid^="fluxo-etapa-"], .fluxo-portao, .fluxo-selo, .fluxo-roda, .fluxo-roda > div')]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return e.checkVisibility() && (r.right > innerWidth + 1 || r.left < -1 || e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1);
        })
        .map((e) => e.dataset.testid ?? e.textContent));
    expect(ruins, idioma).toEqual([]);
    for (const id of IDS) await expect(page.getByTestId(`fluxo-etapa-${id}`), idioma).toBeVisible();
    await expect(page.locator(".fluxo-portao"), idioma).toHaveCount(2);
    for (const p of await page.locator(".fluxo-portao").all()) await expect(p, idioma).toBeVisible();
    await page.context().close();
  }
});

test("IT-2 a 1272x649 o botão do tema fica inteiro na tela em Tipos de Tarefas", async ({ browser, start }) => {
  const app = await start();
  for (const idioma of IDIOMAS) {
    const page = await abre(browser, app.url("/tipos-de-tarefas"), idioma, 1272, 649);
    await expect(page.locator("header.top button.mais[data-pagina]")).toBeVisible();
    const m = await page.evaluate(() => ({
      sobra: Math.round(document.querySelector("header.top button.tema")!.getBoundingClientRect().right - document.documentElement.clientWidth),
      rola: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    expect(m.sobra, `${idioma} ${JSON.stringify(m)}`).toBeLessThanOrEqual(0);
    expect(m.rola, idioma).toBeLessThanOrEqual(0);
    await page.context().close();
  }
});
