// F48/F63: "Ver todas (183)" mostra as 183, e a página cresce. A coluna aberta não tem rolagem própria; a setinha
// do cabeçalho (grudado no alto) recolhe. No celular a página rola inteira. Cena inventada, no tamanho do mês real mais cheio.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { AGORA, cena, colunas, prontas, quadroFalso } from "./dashboard-cena";

const MES = 183;
const coluna = (page: Page, id: string) => page.locator(`section[data-testid="coluna-${id}"]`);
const cartoes = (page: Page, id: string) => coluna(page, id).getByTestId("quadro-cartao");
const larguras = (page: Page) => page.locator('section[data-testid^="coluna-"]').evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().width)));
const abre = async (page: Page, url: string, width: number, height: number) => {
  await page.setViewportSize({ width, height });
  await page.clock.setFixedTime(new Date(AGORA));
  await cena(page, { quadro: (p) => quadroFalso(p, colunas({ concluida: prontas(MES) })) });
  await page.goto(url);
  await expect(page.locator('[data-testid="quadro-cartao"]:visible').first()).toBeVisible();
};

for (const [width, height] of [[1248, 790], [984, 662]] as const)
  test(`QA-1: a ${width} × ${height}, a coluna aberta mostra todas, sem rolagem própria, a página cresce, e a setinha recolhe`, async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/"), width, height);
    const mais = coluna(page, "concluida").getByTestId("coluna-mais");
    await expect(mais).toHaveAccessibleName(`Ver todas (${MES})`);
    await expect(coluna(page, "concluida").getByTestId("coluna-rola"), "a coluna não tem lista com rolagem própria").toHaveCount(0);
    const antes = await larguras(page);
    const fechada = await cartoes(page, "concluida").count();
    await mais.click();
    await expect(cartoes(page, "concluida")).toHaveCount(MES);
    expect(await larguras(page), "nenhuma coluna muda de largura").toEqual(antes);
    expect(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight), "a página cresce").toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "nada passa da largura").toBe(true);
    await expect(mais).toHaveAccessibleName("Recolher");

    await cartoes(page, "concluida").last().focus();
    await page.keyboard.press("Escape");
    await expect(cartoes(page, "concluida")).toHaveCount(fechada);
    await expect(mais).toBeFocused();
  });

test("QA-2: a coluna aberta que cabe inteira não rola e não vira parada do teclado", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await cena(page);
  await page.goto(app.url("/"));
  await coluna(page, "planejada").getByTestId("coluna-mais").click();
  await expect(cartoes(page, "planejada")).toHaveCount(4);
  const lista = coluna(page, "planejada").locator(".quadro-lista");
  expect(await lista.evaluate((e) => e.scrollHeight <= e.clientHeight + 1), "quatro cartões cabem").toBe(true);
  await expect(lista).not.toHaveAttribute("tabindex", /.*/);
});

test("QA-3: no celular a página rola inteira, a setinha fica à vista no alto da coluna em qualquer altura, e recolhe", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/"), 390, 844);
  await page.getByTestId("aba-concluida").click();
  await coluna(page, "concluida").getByTestId("coluna-mais").click();
  await expect(cartoes(page, "concluida")).toHaveCount(MES);
  const lista = coluna(page, "concluida").locator(".quadro-lista");
  expect(await lista.evaluate((e) => getComputedStyle(e).overflowY), "a lista não tem rolagem própria").toBe("visible");
  const seta = coluna(page, "concluida").getByTestId("coluna-mais");
  for (const n of [1, 60, 183]) {
    await cartoes(page, "concluida").nth(n - 1).scrollIntoViewIfNeeded();
    await expect(seta, `perto do cartão ${n}`).toBeInViewport({ ratio: 1 });
    // a pílula tem 28 px; o alvo de toque de 44 px é o ::after com inset de -8 px em cima e embaixo
    expect(await seta.evaluate((e) => (e as HTMLElement).offsetHeight - 2 * parseFloat(getComputedStyle(e, "::after").top)), "alvo de 44 px").toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await seta.click();
  await expect(cartoes(page, "concluida")).toHaveCount(3);
  // mudança de teste (T-20261225-dashboard-tres-tempos, Open Questions): com a faixa empilhada no celular, depois de recolher a seta pode
  // sair da vista sem rolagem. A conferência rola até ela e confere que está alcançável. Se o dono quiser a seta à vista sem rolar, é mudança de produto.
  await seta.scrollIntoViewIfNeeded();
  await expect(seta).toBeInViewport();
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
      const passam = await coluna(page, id).locator(".quadro-lista").evaluate((lista) => {
        const fim = lista.getBoundingClientRect().left + lista.clientLeft + lista.clientWidth;
        return [...lista.querySelectorAll('[data-testid="quadro-cartao"]')].map((c) => Math.round(c.getBoundingClientRect().right - fim)).filter((px) => px > 0);
      });
      expect(passam, `${id}: quantos px cada cartão passa da borda`).toEqual([]);
    }
  });

test("QA-4: no celular, se a altura acima do quadro muda sem rolagem, o cabeçalho da coluna aberta continua à vista", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/"), 390, 844);
  await page.getByTestId("aba-concluida").click();
  await coluna(page, "concluida").getByTestId("coluna-mais").click();
  await expect(cartoes(page, "concluida")).toHaveCount(MES);
  // sem âncora de rolagem, encolher o que está acima move a coluna sem nenhum evento de rolagem
  await page.evaluate(() => {
    document.documentElement.style.overflowAnchor = "none";
    const vao = document.createElement("div");
    vao.id = "qa4-vao";
    vao.style.height = "600px";
    document.body.prepend(vao);
  });
  await cartoes(page, "concluida").nth(59).scrollIntoViewIfNeeded();
  const seta = coluna(page, "concluida").getByTestId("coluna-mais");
  await expect(seta).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => document.getElementById("qa4-vao")!.remove());
  await expect(seta, "depois de a página encolher acima da coluna").toBeInViewport({ ratio: 1 });
});
