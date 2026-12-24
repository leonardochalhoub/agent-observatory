// F37: com os workers recolhidos na tela, a imagem traz todos eles à vista, com as ligações, e a tela volta a ficar recolhida.
import { node, test } from "./app";
import { abreExecucao, abreFolha, arvore, baixa, caixas, espia, expect, linhas } from "./imagem";

test("RC-1: workers recolhidos saem na imagem visíveis, no lugar da tela aberta e com todas as ligações", async ({ page, start }, info) => {
  await page.setViewportSize({ width: 1248, height: 790 });
  await espia(page);
  await arvore(page, 8);
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  const grafo = page.getByTestId("graph");
  await expect(grafo).toHaveAttribute("data-caixas", "9");
  await expect.poll(async () => (await linhas(grafo)).length, "as ligações da tela aberta").toBeGreaterThanOrEqual(8);
  const aberta = { ids: (await caixas(grafo)).map((c) => c.id), linhas: (await linhas(grafo)).length };
  await page.getByTestId("workers-toggle").click();
  await expect(node(page, "tree-main")).toBeVisible();
  await expect.poll(() => grafo.locator(".react-flow__node").count(), "recolhida").toBeLessThan(9);

  const folha = await abreFolha(page, await baixa(page, page.getByTestId("baixar-imagem")), info);
  const nos = await folha.locator(".react-flow__node").evaluateAll((n) => n.map((e) => [getComputedStyle(e).visibility, (e as HTMLElement).style.minHeight !== "0px"]));
  expect(nos, "todas as caixas à vista, com a altura da fileira").toEqual(Array(9).fill(["visible", true]));
  expect((await caixas(folha.locator("svg").first())).map((c) => c.id)).toEqual(aberta.ids);
  expect((await linhas(folha.locator("svg").first())).length, "tantas ligações quanto na tela aberta").toBe(aberta.linhas);
  await expect(page.getByTestId("workers-toggle")).toHaveAttribute("aria-expanded", "false");
});
