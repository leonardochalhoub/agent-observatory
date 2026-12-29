// Tarefa 384: Hora anterior e Próxima hora no mapa de 24 h no celular. Dados INVENTADOS ("Padaria Aurora").
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS } from "./tokenomics-dados";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo", hasTouch: true });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const dia = Array.from({ length: 24 }, () => 30);
const horasDoDia = { padaria: { "2026-12-22": dia, "2026-12-23": dia } };

async function abre(page: Page, app: App, largura: number) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.setViewportSize({ width: largura, height: 844 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: { ...DADOS, horasDoDia } }));
  await page.goto(app.url("/tokenomics?periodo=intervalo&de=2026-12-22&ate=2026-12-23"));
  await expect(page.locator(".h24-linha")).toHaveCount(2);
}

test("B-1, B-2: botões de 44 x 44 andam hora a hora, passam de dia e param nas pontas", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, 390);
  const antes = page.getByRole("button", { name: "Hora anterior" });
  const depois = page.getByRole("button", { name: "Próxima hora" });
  const texto = page.getByTestId("painel-hora");
  for (const botao of [antes, depois]) {
    const caixa = (await botao.boundingBox())!;
    expect([caixa.width, caixa.height]).toEqual([44, 44]);
  }
  await expect(antes).toBeDisabled();
  await depois.tap();
  await expect(texto).toContainText("22/12, 0h: 0,5 agentes trabalhando.");
  await expect(antes).toBeDisabled();
  await page.locator('[data-dia="2026-12-22"][data-hora="23"]').tap();
  await depois.tap();
  await expect(texto).toContainText("23/12, 0h:");
  await antes.tap();
  await expect(texto).toContainText("22/12, 23h:");
  await page.locator('[data-dia="2026-12-23"][data-hora="23"]').tap();
  await expect(depois).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test("B-3: as setas do teclado continuam andando pela grade", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, 390);
  await page.locator('[data-dia="2026-12-22"][data-hora="9"]').focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("painel-hora")).toContainText("23/12, 10h:");
});

test("B-1: no computador os botões não aparecem", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, 1272);
  await expect(page.locator(".h24-seta").first()).toBeHidden();
  await expect(page.locator(".h24-seta").last()).toBeHidden();
});
