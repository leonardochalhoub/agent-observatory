// T-20261230-factory-school-recorte: cada língua mostra o seu recorte da Tokenomics, um arquivo diferente por língua.
import { expect, test } from "./app";

test("FR-1 o recorte da Tokenomics é da língua da aula e o arquivo responde", async ({ page, start }) => {
  const app = await start();
  const arquivos: string[] = [];
  for (const [lingua, nome] of [["pt", "periodo"], ["es", "periodo-es"], ["en", "periodo-en"]] as const) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: lingua, url: app.origin }]);
    await page.goto(app.url("/factory-school"));
    const imagem = page.locator('[data-figura="tokenomics"] > svg image');
    await expect(imagem, lingua).toHaveAttribute("href", new RegExp(`aula-tokenomics-${nome}\\.[^/]*png`));
    const href = (await imagem.getAttribute("href"))!;
    expect((await page.request.get(app.url(href))).status(), href).toBe(200);
    arquivos.push(href);
  }
  expect(new Set(arquivos).size).toBe(3);
});
