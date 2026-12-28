// F63 (filtro-na-coluna): o filtro de cada coluna do quadro. Cena inventada, relógio fixo; janela alta onde se conta cartão.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { AGORA, avisosFalsos, cartao, cena, colunas, prontas, quadroFalso } from "./dashboard-cena";
import { razao } from "./telas";

const um = (numero: number, titulo: string, bot: string, factory: string, pontos: number, nanoUsd: number, min: number) =>
  cartao(numero, titulo, "criado", "Planejada", 30, {
    bot, factory, pontos,
    total: { tokens: { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 2 }, nanoUsd, missing: 0, calls: 1, startedAt: null, endedAt: null, durationMs: min * 60_000, agents: 1 },
  });
const A = um(221, "Baixar a imagem em alta", "Ana", "Agenda", 8, 22_100_000_000, 58);
const B = um(122, "Rodapé em todas as telas", "Bia", "Padaria", 5, 12_700_000_000, 5);
const C = um(305, "Cardápio da semana", "Bia", "Agenda", 8, 3_050_000_000, 5);
const BASE = () => colunas({ planejada: [A, B, C], concluida: prontas(6) });

const coluna = (page: Page, id: string) => page.locator(`section[data-testid="coluna-${id}"]`);
const campo = (page: Page, id: string) => coluna(page, id).getByTestId("coluna-filtro");
const numeros = (page: Page, id: string) => coluna(page, id).getByTestId("quadro-cartao").evaluateAll((es) => es.map((e) => Number((e as HTMLElement).dataset.numero)));
const cabecalho = (page: Page, id: string) => coluna(page, id).locator(".quadro-coluna-cab").evaluate((e) => Math.round(e.getBoundingClientRect().height));
/** Distância do primeiro cartão ao alto da própria coluna. */
const primeiro = (page: Page, id: string) => coluna(page, id).evaluate((e) => Math.round(e.querySelector('[data-testid="quadro-cartao"]')!.getBoundingClientRect().y - e.getBoundingClientRect().y));
const abre = async (page: Page, url: string, width = 1440, height = 2400, tema: "light" | "dark" = "dark", c = BASE()) => {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ colorScheme: tema });
  await page.clock.setFixedTime(new Date(AGORA));
  const cenario = await cena(page, { quadro: (p) => quadroFalso(p, c) });
  await page.goto(url);
  await expect(page.locator('[data-testid="quadro-cartao"]:visible').first()).toBeVisible();
  return cenario;
};

test("FC-1: só coluna com tarefa tem filtro; parado é uma dica sem fundo na linha do número, com 4,5:1, e o cabeçalho não muda", async ({ page, start }) => {
  const app = await start();
  for (const tema of ["dark", "light"] as const) {
    await abre(page, app.url("/"), 1440, 2400, tema);
    await expect(campo(page, "erro"), "coluna vazia não tem campo").toHaveCount(0);
    for (const id of ["planejada", "andamento", "esperando", "concluida"]) await expect(campo(page, id)).toHaveCount(1);
    const dica = campo(page, "planejada");
    await expect(dica).toHaveAttribute("placeholder", "Filtrar");
    await expect(dica).toHaveAccessibleName("Filtrar Planejada");
    const cor = await dica.evaluate((e) => [getComputedStyle(e, "::placeholder").color, getComputedStyle(e.closest("section")!).backgroundColor, getComputedStyle(e).backgroundColor, getComputedStyle(e, "::placeholder").opacity, getComputedStyle(e).opacity]);
    expect(cor[2], `${tema}: sem fundo`).toBe("rgba(0, 0, 0, 0)");
    expect(cor.slice(3), `${tema}: sem opacidade que apague a dica`).toEqual(["1", "1"]);
    expect(razao(cor[0]!, cor[1]!), `${tema}: contraste da dica`).toBeGreaterThanOrEqual(4.5);
    const [t, d, col] = await Promise.all([coluna(page, "planejada").getByTestId("coluna-resumo"), dica, coluna(page, "planejada")].map(async (l) => (await l.boundingBox())!));
    expect(Math.abs(t.y + t.height / 2 - (d.y + d.height / 2)), "na linha do resumo").toBeLessThanOrEqual(4);
    expect(d.x, "à direita do começo do resumo").toBeGreaterThan(t.x + 20);
    expect(d.x + d.width).toBeLessThanOrEqual(col.x + col.width);
    const antes = [await cabecalho(page, "planejada"), await primeiro(page, "planejada")];
    await dica.click();
    expect([await cabecalho(page, "planejada"), await primeiro(page, "planejada")], "ao clicar nada se mexe").toEqual(antes);
    await dica.pressSequentially("a");
    expect(await cabecalho(page, "planejada"), "durante").toBe(antes[0]);
    await dica.fill("");
    await dica.blur();
    expect([await cabecalho(page, "planejada"), await primeiro(page, "planejada")], "depois").toEqual(antes);
  }
});

test("FC-2: a cada letra fica só o que combina, com a contagem, a marca e a linha que diz por quê; nada encontrado oferece limpar", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/"));
  const f = campo(page, "planejada");
  const col = coluna(page, "planejada");
  const contagem = col.getByTestId("filtro-contagem");
  const linha = col.getByTestId("cartao-filtro-linha");
  const concluidas = await numeros(page, "concluida");
  await f.pressSequentially("22");
  expect(await numeros(page, "planejada")).toEqual([221]);
  await expect(contagem).toHaveText("1 de 3");
  await expect(linha, "o custo está à vista").toHaveCount(0);
  await expect(col.locator('[data-testid="quadro-meta"] mark')).toHaveText("22");
  expect(await numeros(page, "concluida"), "a outra coluna não muda").toEqual(concluidas);
  await f.fill("agenda");
  expect(await numeros(page, "planejada"), "a ordem não muda").toEqual([221, 305]);
  await expect(contagem).toHaveText("2 de 3");
  await f.fill("padaria");
  await expect(linha).toHaveText("factory Padaria");
  await expect(linha.locator("mark")).toHaveText("Padaria");
  await f.fill("rodape");
  await expect(col.locator('[data-testid="quadro-titulo"] mark')).toHaveText("Rodapé");
  await expect(linha).toHaveCount(0);
  await f.fill("05");
  expect(await numeros(page, "planejada")).toEqual([]);
  await expect(contagem).toHaveText("0 de 3");
  await expect(col.getByTestId("filtro-nada")).toContainText("Nada em Planejada com “05”.");
  await col.getByTestId("filtro-nada").getByRole("button", { name: "Limpar filtro" }).click();
  expect(await numeros(page, "planejada")).toEqual([221, 122, 305]);
  await expect(f).toHaveValue("");
  await f.fill("bia");
  await col.getByTestId("filtro-limpar").click();
  await expect(f).toHaveValue("");
  await expect(contagem).toHaveCount(0);
});

test("FC-3: dado novo passa pelo filtro sem tirar o foco, o cursor nem o texto", async ({ page, start }) => {
  const app = await start();
  const avisos = await avisosFalsos(page);
  const cenario = await abre(page, app.url("/"));
  const f = campo(page, "planejada");
  await f.pressSequentially("bia");
  await f.press("ArrowLeft");
  cenario.quadro = (p) => quadroFalso(p, colunas({ planejada: [um(401, "Cartaz da feira", "Bia", "Agenda", 1, 1_000_000_000, 1), um(402, "Lista de compras", "Ana", "Agenda", 1, 1_000_000_000, 1), A, B, C], concluida: prontas(6) }));
  await avisos.pronto();
  await avisos.manda();
  await expect.poll(() => numeros(page, "planejada")).toEqual([401, 122, 305]);
  await expect(f).toBeFocused();
  await expect(f).toHaveValue("bia");
  expect(await f.evaluate((e) => (e as HTMLInputElement).selectionStart)).toBe(2);
  await expect(coluna(page, "planejada").getByTestId("filtro-contagem")).toHaveText("3 de 5");
});

test("FC-4: Esc limpa e só depois recolhe; o texto volta ao recarregar; coluna que esvazia guarda o campo até perder o foco", async ({ page, start }) => {
  const app = await start();
  const avisos = await avisosFalsos(page);
  const muitas = () => colunas({ planejada: [A, B, C], concluida: prontas(25) });
  const cenario = await abre(page, app.url("/"), 1272, 649, "dark", muitas());
  const mais = coluna(page, "concluida").getByTestId("coluna-mais");
  await mais.click();
  const f = campo(page, "concluida");
  await f.pressSequentially("pronta 2");
  await f.press("Escape");
  await expect(f).toHaveValue("");
  await expect(f).toBeFocused();
  await expect(mais, "o primeiro Esc só limpa").toHaveAttribute("aria-expanded", "true");
  await f.press("Escape");
  await expect(mais).toHaveAttribute("aria-expanded", "false");

  await campo(page, "planejada").fill("rodape");
  await page.reload();
  await expect(campo(page, "planejada")).toHaveValue("rodape");
  expect(await numeros(page, "planejada")).toEqual([122]);

  await campo(page, "planejada").focus();
  cenario.quadro = (p) => quadroFalso(p, colunas({ planejada: [], concluida: prontas(25) }));
  await avisos.pronto();
  await avisos.manda();
  await expect(coluna(page, "planejada").getByTestId("coluna-total")).toHaveText("0 tarefas");
  await expect(campo(page, "planejada")).toBeFocused();
  await campo(page, "planejada").blur();
  await expect(campo(page, "planejada")).toHaveCount(0);
  await page.reload();
  await expect(coluna(page, "planejada").getByTestId("coluna-total")).toHaveText("0 tarefas");
  await expect(campo(page, "planejada"), "texto guardado de coluna vazia é ignorado").toHaveCount(0);
});

test("FC-5: sem sessionStorage o filtro funciona; texto enorme não alarga a página; a coluna filtrada continua cabendo na janela", async ({ page, start }) => {
  const app = await start();
  await page.addInitScript(() => Object.defineProperty(window, "sessionStorage", { get: () => { throw new DOMException("negado", "SecurityError"); } }));
  await abre(page, app.url("/"), 1272, 649, "dark", colunas({ planejada: [A, B, C], concluida: prontas(25) }));
  const f = campo(page, "concluida");
  await f.fill("x".repeat(200));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await f.fill("");
  await f.pressSequentially("pronta");
  await expect(coluna(page, "concluida").getByTestId("filtro-contagem")).toHaveText("25 de 25");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), { message: "sem barra de rolagem" }).toBe(true);
  const fundo = await coluna(page, "concluida").getByTestId("quadro-cartao").last().evaluate((e) => e.getBoundingClientRect().bottom);
  expect(fundo, "o último cartão à vista é inteiro").toBeLessThanOrEqual(649);
});
