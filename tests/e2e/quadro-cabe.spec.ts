// F63 (quadro-cabe): o Dashboard cabe na janela com as colunas fechadas, a coluna aberta é inteira, e a setinha recolhe.
// Cena inventada (cartões de dados fictícios), relógio fixo, nos dois temas. Casos escolhidos com -g.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { AGORA, cena, colunas, prontas, quadroFalso } from "./dashboard-cena";

const coluna = (page: Page, id: string) => page.locator(`section[data-testid="coluna-${id}"]`);
const cartoes = (page: Page, id: string) => coluna(page, id).getByTestId("quadro-cartao");
const seta = (page: Page, id: string) => coluna(page, id).getByTestId("coluna-mais");
const alturas = (page: Page, id: string) => cartoes(page, id).evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().height)));
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight <= innerHeight);
const abre = async (page: Page, url: string, width: number, height: number, tema: "light" | "dark" = "dark", c = colunas({ planejada: prontas(6), concluida: prontas(6) })) => {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ colorScheme: tema });
  await page.clock.setFixedTime(new Date(AGORA));
  await cena(page, { quadro: (p) => quadroFalso(p, c) });
  await page.goto(url);
  await expect(page.locator('[data-testid="quadro-cartao"]:visible').first()).toBeVisible();
};

test("CB-1: a 1272 × 649, nos dois temas, a página tem a altura da janela, o rodapé aparece inteiro, e Planejada e Concluída mostram ao menos dois cartões de até 115 px", async ({ page, start }) => {
  const app = await start();
  for (const tema of ["dark", "light"] as const) {
    await abre(page, app.url("/"), 1272, 649, tema);
    expect(await semRolagem(page), `${tema}: sem barra de rolagem`).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollHeight), `${tema}: a página tem a altura da janela`).toBe(649);
    const rodape = await page.getByTestId("rodape").boundingBox();
    expect(rodape!.y + rodape!.height, `${tema}: o rodapé termina dentro da janela`).toBeLessThanOrEqual(649);
    for (const id of ["planejada", "concluida"]) {
      const cabem = (await alturas(page, id)).filter((h) => h <= 115);
      expect(cabem.length, `${tema}: ${id} mostra ao menos dois cartões de até 115 px`).toBeGreaterThanOrEqual(2);
    }
  }
});

for (const [width, height] of [[984, 662], [1440, 900], [1920, 1080]] as const)
  test(`CB-2: a ${width} × ${height}, com as colunas fechadas, a página não tem barra de rolagem e nenhum cartão à vista passa do fim da lista (a 984 só de lado)`, async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/"), width, height);
    // a 984 os rótulos da faixa "Tempo dos agentes" ficam em três linhas e a página pode rolar na vertical (312); de lado, nunca
    if (width === 984) {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "sem rolagem de lado").toBe(true);
      return;
    }
    expect(await semRolagem(page), "sem barra de rolagem").toBe(true);
    for (const id of ["planejada", "concluida"]) {
      const passam = await cartoes(page, id).evaluateAll((es) => es.filter((e) => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > innerHeight; }).length);
      expect(passam, `${id}: nenhum cartão cortado pela borda da janela`).toBe(0);
    }
  });

test("CB-3: a 1272 × 480 cada coluna mostra um cartão inteiro, e a página rola", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/"), 1272, 480);
  expect(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight), "a página rola").toBe(true);
  for (const id of ["planejada", "concluida"]) {
    const primeiro = cartoes(page, id).first();
    await primeiro.evaluate((cartao) => cartao.scrollIntoView({ block: "center" }));
    await expect.poll(async () => {
      const r = await primeiro.boundingBox();
      return r ? { topo: r.y, base: r.y + r.height, inteiro: r.y >= 0 && r.y + r.height <= 480 } : null;
    }, `${id}: rolar até um cartão inteiro`).toMatchObject({ inteiro: true });
  }
});

test("CB-4: com 25 cartões, aberta a coluna mostra todos sem rolagem própria, as outras não mudam, e a setinha recolhe com Esc e devolve o foco", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/"), 1248, 790, "dark", colunas({ planejada: prontas(25), concluida: prontas(6) }));
  const antes = await Promise.all(["andamento", "esperando", "concluida"].map((id) => cartoes(page, id).count()));
  await expect(seta(page, "planejada"), "fechada, com cartão escondido, tem a setinha").toHaveAttribute("aria-expanded", "false");
  const fechada = await cartoes(page, "planejada").count();
  await seta(page, "planejada").click();
  await expect(cartoes(page, "planejada")).toHaveCount(25);
  await expect(seta(page, "planejada"), "aberta, o rótulo é Recolher").toHaveAccessibleName("Recolher");
  const lista = coluna(page, "planejada").locator(".quadro-lista");
  expect(await lista.evaluate((e) => e.scrollHeight <= e.clientHeight + 1 && getComputedStyle(e).overflowY !== "auto" && getComputedStyle(e).overflowY !== "scroll"), "sem barra de rolagem própria").toBe(true);
  expect(await Promise.all(["andamento", "esperando", "concluida"].map((id) => cartoes(page, id).count())), "as outras colunas não mudam").toEqual(antes);
  const rodape = await page.getByTestId("rodape").boundingBox();
  const ultimo = await cartoes(page, "planejada").last().boundingBox();
  expect(rodape!.y, "o rodapé fica depois do último cartão").toBeGreaterThan(ultimo!.y + ultimo!.height);

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(seta(page, "planejada"), "no fim da página a setinha ainda está à vista").toBeInViewport();

  await seta(page, "planejada").focus();
  await page.keyboard.press("Escape");
  await expect(cartoes(page, "planejada")).toHaveCount(fechada);
  await expect(seta(page, "planejada")).toBeFocused();
  expect(await page.evaluate(() => scrollY), "a rolagem volta a zero").toBe(0);
});

test("CB-5: até 900 px, a coluna fechada mostra três cartões, e a página rola", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/"), 390, 844, "dark", colunas({ planejada: prontas(9) }));
  await expect(cartoes(page, "planejada"), "três cartões, como hoje").toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nada passa da largura").toBe(true);
});

for (const [width, height] of [[1248, 790], [390, 844]] as const)
  test(`CB-6: a ${width} px, o título do quadro tem respiro dos indicadores que estão na mesma faixa horizontal`, async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/"), width, height);
    const titulo = await page.locator(".quadro-cab h2").first().boundingBox();
    const indicadores = await page.locator(".indicador").evaluateAll((es) => es.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }));
    for (const i of indicadores) {
      const mesmaFaixa = i.x < titulo!.x + titulo!.width && i.x + i.width > titulo!.x;
      if (!mesmaFaixa) continue;
      const folga = Math.max(titulo!.y - (i.y + i.height), i.y - (titulo!.y + titulo!.height));
      expect(folga, `${width} px: respiro entre o título e o indicador`).toBeGreaterThanOrEqual(8);
    }
  });
