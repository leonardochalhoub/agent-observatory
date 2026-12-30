// Tarefa 341 (quadros Kanban; eval_2): a cabeça de cada coluna do Dashboard com o filtro no lugar do selo, o ícone de ordem e a pílula.
// Cena inventada (dashboard-cena.ts), relógio fixo. Na base estas asserções falham; a folha as faz passar.
// Guardas (já passam na base e não podem quebrar): texto da seta some abaixo de 198 px; alvos de 44 px até 900 px.
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { AGORA, cena, colunas, prontas, quadroFalso } from "./dashboard-cena";

const coluna = (page: Page, id: string) => page.locator(`section[data-testid="coluna-${id}"]`);
const caixa = async (l: Locator) => (await l.boundingBox())!;
const meio = (b: { y: number; height: number }) => b.y + b.height / 2;

/** Abre o Dashboard com ordem própria: o cartão 503 no topo de Planejada (como a rota de ordem devolve). */
async function abre(page: Page, url: string, largura: number, altura = 649, c = colunas({ concluida: prontas(6) })) {
  await page.setViewportSize({ width: largura, height: altura });
  await page.clock.setFixedTime(new Date(AGORA));
  await cena(page, { quadro: (p) => ({ ...quadroFalso(p, c), ordem: { versao: 2, lista: [503] } }) });
  await page.goto(url);
  await expect(page.locator('[data-testid="quadro-cartao"]:visible').first()).toBeVisible();
}

test("T341-1 (A-1, R-1, R-2): o filtro fica na linha do resumo, à direita, no lugar do selo de ordem", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/"), 1272);
  const col = coluna(page, "planejada");
  const [resumo, campo] = [await caixa(col.getByTestId("coluna-resumo")), await caixa(col.getByTestId("coluna-filtro"))];
  expect(Math.abs(meio(campo) - meio(resumo)), "na linha do resumo").toBeLessThanOrEqual(4);
  expect(campo.x, "à direita do resumo").toBeGreaterThan(resumo.x + resumo.width / 2);
});

test("T341-2 (A-3, R-4, R-5): com ordem própria, o selo é um botão de ícone, sem texto visível, com nome acessível", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/"), 1272);
  const selo = coluna(page, "planejada").getByTestId("coluna-ordem");
  const botao = selo.getByRole("button");
  await expect(botao, "um botão com ícone").toHaveCount(1);
  await expect(botao.locator("svg"), "ícone de pessoa").toHaveCount(1);
  await expect(selo, "sem o texto 'Ordem sua' visível").not.toContainText("Ordem sua");
  await expect(botao).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");
});

test("T341-3 (A-5, R-8, R-9): a setinha é pílula de 28 px com raio total, e o ícone gira ao abrir", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/"), 1272);
  const seta = coluna(page, "concluida").getByTestId("coluna-mais");
  const estado = () => seta.evaluate((e) => ({ raio: getComputedStyle(e).borderRadius, altura: Math.round(e.getBoundingClientRect().height), giro: getComputedStyle(e.querySelector("svg")!).transform }));
  const antes = await estado();
  expect(antes.raio, "pílula").toBe("999px");
  expect(antes.altura, "28 px visíveis").toBe(28);
  await seta.click();
  expect((await estado()).giro, "gira ao abrir").not.toBe(antes.giro);
});

test("T341-4 (A-6, R-11): com 240 px ou menos, o resumo ocupa a linha inteira, o filtro fica na linha do selo e não cobre o ícone", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/"), 1272);
  await page.addStyleTag({ content: 'section[data-testid="coluna-planejada"] { max-width: 240px !important; }' });
  const col = coluna(page, "planejada");
  const [cab, resumo, selo, campo] = [col.locator(".quadro-coluna-cab"), col.getByTestId("coluna-resumo"), col.getByTestId("coluna-ordem"), col.getByTestId("coluna-filtro")];
  const [b, r, s, f] = await Promise.all([cab, resumo, selo, campo].map(caixa));
  expect(r.width, "resumo na linha inteira").toBeGreaterThanOrEqual(b.width - 8);
  expect(Math.abs(meio(f) - meio(s)), "filtro na linha do selo").toBeLessThanOrEqual(6);
  const sobrepoe = f.x < s.x + s.width && s.x < f.x + f.width;
  expect(sobrepoe, "ícone e lupa sem sobreposição").toBe(false);
});

// Guarda: o texto da seta some abaixo de 198 px (regra de hoje, que o desenho mantém)
test("T341-5 guarda (R-10): abaixo de 198 px a seta é só o ícone, com o nome acessível", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/"), 1272);
  await page.addStyleTag({ content: 'section[data-testid="coluna-concluida"] { max-width: 190px !important; }' });
  const seta = coluna(page, "concluida").getByTestId("coluna-mais");
  await expect(seta.locator(".quadro-mais-texto")).toBeHidden();
  await expect(seta).toHaveAccessibleName(/^(Ver todas \(\d+\)|Recolher)$/);
});

// Guarda: até 900 px, o alvo de toque da seta tem 44 px
test("T341-6 guarda (R-12): a 390 px, a seta tem alvo de 44 px", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/"), 390, 844);
  await page.getByTestId("aba-concluida").click();
  const seta = coluna(page, "concluida").getByTestId("coluna-mais");
  expect(Math.round((await caixa(seta)).height), "alvo de 44 px").toBeGreaterThanOrEqual(44);
});

// Pendente (não escrito ainda): R-13, a mesma cabeça no quadro do Agile. Depende da pergunta 2 da spec (sem resumo).

// B-11: a 390 px, em repouso, a linha do Vigia (olho e custo) não invade os botões nem os campos do quadro
test("T341-7 (B-11): a 390 px, a linha do Vigia não invade botões nem campos do quadro", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/"), 390, 844);
  await page.getByTestId("aba-planejada").click();
  const choques = await page.evaluate(() => {
    const visivel = (e: Element) => (e as HTMLElement).offsetParent !== null;
    const vigia = [...document.querySelectorAll(".vigia-olho, .vg-dados")].filter(visivel).map((e) => e.getBoundingClientRect());
    const quadro = [...document.querySelectorAll(".quadro-abas button, .quadro-coluna-cab button, .quadro-coluna-cab input")].filter(visivel).map((e) => ({ rot: (e.textContent ?? "").trim() || e.getAttribute("aria-label") || e.tagName, b: e.getBoundingClientRect() }));
    return vigia.flatMap((v) => quadro.filter(({ b }) => v.left < b.right && b.left < v.right && v.top < b.bottom && b.top < v.bottom).map(({ rot }) => rot));
  });
  expect(choques, "nenhum botão ou campo do quadro sob a linha do Vigia").toEqual([]);
});

// B-12: as peças do Designer, verificadas no computador e no celular
test("T341-8 (B-12): ícone de ordem sem caixa, anel no foco, alvo de 44 px no celular, lupa de 12 px em repouso", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/"), 1272);
  const ordem = coluna(page, "planejada").getByTestId("coluna-ordem").getByRole("button");
  const estilo = () => ordem.evaluate((e) => { const s = getComputedStyle(e); return { borda: s.borderTopWidth, fundo: s.backgroundColor, cor: s.color }; });
  const tinta = await coluna(page, "planejada").locator(".quadro-coluna-cab h3").evaluate((e) => getComputedStyle(e).color);
  const repouso = await estilo();
  expect(repouso.borda, "sem borda").toBe("0px");
  expect(repouso.fundo, "sem fundo em repouso").toBe("rgba(0, 0, 0, 0)");
  expect(repouso.cor, "ícone na cor de tinta").toBe(tinta);
  await ordem.hover();
  expect((await estilo()).fundo, "fundo de 8% ao apontar").not.toBe("rgba(0, 0, 0, 0)");
  // foco por teclado de verdade (sai e volta com Tab): o anel é o do botão, na tinta, e não o anel geral do painel
  await ordem.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(ordem).toBeFocused();
  const anel = await ordem.evaluate((e) => { const s = getComputedStyle(e); return [s.outlineStyle, s.outlineWidth, s.outlineColor]; });
  expect(anel, "anel de 2 px no foco por teclado").toEqual(["solid", "2px", tinta]);
  expect(await coluna(page, "planejada").getByTestId("coluna-filtro").evaluate((e) => getComputedStyle(e).fontSize), "lupa com 12 px em repouso").toBe("12px");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId("aba-planejada").click();
  const caixa = await ordem.boundingBox();
  expect(caixa!.height, "toque de 44 px no celular").toBeGreaterThanOrEqual(44);
  expect(caixa!.width, "toque de 44 px no celular").toBeGreaterThanOrEqual(44);
  expect(await ordem.evaluate((e) => [getComputedStyle(e).marginTop, getComputedStyle(e).marginRight, getComputedStyle(e).marginBottom, getComputedStyle(e).marginLeft]), "margem -8 px").toEqual(["-8px", "-8px", "-8px", "0px"]);
  const lupa = (await coluna(page, "planejada").locator(".quadro-filtro").boundingBox())!;
  expect(Math.min(lupa.width, lupa.height), "alvo de 44 px na lupa").toBeGreaterThanOrEqual(44);
  const campo = coluna(page, "planejada").getByTestId("coluna-filtro");
  await campo.focus();
  expect(await campo.evaluate((e) => getComputedStyle(e).fontSize), "16 px só com o campo em uso").toBe("16px");
});
