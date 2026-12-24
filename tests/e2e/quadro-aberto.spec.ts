// F48: "Ver todas (183)" mostra as 183. Acima de 900 px só a lista da coluna rola, com o nome da coluna e "Mostrar menos"
// sempre à vista; no celular quem rola é a página. Cena inventada, no tamanho do mês real mais cheio.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { AGORA, cena, colunas, prontas, quadroFalso } from "./dashboard-cena";

const MES = 183;
const coluna = (page: Page, id: string) => page.locator(`section[data-testid="coluna-${id}"]`);
const cartoes = (page: Page, id: string) => coluna(page, id).getByTestId("quadro-cartao");
/** A caixa de uma parte da coluna, contada do canto da própria coluna: levar o foco à lista pode rolar a página, e isso não é mover a parte. */
const caixa = (page: Page, seletor: string) =>
  coluna(page, "concluida").locator(seletor).evaluate((e) => {
    const [r, col] = [e.getBoundingClientRect(), e.closest("section")!.getBoundingClientRect()];
    return { x: Math.round(r.x - col.x), y: Math.round(r.y - col.y), width: Math.round(r.width), height: Math.round(r.height) };
  });
const larguras = (page: Page) => page.locator('section[data-testid^="coluna-"]').evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().width)));
const abre = async (page: Page, url: string, width: number, height: number) => {
  await page.setViewportSize({ width, height });
  await page.clock.setFixedTime(new Date(AGORA));
  await cena(page, { quadro: (p) => quadroFalso(p, colunas({ concluida: prontas(MES) })) });
  await page.goto(url);
  await expect(page.locator('[data-testid="quadro-cartao"]:visible').first()).toBeVisible();
};

for (const [width, height] of [[1248, 790], [984, 662]] as const)
  test(`QA-1: a ${width} × ${height}, a coluna aberta mostra todas, só a lista rola, e o fim diz que acabou`, async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/"), width, height);
    const mais = coluna(page, "concluida").getByTestId("coluna-mais");
    await expect(mais).toHaveText(`Ver todas (${MES})`);
    await expect(coluna(page, "concluida").getByTestId("coluna-rola"), "fechada, não há lista que role").toHaveCount(0);
    const antes = await larguras(page);
    await mais.click();
    await expect(cartoes(page, "concluida")).toHaveCount(MES);
    expect(await larguras(page), "nenhuma coluna muda de largura").toEqual(antes);
    const lista = coluna(page, "concluida").getByRole("region", { name: `Concluída, ${MES} tarefas`, exact: true });
    await expect(lista).toHaveAttribute("tabindex", "0");
    const { y: topo, height: altura } = await caixa(page, ".quadro-rola");
    expect(altura, "a altura da lista: a da janela menos 200, entre 360 e 720").toBeCloseTo(Math.max(360, Math.min(height - 200, 720)), 0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "nada passa da largura").toBe(true);

    // o nome da coluna e o botão ficam fora da rolagem; o degradê diz para que lado há mais
    const moldura = coluna(page, "concluida").locator(".quadro-moldura");
    await expect(moldura).toHaveAttribute("data-abaixo", "");
    await expect(moldura).not.toHaveAttribute("data-acima", "");
    const [nome, botao] = [await caixa(page, "h3"), await caixa(page, ".quadro-mais")];
    expect(nome.y + nome.height).toBeLessThanOrEqual(topo);
    expect(botao.y).toBeGreaterThanOrEqual(topo + altura);
    expect(botao.height).toBeGreaterThanOrEqual(44);
    await lista.focus();
    await page.keyboard.press("End");
    await expect(cartoes(page, "concluida").last()).toBeInViewport();
    await expect(moldura).toHaveAttribute("data-acima", "");
    await expect(moldura).not.toHaveAttribute("data-abaixo", "");
    expect(await caixa(page, "h3"), "rolar a lista não move o nome da coluna").toEqual(nome);
    expect(await caixa(page, ".quadro-mais")).toEqual(botao);

    await cartoes(page, "concluida").last().focus();
    await page.keyboard.press("Escape");
    await expect(cartoes(page, "concluida")).toHaveCount(3);
    await expect(mais).toBeFocused();
  });

test("QA-2: a coluna aberta que cabe inteira não rola, não vira parada do teclado e não mostra degradê", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await cena(page);
  await page.goto(app.url("/"));
  await coluna(page, "planejada").getByTestId("coluna-mais").click();
  await expect(cartoes(page, "planejada")).toHaveCount(4);
  const lista = coluna(page, "planejada").getByTestId("coluna-rola");
  expect(await lista.evaluate((e) => e.scrollHeight <= e.clientHeight + 1), "quatro cartões cabem").toBe(true);
  await expect(lista).not.toHaveAttribute("tabindex", /.*/);
  await expect(coluna(page, "planejada").locator(".quadro-moldura")).not.toHaveAttribute("data-abaixo", "");
});

test("QA-3: no celular a página rola inteira, e \"Mostrar menos\" fica preso embaixo da tela até o fim da lista", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/"), 390, 844);
  await page.getByTestId("aba-concluida").click();
  await coluna(page, "concluida").getByTestId("coluna-mais").click();
  await expect(cartoes(page, "concluida")).toHaveCount(MES);
  const lista = coluna(page, "concluida").getByTestId("coluna-rola");
  expect(await lista.evaluate((e) => getComputedStyle(e).overflowY), "a lista não tem rolagem própria").toBe("visible");
  const mais = coluna(page, "concluida").getByTestId("coluna-mais");
  for (const n of [1, 60, 183]) {
    await cartoes(page, "concluida").nth(n - 1).scrollIntoViewIfNeeded();
    await expect(mais, `perto do cartão ${n}`).toBeInViewport({ ratio: 1 });
    expect((await mais.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await mais.click();
  await expect(cartoes(page, "concluida")).toHaveCount(3);
  await expect(mais).toBeInViewport();
});

for (const [width, height] of [[1248, 790], [984, 662]] as const)
  test(`QA-4: a ${width} × ${height}, nenhum cartão da coluna aberta passa da borda direita da lista`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width, height });
    await page.clock.setFixedTime(new Date(AGORA));
    await cena(page, { quadro: (p) => quadroFalso(p, colunas({ planejada: prontas(24), concluida: prontas(77) })) });
    await page.goto(app.url("/"));
    for (const [id, quantas] of [["concluida", 77], ["planejada", 24]] as const) {
      await coluna(page, id).getByTestId("coluna-mais").click();
      await expect(cartoes(page, id)).toHaveCount(quantas);
      const passam = await coluna(page, id).getByTestId("coluna-rola").evaluate((lista) => {
        const fim = lista.getBoundingClientRect().left + lista.clientLeft + lista.clientWidth;
        return [...lista.querySelectorAll('[data-testid="quadro-cartao"]')].map((c) => Math.round(c.getBoundingClientRect().right - fim)).filter((px) => px > 0);
      });
      expect(passam, `${id}: quantos px cada cartão passa da borda`).toEqual([]);
    }
  });
