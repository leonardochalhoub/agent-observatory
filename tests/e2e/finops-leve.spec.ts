// F5f finops-leve: a lista do cost-state vem com 30 linhas; o resto só quando o dono abre o recolhido.
import type { Page } from "@playwright/test";
import { expect, openFinops, test } from "./app";

async function emulaCostState(page: Page, total: number) {
  const pedidos: string[] = [];
  await page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
    const u = new URL(route.request().url());
    const linha = (i: number) => ({ id: `sintetica-${i}`, project: "proj", models: ["claude-sonnet-5-5"], usd: 0.01, tokens: 10, live: false, costState: `cost-state.json:${i}`, transcript: null });
    if (u.searchParams.get("more") === "costState") {
      pedidos.push("costState");
      return route.fulfill({ json: { rows: Array.from({ length: total - 30 }, (_, i) => linha(30 + i)) } }).catch(() => {});
    }
    const body = await (await route.fetch()).json();
    body.quality.costState = { ...body.quality.costState, rows: Array.from({ length: 30 }, (_, i) => linha(i)), rowsTotal: total };
    await route.fulfill({ json: body }).catch(() => {});
  });
  return pedidos;
}

test("FLV-2: 'ver a fonte' mostra 30 linhas; abrir 'Mais 5 itens' pede o resto do cost-state", async ({ page, start }) => {
  const app = await start({});
  const pedidos = await emulaCostState(page, 35);
  await openFinops(page, app);
  await page.getByRole("button", { name: "ver a fonte" }).click();
  await expect(page.getByTestId("cost-state-row")).toHaveCount(30);
  expect(pedidos, "pedidos com more=costState antes de abrir").toEqual([]);
  const resto = page.locator("ul.quality details", { hasText: "Mais 5 itens" });
  await expect(resto, "recolhido 'Mais 5 itens'").toHaveCount(1);
  await resto.locator("summary").click();
  await expect(page.getByTestId("cost-state-row")).toHaveCount(35);
  expect(pedidos, "pedidos com more=costState").toHaveLength(1);
});
