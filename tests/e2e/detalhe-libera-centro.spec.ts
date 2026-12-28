// F6c detalhe-libera-centro: a 1440, com o detalhe aberto, a lista de execuções some e o centro ganha espaço.
// Mensagens esperadas na base: DL-1 "lista visível com o detalhe aberto" (expected hidden); DL-2 "largura do centro: 6xx" (esperava ≥ 780); DL-3 "título cortado: ..." ; DL-4 passa na base (guarda: a lista volta).
import type { Page } from "@playwright/test";
import { expect, node, openRun, test } from "./app";

const LONGO = "Implementar a revisão visual completa do painel de execuções";
const tituloLongo = (page: Page) =>
  page.route("**/api/runs?id=*", async (route) => {
    const j = await (await route.fetch()).json();
    await route.fulfill({ json: { ...j, runs: j.runs.map((r: any) => ({ ...r, label: LONGO })) } });
  });

const abrirWorker = async (page: Page, app: any) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openRun(page, app, "tree-main");
  await node(page, "agent-tree-w1").click();
  await expect(page.getByTestId("detail")).toBeVisible();
};

test("DL-1: a 1440 com o detalhe aberto a lista some e ficam duas zonas, o centro e o detalhe de 380 px", async ({ page, start }) => {
  const app = await start();
  await abrirWorker(page, app);
  await expect(page.getByTestId("run-list"), "lista visível com o detalhe aberto").toBeHidden();
  const g = (await page.getByTestId("graph").boundingBox())!;
  const d = (await page.getByTestId("detail").boundingBox())!;
  expect(Math.round(d.width)).toBe(380);
  expect(g.x + g.width, "o grafo termina antes do detalhe").toBeLessThanOrEqual(d.x + 1);
});

test("DL-2: a 1440 com o detalhe aberto o centro tem pelo menos 780 px", async ({ page, start }) => {
  const app = await start();
  await abrirWorker(page, app);
  const g = (await page.getByTestId("graph").boundingBox())!;
  expect(g.width, `largura do centro: ${Math.round(g.width)}`).toBeGreaterThanOrEqual(780);
});

test("DL-3: a 1440 com o detalhe aberto o título da execução aparece inteiro, sem reticências, em até 2 linhas", async ({ page, start }) => {
  const app = await start();
  await tituloLongo(page);
  await abrirWorker(page, app);
  const t = page.getByTestId("cab-titulo");
  await expect(t).toHaveText(LONGO);
  const m = await t.evaluate((e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    const tops = new Set([...r.getClientRects()].map((q) => Math.round(q.top)));
    return { cortado: e.scrollWidth > e.clientWidth, linhas: tops.size, largura: Math.round(e.clientWidth) };
  });
  expect(m.cortado, `título cortado: ${JSON.stringify(m)}`).toBe(false);
  expect(m.linhas, `título em ${m.linhas} linhas: ${JSON.stringify(m)}`).toBeLessThanOrEqual(2);
});

test("DL-4: a 1440 com o detalhe aberto todo nó tem tamanho de fonte x zoom de pelo menos 12 px", async ({ page, start }) => {
  const app = await start();
  await abrirWorker(page, app);
  await expect(page.getByTestId("node").first()).toBeVisible();
  const menor = async () =>
    page.locator(".react-flow__node").evaluateAll((els) =>
      Math.min(...els.map((el) => {
        const corpo = el.querySelector(".grafo-no")!;
        return parseFloat(getComputedStyle(corpo).fontSize) * ((el as HTMLElement).getBoundingClientRect().width / (el as HTMLElement).offsetWidth);
      })));
  await expect.poll(menor).toBeGreaterThanOrEqual(12);
});

test("DL-5: ao fechar o detalhe a lista volta e as três zonas seguem a 1440", async ({ page, start }) => {
  const app = await start();
  await abrirWorker(page, app);
  await page.getByTestId("detail").getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(page.getByTestId("detail")).toHaveCount(0);
  await expect(page.getByTestId("run-list")).toBeVisible();
  const [l, g] = await Promise.all([page.getByTestId("run-list").boundingBox(), page.getByTestId("graph").boundingBox()]);
  expect(l!.x + l!.width).toBeLessThanOrEqual(g!.x + 1);
});
