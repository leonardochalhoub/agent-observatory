// Tarefa 348: a barra de filtro completa o endereço dos links de tela; o de um arquivo para baixar não é link de tela.
import { expect, test } from "./app";
import { cena } from "./dashboard-cena";

test("LD-1 com factory escolhida, um link blob: de download fica como veio e o arquivo baixa", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/tarefas?factory=fa-loja"));
  await expect(page.getByTestId("faixa").locator(".ao-vivo")).toBeVisible();
  const href = await page.evaluate(() => {
    const a = document.body.appendChild(document.createElement("a"));
    a.id = "arquivo";
    a.href = URL.createObjectURL(new Blob(["x"]));
    a.download = "arquivo.txt";
    a.textContent = "baixar";
    a.style.cssText = "position:fixed;top:0;left:0;z-index:99999";
    return a.getAttribute("href")!;
  });
  const [baixa] = await Promise.all([page.waitForEvent("download", { timeout: 10_000 }), page.locator("#arquivo").click()]);
  expect(await baixa.failure()).toBeNull();
  await expect(page.locator("#arquivo")).toHaveAttribute("href", href);
});
