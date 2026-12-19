// T5 total-handoff no navegador, execução tree-bot-a (bot-a 20 tokens e o worker 60 por spawn; handoff para bot-b com 40; total 120, subtotal 40).
// E1 o total é a soma das linhas visíveis; E2 a linha de handoff é marcada; E3 o subtotal é só das marcadas;
// E4 a fonte do total soma o mesmo valor; E5 sem handoff (tree-main) nada é marcado e não há subtotal.
import { expect, openRun, test } from "./app";
import type { Page } from "@playwright/test";
import { abrirGrupos } from "./grupos";

const celula = (t: string) => Number(t.replace(/\./g, ""));
const num = (t: string) => Number(/([\d.]+) tokens/.exec(t)![1]!.replace(/\./g, ""));

async function linhasDeModelo(page: Page) {
  await abrirGrupos(page);
  const mais = page.getByText(/^Mais \d+ itens?$/);
  if (await mais.count()) await mais.first().click();
  return page.getByTestId("span").filter({ hasText: /^modelo/ });
}

test("E1 o total das chamadas é a soma de todas as linhas de modelo que a lista mostra", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-bot-a");
  const linhas = await linhasDeModelo(page);
  const textos = await linhas.locator('td[data-coluna="tokens"]').allInnerTexts();
  expect(textos.length).toBeGreaterThan(1);
  const total = num(await page.getByTestId("spans-total").innerText());
  expect(total).toBe(textos.map(celula).reduce((a, b) => a + b, 0));
});

test("E2 a chamada recebida por handoff aparece marcada", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-bot-a");
  const linhas = await linhasDeModelo(page);
  const marcadas = linhas.and(page.locator('[data-handoff="true"]'));
  await expect(marcadas).toHaveCount(1);
  await expect(marcadas.first()).toContainText("handoff");
  await expect(linhas.and(page.locator(':not([data-handoff="true"])'))).toHaveCount(2);
});

test("E3 o subtotal de handoff é a soma só das linhas marcadas", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-bot-a");
  const linhas = await linhasDeModelo(page);
  const marcadas = await linhas.and(page.locator('[data-handoff="true"]')).locator('td[data-coluna="tokens"]').allInnerTexts();
  const sub = num(await page.getByTestId("spans-handoff").innerText());
  expect(sub).toBe(marcadas.map(celula).reduce((a, b) => a + b, 0));
  expect(sub).toBeLessThan(num(await page.getByTestId("spans-total").innerText()));
});

test("E4 a fonte do total e a do subtotal apontam as linhas que cada número soma", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-bot-a");
  for (const [id, esperado] of [["spans-total", 120], ["spans-handoff", 40]] as const) {
    const numero = page.getByTestId(id).locator('[data-metric][data-field="total"]');
    await expect(numero).toHaveText(esperado.toLocaleString("pt-BR"));
    await numero.click();
    const painel = page.getByTestId("provenance");
    await expect(painel).toBeVisible();
    await expect(painel.locator("code")).toHaveCount(esperado === 120 ? 3 : 1);
    await page.keyboard.press("Escape");
    await expect(painel).toBeHidden();
  }
});

test("E5 sem handoff: nada marcado e sem subtotal", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  await expect(page.getByTestId("span").first()).toBeVisible();
  await expect(page.locator('[data-handoff="true"]')).toHaveCount(0);
  await expect(page.getByTestId("spans-handoff")).toHaveCount(0);
});
