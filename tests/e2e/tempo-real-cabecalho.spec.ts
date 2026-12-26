import { test, expect } from "./app";
import { abreExecucao, arvore, caminho, ESTADOS } from "./imagem";

test("TR-1 execução usa primeiro início do grupo e fim coerente", async ({ page, start }) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await caminho(page);
  await arvore(page, 2, {
    chefe: ESTADOS[0]!,
    muda: (tree) => {
      tree.nodes.forEach((n: any) => {
        n.startedAt = "2026-12-26T03:35:23.428Z";
        n.endedAt = "2026-12-26T17:30:20.876Z";
      });
      tree.nodes[1].startedAt = "2026-12-26T17:18:42.604Z";
    },
  });
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  const cabecalho = page.getByTestId("cab-tempo");
  await expect(cabecalho).toContainText("Início real");
  await expect(cabecalho).toContainText("Decorrido");
  const texto = (await cabecalho.innerText()).replace(/\s+/g, " ");
  expect(texto).toContain("Início real: 26/12/2026 00:35:23");
  expect(texto).toContain("Decorrido: 13 h 54 min");
});
