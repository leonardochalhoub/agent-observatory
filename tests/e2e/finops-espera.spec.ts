// F38 espera-finops: a carga do FinOps aguenta até 30 s e tenta de novo sozinha quando a primeira falha. Dados inventados.
import { expect, test } from "./app";

test("FE-1: a primeira carga falha; a tentativa automática demora 12 s e a página mostra os números, sem erro", async ({ page, start }) => {
  const app = await start({});
  let pedidos = 0;
  await page.route(/\/api\/finops\?period=semana/, async (route) => {
    pedidos++;
    if (pedidos === 1) return route.abort();
    const resposta = await route.fetch();
    await new Promise((ok) => setTimeout(ok, 12_000));
    await route.fulfill({ response: resposta }).catch(() => {});
  });
  await page.goto(app.url("/finops"));
  await expect(page.getByTestId("finops-total")).toBeVisible({ timeout: 40_000 });
  await expect(page.getByTestId("finops-retry"), "sem o botão de tentar de novo").toHaveCount(0);
  await expect(page.locator('[data-tipo="erro"]'), "sem estado de erro").toHaveCount(0);
  expect(pedidos, "a nova tentativa saiu sozinha").toBeGreaterThanOrEqual(2);
});
