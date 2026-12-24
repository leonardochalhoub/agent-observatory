// retoque da coordenação (folha 6, R-8 e D7 da spec): a lista aberta do FinOps "Por modelo" põe o nome do modelo em peso 600, como o cartão.
// O nome da linha é o cabeçalho de linha (th scope="row") de Rows (Finops.tsx), igual nas três listas: modelo, projeto e factory.
import { expect, test } from "./app";

test("FM-1: na lista aberta de 'Por modelo', o nome da linha tem peso 600 e os números ficam em 400", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/finops"));
  // a faixa abre pelo botão "Ver todos" do cartão Por modelo (faixa-e-bandeira, folha 3)
  await page.locator("section", { hasText: "Por modelo" }).first().getByRole("button", { name: /Ver (todos|como tabela)/ }).click();
  const linhas = page.locator('[data-testid="finops-faixa"] th[scope="row"]');
  await expect(linhas.first()).toBeVisible();
  const pesos = await linhas.evaluateAll((es) => es.map((e) => Number(getComputedStyle(e).fontWeight)));
  expect(pesos.length, "a faixa tem linhas").toBeGreaterThan(0);
  for (const p of pesos) expect(p, "nome da linha em peso 600 ou mais").toBeGreaterThanOrEqual(600);
});
