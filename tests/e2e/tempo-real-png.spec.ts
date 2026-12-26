import { test, expect } from "./app";
import { abreExecucao, abreFolha, arvore, baixa, caminho, dados, espia, ESTADOS, lePng } from "./imagem";

test("TR-2 PNG contém resumo temporal visível e seus metadados", async ({ page, start }, info) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await espia(page);
  await caminho(page);
  await arvore(page, 2, { chefe: ESTADOS[0]! });
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  const cabecalho = page.getByTestId("cab-tempo");
  await expect(cabecalho).toBeVisible();
  const imagem = await baixa(page, page.getByTestId("baixar-imagem"), async () => {
    await page.getByTestId("baixar-imagem").focus();
    await page.keyboard.press("Enter");
  });
  expect(imagem.nome).toMatch(/\.png$/);
  const folha = await abreFolha(page, imagem, info);
  const metadados = await dados(folha);
  expect(metadados.flat().join(" ")).toContain("Trabalho");
  expect(metadados.flat().join(" ")).toContain("Espera");
  const png = lePng(imagem.png);
  expect(png.campo("exif:UserComment")).toContain("Trabalho:");
  expect(png.campo("exif:UserComment")).toContain("Espera:");
});
