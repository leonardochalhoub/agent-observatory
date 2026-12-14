// Aba Decisões (folha detalhe-decisoes): DOM sobre a resposta da rota, com decisões sintéticas.
import type { Page } from "@playwright/test";
import { expect, node, openDetailTab, openRun, test, type App } from "./app";

const linha = (n: number) => ({ tipo: "registrada", texto: `decisão sintética ${n}`, fonte: `fonte.jsonl:${n}`, instante: null, cortada: false });

async function abrir(page: Page, app: App, decisoes: unknown[]) {
  await page.route("**/api/runs/*/agentes/*", async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({ json: { ...data, decisoes } });
  });
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  return openDetailTab(page, "decisoes");
}

test("D-1 sem decisão, a aba diz que a fonte não registrou", async ({ page, start }) => {
  const painel = await abrir(page, await start(), []);
  await expect(painel).toContainText("Nenhuma decisão registrada pela fonte");
});

test("D-2 cada linha mostra o texto e a fonte, na ordem recebida", async ({ page, start }) => {
  const painel = await abrir(page, await start(), [linha(1), linha(2), linha(3), linha(4), linha(5)]);
  const linhas = painel.getByTestId("detail-decisao");
  await expect(linhas).toHaveCount(5);
  for (let n = 1; n <= 5; n++) {
    await expect(linhas.nth(n - 1)).toContainText(`decisão sintética ${n}`);
    await expect(linhas.nth(n - 1)).toContainText(`fonte.jsonl:${n}`);
  }
  await expect(painel.getByTestId("detail-decisoes-mais")).toHaveCount(0);
});

test("D-3 30 decisões não têm botão", async ({ page, start }) => {
  const painel = await abrir(page, await start(), Array.from({ length: 30 }, (_, i) => linha(i + 1)));
  await expect(painel.getByTestId("detail-decisao")).toHaveCount(30);
  await expect(painel.getByTestId("detail-decisoes-mais")).toHaveCount(0);
});

test("D-4 31 decisões mostram 30 e mais 1", async ({ page, start }) => {
  const painel = await abrir(page, await start(), Array.from({ length: 31 }, (_, i) => linha(i + 1)));
  await expect(painel.getByTestId("detail-decisao")).toHaveCount(30);
  await expect(painel.getByTestId("detail-decisoes-mais")).toHaveText("mais 1");
  await painel.getByTestId("detail-decisoes-mais").click();
  await expect(painel.getByTestId("detail-decisao")).toHaveCount(31);
});

test("D-5 supervisor real da fixture: a rota entrega a linha de modelo com a fonte", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  const painel = await openDetailTab(page, "decisoes");
  await expect(painel.getByTestId("detail-decisao").first()).toContainText("modelo claude-sonnet-5-5");
  await expect(painel.getByTestId("detail-decisao").first()).toContainText("Fonte:");
});
