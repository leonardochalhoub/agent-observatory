// Teca, especialista-telas: o bloco "Quanto leva e quanto custa" segue o período; a factory do filtro escolhe a linha de porFactory (decisão 1, body.md).
// Cena: "semana" = típico 30 min; "mês" = típico 60 min ("1,0 h"); "mês + Aurora" = típico 50 min (seis tarefas).
import type { Page } from "@playwright/test";
import { expect, openFinops, test } from "./app";
import { comBloco } from "./tempo-e-custo-cena";

const grande = (page: Page, nome: string) => page.getByTestId("finops-tempo").locator(`li[data-medida="${nome}"] .grande`).first();

test("FI-1 (B-1): trocar o período e a factory de Últimas operações muda as medidas sem recarregar a página; o campo Factory fica como foi escolhido", async ({ page, start }) => {
  const app = await start();
  await comBloco(page);
  await openFinops(page, app);
  // marca na janela: se a página recarregar, a marca some
  await page.evaluate(() => {
    (window as any).__marca = 1;
  });
  await page.getByTestId("periodo-semana").click();
  await expect(grande(page, "tempo"), "semana: típico 30 min").toHaveText("30 min");
  await page.getByTestId("periodo-mes").click();
  await expect(grande(page, "tempo"), "mês: típico 1,0 h").toHaveText("1,0 h");
  // a factory é a das Últimas operações: Aurora tem seis tarefas, típico 50 min
  const filtro = page.getByTestId("finops-operacoes").getByRole("combobox", { name: "Factory" });
  await filtro.selectOption({ label: "Aurora" });
  await expect(grande(page, "tempo"), "Aurora: típico 50 min").toHaveText("50 min");
  await expect(filtro, "o campo Factory não muda sozinho").toHaveValue("aurora");
  expect(await page.evaluate(() => (window as any).__marca), "sem recarregar").toBe(1);
});

test("FI-2 (colisão): a resposta de um período antigo que chega depois não aparece; fica a do último período escolhido", async ({ page, start }) => {
  const app = await start();
  await comBloco(page);
  // a resposta de "semana" demora 800 ms (a cena responde depois, pelo fallback da cena de "mês")
  await page.route(/\/api\/finops\?.*period=semana/, async (route) => {
    await new Promise((r) => setTimeout(r, 800));
    await route.fallback();
  });
  await openFinops(page, app);
  await page.getByTestId("periodo-semana").click();
  await page.getByTestId("periodo-mes").click();
  await expect(grande(page, "tempo")).toHaveText("1,0 h");
  // espera a resposta atrasada de "semana" chegar e confere que ela não tomou o lugar
  await page.waitForTimeout(1200);
  await expect(grande(page, "tempo"), "a resposta atrasada não aparece").toHaveText("1,0 h");
});
