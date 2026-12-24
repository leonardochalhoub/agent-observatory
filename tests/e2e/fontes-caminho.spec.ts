// Folha B, A-2, R-4, R-19 e C2: as abas do desenho levam à página certa; as fontes não parecem botão; o título diz Ingestão, Ingesta ou Ingestion.
import { expect, test } from "./app";
import { abreEm } from "./fontes-leitura";

test("A-2: cada aba do desenho abre a página certa, com clique e com teclado", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt");
  const abas = page.getByTestId("fontes-caminho").locator("a");
  await abas.nth(2).click(); // Tarefas
  await expect(page).toHaveURL(/\/tarefas$/);
  await page.goBack();
  await expect(page.getByTestId("fontes-situacao")).toBeVisible();
  await abas.nth(3).focus();
  await page.keyboard.press("Enter"); // Execuções
  await expect(page).toHaveURL(/\/execucoes$/);
  await page.context().close();
});

test("R-4 e C2: as fontes não parecem botão: sem role, sem mão, sem fundo, com contorno", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt");
  for (const id of ["claude", "codex", "factory", "orca"]) {
    const resumo = page.getByTestId(`fonte-${id}`).locator("summary");
    const s = await resumo.evaluate((e) => {
      const x = getComputedStyle(e);
      return { role: e.getAttribute("role"), cursor: x.cursor, fundo: x.backgroundColor, borda: parseFloat(x.borderTopWidth) };
    });
    expect(s.role, id).toBeNull();
    expect(s.cursor, id).not.toBe("pointer");
    expect(s.fundo, id).toMatch(/^rgba\(0, 0, 0, 0\)$|^transparent$/);
    expect(s.borda, id).toBeLessThanOrEqual(1);
  }
  // C2 e o total: o número do total não é botão nem tem sublinhado
  const total = page.getByTestId("fontes-como").locator("summary");
  await expect(total).not.toHaveCSS("text-decoration-line", "underline");
  await page.context().close();
});

test("A-2: o título e a aba do navegador dizem Ingestão, Ingesta e Ingestion", async ({ browser, start }) => {
  const app = await start();
  for (const [idioma, nome] of [["pt", "Ingestão"], ["es", "Ingesta"], ["en", "Ingestion"]] as const) {
    const page = await abreEm(browser, app.url("/ingestao"), idioma);
    await expect(page.getByRole("heading", { level: 1, name: nome })).toBeVisible();
    await expect(page).toHaveTitle(new RegExp(nome));
    await page.context().close();
  }
});
