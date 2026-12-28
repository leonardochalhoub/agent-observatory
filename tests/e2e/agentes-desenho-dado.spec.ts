// T308 agentes-desenho-dado: casos de dado da página /agentes (rankings por Custo e cartão a 390) com os 30 agentes inventados de tests/fixtures/agentes-desenho.ts. O dado é alterado só dentro deste arquivo.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { MUITOS } from "../fixtures/agentes-desenho";

const RANKINGS = (page: Page) => page.getByRole("region", { name: "Rankings" });

async function mocka(page: Page, rows = MUITOS) {
  await page.route("**/api/agentes**", (r) => r.fulfill({ json: { rows, catalogoLido: true } }));
}

test("DD-1: 1272 × 649: com o worker de custo nulo (389 chamadas), medir por Custo e Ver todos, a linha dele diz 'sem posição'", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  // o worker especialidade-01 (o de mais chamadas) fica com nanoUsd null; os demais seguem a fixture
  const rows = MUITOS.map((l) => (l.especialidade === "especialidade-01" ? { ...l, nanoUsd: null } : l));
  await mocka(page, rows);
  await page.goto(app.url("/agentes"));
  await expect(RANKINGS(page).getByRole("table")).toHaveCount(3);
  await RANKINGS(page).getByRole("group", { name: "Medir por" }).getByRole("button", { name: "Custo", exact: true }).click();
  await expect(RANKINGS(page).getByRole("group", { name: "Medir por" }).getByRole("button", { name: "Custo", exact: true })).toHaveAttribute("aria-pressed", "true");
  // a caixa da tabela de workers (a tabela e o "Ver todos" são irmãos dentro da mesma caixa)
  const caixa = RANKINGS(page).locator(".ranking-caixa").filter({ has: page.getByRole("table", { name: "Workers por especialidade" }) });
  await caixa.getByRole("button", { name: /Ver todos/ }).click();
  const linha = caixa.getByRole("row").filter({ hasText: "especialidade-01" });
  await expect(linha).toHaveCount(1);
  const primeiraCelula = linha.locator("td").first();
  await expect(primeiraCelula.locator('[aria-hidden="true"]')).toHaveText("—");
  await expect(primeiraCelula).toHaveAccessibleName("sem posição");
  await expect(caixa.locator("tbody tr:not(.sem-especialidade)").last()).toContainText("especialidade-01");
  await ctx.close();
});

test("DD-2: 390 × 844: o primeiro cartão de agente diz 'equivalente em API' no rótulo do custo", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await mocka(page);
  await page.goto(app.url("/agentes"));
  const cartao = page.locator(".cartao-agente").first();
  await expect(cartao).toBeVisible();
  // o par rótulo e valor do custo dentro do cartão
  const custo = cartao.locator("dl > div").nth(2); // Chamadas, Tokens, Custo
  await expect(custo).toContainText("equivalente em API");
  await ctx.close();
});
