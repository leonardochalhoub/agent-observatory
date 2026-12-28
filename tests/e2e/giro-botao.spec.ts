// GIRO-E4: o botão "Rodar giro" e o histórico do giro com alvos de toque de 44 px ou mais (1440x900 e 390x844).
// Dados inventados, mesma rota falsa do GIRO-E3. Precisa de `npm run build` antes.
// Esperado FALHAR hoje: o botão não tem altura mínima nem descrição com "relatório".
import { expect, test } from "./app";

const IDS = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release"];
const etapa = (id: string) => ({
  id, estado: "feita", em: "2026-12-27T10:00:00.000Z", ms: 10,
  simulado: id === "pr" || id === "release", prova: {},
  agente: null,
});
const giroDeTeste = (id: string, palavra: string, em: string) => ({
  id, palavra, em, estado: "concluido", etapas: IDS.map(etapa), totalMs: 90, totalUsd: null,
});
const novo = giroDeTeste("giro-e4-novo", "Aurora", "2026-12-27T11:00:00.000Z");
const antigo = giroDeTeste("giro-e4-antigo", "Estrela", "2026-12-27T10:00:00.000Z");

async function rotaFalsa(page: import("@playwright/test").Page, giros: unknown[]) {
  await page.route("**/api/teste-simples/giro*", async (route) => {
    if (route.request().method() === "POST") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ giro: novo }) });
    } else {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ giros }) });
    }
  });
}

for (const [largura, altura] of [[1440, 900], [390, 844]] as const) {
  test(`GIRO-E4 (${largura}x${altura}): o botão Rodar giro tem alvo de toque e descrição com relatório`, async ({ page, start }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await rotaFalsa(page, []);
    const app = await start();
    await page.goto(app.url("/teste-simples"));
    await page.getByRole("button", { name: "Giro completo", exact: true }).click();
    await page.getByLabel("Uma palavra", { exact: true }).fill("Aurora");

    const botao = page.getByRole("button", { name: "Rodar giro", exact: true });
    await expect(botao).toBeVisible();
    const caixa = await botao.boundingBox();
    expect(caixa, "botão sem caixa visível").not.toBeNull();
    expect(caixa!.height).toBeGreaterThanOrEqual(48);
    if (largura === 390) expect(caixa!.width).toBeGreaterThanOrEqual(300);
    await expect(botao).toHaveAccessibleDescription(/relatório/);
  });
}

test("GIRO-E4: o link Abrir HTML do giro anterior tem alvo de 44 px ou mais e leva ao id dele", async ({ page, start }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await rotaFalsa(page, [novo, antigo]);
  const app = await start();
  await page.goto(app.url("/teste-simples"));
  await page.getByRole("button", { name: "Giro completo", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Giros anteriores", exact: true })).toBeVisible();
  const link = page.getByRole("link", { name: "Abrir HTML", exact: true }).and(page.locator('[href*="giro-e4-antigo"]'));
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAttribute("href", /giro-e4-antigo/);
  const caixa = await link.boundingBox();
  expect(caixa, "link sem caixa visível").not.toBeNull();
  expect(caixa!.height).toBeGreaterThanOrEqual(44);
});
