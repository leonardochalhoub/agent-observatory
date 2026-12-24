// F13a execucoes-rota: a lista de execuções ganha endereço próprio, /execucoes; a raiz fica livre para o Dashboard.
import { expect, test } from "./app";

const ativa = 'header.top nav a[aria-current="page"]';

test("ER-1: /execucoes abre a lista, com o aviso ao vivo e a aba marcada; a aba leva a ela", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/tarefas"));
  await page.locator("header.top nav a", { hasText: "Execuções" }).click();
  await expect(page).toHaveURL(/\/execucoes$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Execuções");
  await expect(page.getByTestId("run-list")).toBeVisible();
  await expect(page.getByTestId("run-item").first()).toBeVisible();
  await expect(page.locator(".ao-pilula")).toHaveAttribute("data-estado", "vivo");
  await expect(page.locator(ativa)).toHaveText(["Execuções"]);
});

test("ER-2: a execução aberta segue em /?run=, marca Execuções, e a aba e o aviso de execução inexistente levam a /execucoes", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/execucoes"));
  await page.locator(`a[href="/?run=${app.runId("tree-main")}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/\\?run=${app.runId("tree-main")}$`));
  await expect(page.locator(ativa)).toHaveText(["Execuções"]);
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: /^Execuções/ }).click();
  await expect(page).toHaveURL(/\/execucoes(\?|$)/);
  await page.goto(app.url("/?run=999999"));
  await expect(page.locator(ativa)).toHaveText(["Execuções"]);
  await expect(page.getByRole("link", { name: "Voltar às execuções" })).toHaveAttribute("href", "/execucoes");
});

test("ER-3: sem resposta, a lista diz isso no endereço novo e “Tentar de novo” a traz de volta", async ({ page, start }) => {
  const app = await start();
  let fora = true;
  await page.route(/\/api\/runs(\?|$)/, (route) => (fora ? route.abort() : route.continue()));
  await page.goto(app.url("/execucoes"));
  const denovo = page.getByRole("button", { name: "Tentar de novo" });
  await expect(denovo.first()).toBeVisible();
  fora = false;
  await denovo.first().click();
  await expect(page.getByTestId("run-item").first()).toBeVisible();
  await expect(denovo).toHaveCount(0);
});
