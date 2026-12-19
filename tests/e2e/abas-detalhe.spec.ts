// F6e abas-detalhe: as abas ficam logo abaixo da identidade do agente (papel, nome, Fechar); as métricas passam para a 1ª aba "Resumo",
// aberta por padrão, seguida de Contexto, Entrada e saída, Decisões e Tokens; nenhum texto do painel tem menos de 12 px.
import type { Page } from "@playwright/test";
import { expect, node, openRun, test } from "./app";

async function abrirWorker(page: Page, app: any, w = 1440, h = 900) {
  await page.setViewportSize({ width: w, height: h });
  await openRun(page, app, "tree-main");
  await node(page, "agent-tree-w1").click();
  await expect(page.getByTestId("detail")).toBeVisible();
  await page.mouse.move(0, 0);
}
const aba = (page: Page, id: string) => page.getByTestId(`detail-tab-${id}`);

test("AD-1: a 1440 o topo das abas fica a 140 px ou menos do topo do painel, antes das métricas", async ({ page, start }) => {
  const app = await start();
  await abrirWorker(page, app);
  const m = await page.getByTestId("detail").evaluate((d) => {
    const topo = d.getBoundingClientRect().top;
    const abas = d.querySelector('[role="tablist"]')!.getBoundingClientRect().top;
    const card = d.querySelector('[data-testid="agent-card"]')!;
    const antes = !!(d.querySelector('[role="tablist"]')!.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING) || d.querySelector('[role="tablist"]')!.contains(card);
    return { distancia: Math.round(abas - topo), antes };
  });
  expect(m.distancia, `topo das abas a ${m.distancia} px do topo do painel`).toBeLessThanOrEqual(140);
  expect(m.antes, "as abas vêm antes do cartão de métricas").toBe(true);
});

test("AD-2: as abas são Resumo, Contexto, Entrada e saída, Decisões e Tokens, com Resumo selecionada ao abrir", async ({ page, start }) => {
  const app = await start();
  await abrirWorker(page, app);
  await expect(page.getByTestId("detail").getByRole("tab")).toHaveText(["Resumo", "Contexto", "Entrada e saída", "Decisões", "Tokens"]);
  await expect(aba(page, "resumo")).toHaveAttribute("aria-selected", "true");
  await expect(aba(page, "contexto")).toHaveAttribute("aria-selected", "false");
});

test("AD-3: o Resumo mostra as métricas de antes (especialista, temperatura, esforço, só este agente, custos, tokens, início, fim, duração e contexto máximo)", async ({ page, start }) => {
  const app = await start();
  await abrirWorker(page, app);
  await expect(aba(page, "resumo")).toBeVisible();
  const painel = page.locator(`[id="${await aba(page, "resumo").getAttribute("aria-controls")}"]`);
  await expect(painel).toBeVisible();
  const card = painel.getByTestId("agent-card");
  await expect(card).toBeVisible();
  for (const t of [/temperatura:/, /esforço:/, /Só este agente/, /Início/, /Fim/, /Duração/, /contexto máximo:/, /US\$/]) await expect(card).toContainText(t);
  await expect(card.getByTestId("card-own")).toBeVisible();
  // fora do Resumo o cartão não ocupa o topo: Contexto não o mostra
  await aba(page, "contexto").click();
  await expect(page.getByTestId("agent-card")).toBeHidden();
});

test("AD-4: nenhum texto do painel tem menos de 12 px, em nenhuma aba", async ({ page, start }) => {
  const app = await start();
  await abrirWorker(page, app);
  const abas = page.getByTestId("detail").getByRole("tab");
  const n = await abas.count();
  expect(n, "abas do painel").toBeGreaterThanOrEqual(4);
  for (let i = 0; i < n; i++) {
    const id = i;
    await abas.nth(i).click();
    const menores = await page.getByTestId("detail").evaluate((d) =>
      [...d.querySelectorAll("*")]
        .filter((e) => [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim()) && e.getClientRects().length > 0)
        .map((e) => ({ tag: e.tagName.toLowerCase() + "." + (e as HTMLElement).className, px: parseFloat(getComputedStyle(e).fontSize), t: (e.textContent ?? "").trim().slice(0, 20) }))
        .filter((x) => x.px < 12));
    expect(menores, `aba ${id}: textos abaixo de 12 px (peça 0 = primeira aba)`).toEqual([]);
  }
});

test("AD-5: o padrão de tablist segue: setas, Home e End trocam de aba e levam o foco", async ({ page, start }) => {
  const app = await start();
  await abrirWorker(page, app);
  await expect(aba(page, "resumo")).toHaveAttribute("aria-selected", "true");
  await aba(page, "resumo").focus();
  await page.keyboard.press("ArrowRight");
  await expect(aba(page, "contexto")).toHaveAttribute("aria-selected", "true");
  await expect(aba(page, "contexto")).toBeFocused();
  await page.keyboard.press("End");
  await expect(aba(page, "tokens")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(aba(page, "resumo")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowLeft");
  await expect(aba(page, "tokens")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await expect(aba(page, "resumo")).toHaveAttribute("aria-selected", "true");
  await expect(aba(page, "resumo")).toHaveAttribute("tabindex", "0");
  await expect(aba(page, "contexto")).toHaveAttribute("tabindex", "-1");
});
