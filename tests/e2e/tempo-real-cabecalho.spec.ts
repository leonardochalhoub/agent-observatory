import { test, expect } from "./app";
import { abreExecucao, arvore, caminho, espia, ESTADOS } from "./imagem";

test("TR-1 cabeçalho da execução usa início do grupo e decorrido coerente", async ({ page, start }) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await caminho(page);
  await arvore(page, 2, { chefe: ESTADOS[0]! });
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  const cabecalho = page.getByTestId("cab-tempo");
  await expect(cabecalho).toContainText("Início real");
  await expect(cabecalho).toContainText("Decorrido");
  const textos = await cabecalho.innerText();
  expect(textos).toMatch(/26\/12\/2026/);
});
