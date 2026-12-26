// Teca, especialista-telas: as listas que os números do bloco "Quanto leva e quanto custa" abrem (body.md, B-9, A-6).
// Dados da cena (tempo-e-custo-cena.ts): 10 tarefas com 30 a 600 min; típico 60 min = "Gávea: mapa" (60 min).
import type { Page } from "@playwright/test";
import { expect, openFinops, test } from "./app";
import { comBloco } from "./tempo-e-custo-cena";

const bloco = (page: Page) => page.getByTestId("finops-tempo");
const grande = (page: Page, nome: string) => bloco(page).locator(`li[data-medida="${nome}"] .grande`).first();
const conta = (page: Page, nome: string) => bloco(page).locator(`li[data-medida="${nome}"] [data-conta]`).first();
const lista = (page: Page) => page.getByTestId("tempo-lista");

test("LI-1 (B-9, A-6): o número grande e a quantidade abrem a lista; do maior para o menor; tantas linhas quanto a quantidade; o típico marcado; Esc devolve o foco", async ({ page, start }) => {
  const app = await start();
  await comBloco(page);
  await openFinops(page, app);
  await page.getByTestId("periodo-mes").click(); // os dados do bloco são do Mês; a página abre em Semana
  await expect(page.getByTestId("periodo-mes")).toHaveAttribute("aria-pressed", "true");
  for (const [w, h] of [[1272, 649], [984, 662]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await grande(page, "tempo").click();
    await expect(lista(page)).toBeVisible();
    // 10 tarefas (conta: n = 10), 10 linhas; a primeira é a de 600 min (a maior)
    await expect(lista(page).locator("tbody tr"), `${w} px: linhas = quantidade`).toHaveCount(10);
    await expect(lista(page).locator("tbody tr").first().locator("th")).toContainText("Loja Aurora: vitrine");
    // o típico (60 min) marcado: "Gávea: mapa", a linha de 60 min
    await expect(lista(page).locator("tbody tr.tipico"), "uma linha marcada").toHaveCount(1);
    await expect(lista(page).locator("tbody tr.tipico th")).toContainText("Gávea: mapa");
    await expect(lista(page).locator("tfoot")).toContainText("Total: 10 tarefas");
    // altura até a janela menos 32 px, com Fechar à vista
    const caixa = await lista(page).boundingBox();
    expect(caixa!.height, `${w} px: altura até a janela − 32`).toBeLessThanOrEqual(h - 32 + 1);
    await expect(lista(page).getByTestId("tempo-fechar")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(lista(page)).toBeHidden();
    await expect(grande(page, "tempo"), "o foco volta ao número").toBeFocused();
  }
  // a quantidade também abre a lista (tela larga)
  await conta(page, "tempo").click();
  await expect(lista(page).locator("tbody tr")).toHaveCount(10);
});

test("LI-2 (B-9, A-6, a 390 px): só o número grande abre, com 44 px ou mais; Fechar numa linha; clique fora só fecha, sem abrir o número de baixo", async ({ page, start }) => {
  const app = await start();
  await comBloco(page);
  await openFinops(page, app);
  await page.getByTestId("periodo-mes").click(); // os dados do bloco são do Mês; a página abre em Semana
  await expect(page.getByTestId("periodo-mes")).toHaveAttribute("aria-pressed", "true");
  await page.setViewportSize({ width: 390, height: 844 });
  // a quantidade é texto a 390 px, não botão
  expect(await conta(page, "tempo").evaluate((e) => e.tagName), "a quantidade não é botão").not.toBe("BUTTON");
  const alvo = await grande(page, "tempo").boundingBox();
  expect(alvo!.width, "alvo de toque, largura").toBeGreaterThanOrEqual(44);
  expect(alvo!.height, "alvo de toque, altura").toBeGreaterThanOrEqual(44);
  await grande(page, "tempo").click();
  await expect(lista(page)).toBeVisible();
  // Fechar numa linha só: 44 px de altura e nowrap
  const fechar = lista(page).getByTestId("tempo-fechar");
  expect((await fechar.boundingBox())!.height, "Fechar: 44 px").toBeGreaterThanOrEqual(44);
  expect(await fechar.evaluate((e) => getComputedStyle(e).whiteSpace), "Fechar numa linha").toBe("nowrap");
  // clique fora do diálogo (no fundo da tela, 4 px da borda): fecha a lista; nada por baixo recebe o clique, então o custo não abre
  await page.mouse.click(4, 4);
  await expect(lista(page), "clique fora fecha, e a lista do custo não abriu no lugar dela").toBeHidden();
  // com a lista aberta, um clique fora só fecha: o período continua o de antes (a lista é modal, nada por baixo recebe clique)
  await grande(page, "tempo").click();
  await expect(lista(page), "a lista abre depois da busca").toBeVisible();
  await page.mouse.click(10, 10);
  await expect(lista(page)).toBeHidden();
  await expect(page.getByTestId("periodo-mes")).toHaveAttribute("aria-pressed", "true");
});
