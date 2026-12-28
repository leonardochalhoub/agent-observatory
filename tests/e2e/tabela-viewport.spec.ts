// F6d tabela-viewport: o contêiner da Tabela termina dentro da janela (sem rolagem dupla); rolado até o fim, a última linha aparece inteira;
// a 390 a tabela rola na horizontal dentro do contêiner e a página não estoura; a paginação (30 à vista) continua. Dados fictícios: agentes clonados.
import { expect, openRun, test } from "./app";
import type { Page } from "@playwright/test";

async function abre(page: Page, app: any, clones: number) {
  const id = app.runId("sup-main");
  await page.route(`**/api/runs/${id}/tree`, async (route) => {
    const body = await (await route.fetch()).json();
    const molde = body.nodes[body.nodes.length - 1];
    await route.fulfill({ json: { ...body, nodes: [...body.nodes, ...Array.from({ length: clones }, (_, i) => ({ ...molde, id: 90_000 + i }))] } });
  });
  await openRun(page, app, "sup-main");
  await page.getByTestId("tab-tabela").click();
  await expect(page.getByTestId("tabela-rolagem")).toBeVisible();
  await page.mouse.move(0, 0);
}

for (const [largura, altura] of [[1440, 900], [1280, 720]] as const) {
  test(`TV-1: a ${largura}x${altura} o contêiner da tabela termina dentro da janela, sem sobra grande`, async ({ browser, start }) => {
    const app = await start();
    const context = await browser.newContext({ viewport: { width: largura, height: altura } });
    const page = await context.newPage();
    await abre(page, app, 25);
    const m = await page.getByTestId("tabela-rolagem").evaluate((el) => ({ fundo: el.getBoundingClientRect().bottom, janela: window.innerHeight, rolou: el.scrollHeight > el.clientHeight }));
    expect(m.rolou, "a tabela rola dentro do contêiner").toBe(true);
    expect(m.fundo, "fundo do contêiner").toBeLessThanOrEqual(m.janela);
    expect(m.janela - m.fundo, "sobra de tela abaixo do contêiner").toBeLessThanOrEqual(40 + 49); // 49 px: a altura do rodapé
    await context.close();
  });

  test(`TV-2: a ${largura}x${altura}, rolado até o fim, a última linha aparece inteira`, async ({ browser, start }) => {
    const app = await start();
    const context = await browser.newContext({ viewport: { width: largura, height: altura } });
    const page = await context.newPage();
    await abre(page, app, 25);
    const m = await page.getByTestId("tabela-rolagem").evaluate((el) => {
      el.scrollTop = el.scrollHeight;
      el.scrollLeft = 0;
      const c = el.getBoundingClientRect();
      const ultima = [...el.querySelectorAll("tbody tr")].pop()!.getBoundingClientRect();
      return { ultima: ultima.bottom, topo: ultima.top, fundo: c.bottom - ((el as HTMLElement).offsetHeight - el.clientHeight) };
    });
    expect(m.ultima, "fundo da última linha contra o do contêiner").toBeLessThanOrEqual(m.fundo + 1);
    expect(m.topo, "a última linha começa dentro do contêiner").toBeGreaterThanOrEqual(0);
    await context.close();
  });
}

test("TV-3: a 390 a tabela rola na horizontal dentro do contêiner e a página não estoura", async ({ browser, start }) => {
  const app = await start();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await abre(page, app, 25);
  const m = await page.getByTestId("tabela-rolagem").evaluate((el) => {
    el.scrollLeft = 200;
    return { largura: document.documentElement.scrollWidth, janela: window.innerWidth, rolaX: el.scrollWidth > el.clientWidth, esq: el.scrollLeft, caixa: el.getBoundingClientRect().right };
  });
  expect(m.largura, "scrollWidth da página").toBeLessThanOrEqual(390);
  expect(m.rolaX, "a tabela é mais larga que o contêiner").toBe(true);
  expect(m.esq, "o contêiner rolou na horizontal").toBeGreaterThan(0);
  expect(m.caixa, "o contêiner cabe na janela").toBeLessThanOrEqual(m.janela);
  await context.close();
});

test("TV-4: a paginação continua: 30 linhas à vista e o resto abre em 'Mais N itens'", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1440, height: 900 });
  await abre(page, app, 57);
  await expect(page.locator("[data-testid=tabela-rolagem] > table tbody tr")).toHaveCount(30);
  await expect(page.locator("details summary")).toContainText("Mais 30 itens");
  await expect(page.locator("details table tbody tr").last()).toBeHidden();
  await page.locator("details summary").click();
  await expect(page.locator("details table tbody tr")).toHaveCount(30);
  await expect(page.locator("details table tbody tr").last()).toBeVisible();
});
