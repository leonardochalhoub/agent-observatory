// Layout do painel de detalhe (folha detalhe-layout): foco, rolagem, Esc e os limites de 30.
import type { Page } from "@playwright/test";
import { expect, node, openDetailTab, openRun, test, type App } from "./app";

const linhas = (n: number) => Array.from({ length: n }, (_, i) => `linha ${i + 1}`).join("\n");
const parte = (i: number, texto = `parte ${i}`) => ({ nome: "Prompt de sistema", texto, cortada: false });
const passo = (i: number, texto = `passo ${i}`) => ({ papel: "saida", nome: null, texto, cortada: false });
const muitos = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i + 1));

async function abrir(page: Page, app: App, dados: Record<string, unknown> = {}) {
  await page.route("**/api/runs/*/agentes/*", async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({ json: { ...data, ...dados } });
  });
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  await expect(page.getByTestId("detail")).toBeVisible();
}
// o painel abre no Resumo (F6e): os testes de contexto abrem a aba antes
async function abrirContexto(page: Page, app: App, dados: Record<string, unknown> = {}) {
  await abrir(page, app, dados);
  await openDetailTab(page, "contexto");
}

const focoNoNo = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement;
    const alvo = '[data-external-id="solo-main"]';
    return !!a && a !== document.body && !!(a.closest(alvo) || a.querySelector(alvo));
  });

test("L-1 ao abrir, o painel fica na tela, com o foco no título", async ({ page, start }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await abrir(page, await start(), { contexto: muitos(30, (i) => parte(i, linhas(10))) });
  const titulo = page.getByTestId("detail").locator("h2");
  await expect(titulo).toBeFocused();
  await expect(titulo).toBeInViewport();
  await openDetailTab(page, "contexto");
  await expect(page.getByTestId("detail-parte").first()).toBeVisible();
});

test("L-2 Esc fecha o painel e devolve o foco ao nó", async ({ page, start }) => {
  await abrir(page, await start());
  await expect(page.getByTestId("detail").locator("h2")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("detail")).toHaveCount(0);
  await expect.poll(() => focoNoNo(page)).toBe(true);
});

test("L-3 bloco com mais de 30 linhas mostra as 30 primeiras e ver tudo", async ({ page, start }) => {
  await abrirContexto(page, await start(), { contexto: [parte(1, linhas(40))] });
  const bloco = page.getByTestId("detail-parte");
  await expect(bloco).toContainText("linha 30");
  await expect(bloco).not.toContainText("linha 31");
  await bloco.getByRole("button", { name: "ver tudo" }).click();
  await expect(bloco).toContainText("linha 40");
});

test("L-4 bloco com 30 linhas não tem ver tudo", async ({ page, start }) => {
  await abrirContexto(page, await start(), { contexto: [parte(1, linhas(30))] });
  await expect(page.getByTestId("detail-parte")).toContainText("linha 30");
  await expect(page.getByRole("button", { name: "ver tudo" })).toHaveCount(0);
});

test("L-5 listas de contexto e de passos mostram 30 itens e mais N; bloco longo de passo também corta", async ({ page, start }) => {
  await abrirContexto(page, await start(), { contexto: muitos(31, (i) => parte(i)), passos: muitos(32, (i) => passo(i, i === 1 ? linhas(31) : undefined)) });
  await expect(page.getByTestId("detail-parte")).toHaveCount(30);
  await expect(page.getByTestId("detail-partes-mais")).toHaveText("mais 1");
  await page.getByTestId("detail-partes-mais").click();
  await expect(page.getByTestId("detail-parte")).toHaveCount(31);
  await openDetailTab(page, "io");
  await expect(page.getByTestId("detail-passo")).toHaveCount(30);
  await expect(page.getByTestId("detail-passo").first().getByRole("button", { name: "ver tudo" })).toBeVisible();
  await expect(page.getByTestId("detail-passos-mais")).toHaveText("mais 2");
  await page.getByTestId("detail-passos-mais").click();
  await expect(page.getByTestId("detail-passo")).toHaveCount(32);
});
