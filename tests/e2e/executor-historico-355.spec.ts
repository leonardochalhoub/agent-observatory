// Fixture de navegador inteiramente sintética: nó de executor encerrado, em três idiomas.
import { test, expect } from "./app";
import { abreTarefa, arvore, grupo } from "./imagem";

for (const [idioma, rotulo] of [["pt", "Concluído"], ["es", "Completado"], ["en", "Done"]] as const) {
  test(`EH-1 (${idioma}): o executor histórico concluído tem rótulo explícito`, async ({ browser, start }) => {
    const app = await start();
    const page = await browser.newPage({ viewport: { width: 1248, height: 790 } });
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
    const run = app.runId("tree-main");
    await abreTarefa(page, app, [grupo(1, run)]);
    await arvore(page, 1, { muda: (tree) => {
      tree.nodes[1].name = "executor histórico sintético";
      tree.nodes[1].estado = { codigo: "concluido", texto: "Concluído", motivo: null, prova: "resultado exec sintético" };
    } });
    await expect(page.getByTestId("node").filter({ hasText: "executor histórico sintético" })).toBeVisible();
    await expect(page.getByTestId("node-estado").filter({ hasText: rotulo })).toBeVisible();
  });
}
