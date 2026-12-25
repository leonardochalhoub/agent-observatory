// Folha F (acertos-no-celular): A-10 (avisos no celular), A-11 (Abrir todos), A-12 (Traces no celular). Caminhos e nomes inventados, só letras.
import type { Aviso } from "../../src/lib/fontes";
import { expect, test } from "./app";
import { abreEm } from "./fontes-leitura";
import { razao } from "./telas";

// caminho de 150 letras, sem barra nem hífen: só quebra se a regra do overflow mandar
const CAMINHO = "a".repeat(150);
const exemplos = (n: number) => Array.from({ length: n }, (_, i) => ({ arquivo: CAMINHO, linha: i + 1 }));
const motivo = (n: number): Aviso => ({ id: "quebrada", tipo: "quebrada", nome: null, linhas: n, desde: null, efeito: "sem-dado", exemplos: exemplos(n) });
const visiveis = (page: import("@playwright/test").Page) => page.evaluate(() => [...document.querySelectorAll('[data-testid="fontes-exemplo"]')].filter((e) => getComputedStyle(e).display !== "none").length);

test("A-10: a 360 e a 390 px, dez exemplos de 150 letras: três à vista, Copiar de 44 px embaixo, 'Ver os outros 7'; o clique mostra os dez e põe o foco no quarto", async ({ browser, start }) => {
  const app = await start();
  for (const largura of [360, 390]) {
    const page = await abreEm(browser, app.url("/ingestao"), "pt", { avisos: [motivo(10)] }, { largura, altura: 844 });
    await page.getByTestId("fontes-avisos").locator("summary").click();
    await page.getByRole("button", { name: "Ver arquivo e linha" }).click();
    expect(await visiveis(page), `${largura}: à vista`).toBe(3); // 3 à vista: o corte do anexo F (nth-child(n + 4) escondido)
    const linha = page.getByTestId("fontes-exemplo").first();
    const [lb, cb] = [await linha.boundingBox(), await linha.locator(".fontes-copiar").first().boundingBox()];
    expect(Math.abs(cb!.width - lb!.width), `${largura}: Copiar na largura do cartão`).toBeLessThanOrEqual(1);
    expect(cb!.height, `${largura}: Copiar`).toBeGreaterThanOrEqual(44); // 44 px abaixo de 1200
    // "Ver os outros 7": 10 - 3 = 7
    const mais = page.getByRole("button", { name: "Ver os outros 7" });
    expect((await mais.boundingBox())!.height, `${largura}: botão`).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${largura}: sem rolagem para o lado`).toBe(true);
    await mais.click();
    expect(await visiveis(page), `${largura}: depois do clique`).toBe(10);
    await expect(page.getByRole("button", { name: /Ver os outros|Ver o outro/ })).toHaveCount(0);
    // foco no Copiar do quarto exemplo (índice 3)
    expect(await page.evaluate(() => document.activeElement === document.querySelectorAll('[data-testid="fontes-exemplo"]')[3]?.querySelector(".fontes-copiar")), `${largura}: foco`).toBe(true);
    await page.context().close();
  }
});

test("A-10: com quatro exemplos o botão diz 'Ver o outro'; com três não há botão", async ({ browser, start }) => {
  const app = await start();
  const page4 = await abreEm(browser, app.url("/ingestao"), "pt", { avisos: [motivo(4)] }, { largura: 390, altura: 844 });
  await page4.getByTestId("fontes-avisos").locator("summary").click();
  await page4.getByRole("button", { name: "Ver arquivo e linha" }).click();
  await expect(page4.getByRole("button", { name: "Ver o outro" })).toBeVisible();
  expect(await visiveis(page4)).toBe(3); // 4 exemplos, 3 à vista; o quarto some com o botão
  await page4.context().close();
  const page3 = await abreEm(browser, app.url("/ingestao"), "pt", { avisos: [motivo(3)] }, { largura: 390, altura: 844 });
  await page3.getByTestId("fontes-avisos").locator("summary").click();
  await page3.getByRole("button", { name: "Ver arquivo e linha" }).click();
  await expect(page3.getByRole("button", { name: /Ver o outro|Ver os outros/ })).toHaveCount(0);
  expect(await visiveis(page3)).toBe(3);
  await page3.context().close();
});

test("A-10: a 1272 px aparecem os dez, sem botão, como hoje", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt", { avisos: [motivo(10)] }, { largura: 1272, altura: 649 });
  await page.getByTestId("fontes-avisos").locator("summary").click();
  await page.getByRole("button", { name: "Ver arquivo e linha" }).click();
  expect(await visiveis(page)).toBe(10);
  await expect(page.getByRole("button", { name: /Ver os outros|Ver o outro/ })).toBeHidden(); // escondido acima de 768 px
  await page.context().close();
});

test("A-11: 'Abrir todos' tem borda de 1 px com contraste de 3 para 1; 32 px acima de 1200 e 44 px abaixo; a 1272 × 649 a página fechada não rola", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/agile"));
  const todos = page.getByRole("button", { name: "Abrir todos" });
  await expect(todos).toBeVisible();
  const { borda, cor, fundo } = await todos.evaluate((e) => {
    const x = getComputedStyle(e);
    const f = getComputedStyle(document.body).backgroundColor;
    return { borda: x.borderTopWidth, cor: x.borderTopColor, fundo: f === "rgba(0, 0, 0, 0)" ? getComputedStyle(document.documentElement).backgroundColor : f };
  });
  expect(borda).toBe("1px");
  expect(razao(cor, fundo), "contraste da borda").toBeGreaterThanOrEqual(3);
  expect((await todos.boundingBox())!.height, "1272: 32 px").toBeCloseTo(32, 0);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight), "1272 × 649 sem rolar").toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  expect((await todos.boundingBox())!.height, "390: 44 px").toBeGreaterThanOrEqual(44);
});

// a tarefa de 130 letras entra pela resposta de /api/traces: o campo `tarefa` e a lista `tarefas` são trocados em todo o corpo
const TAREFA = "T" + "a".repeat(129); // 130 letras
const comTarefaLonga = (route: import("@playwright/test").Route) => route.fetch().then(async (r) => {
  const troca = (v: any): any => Array.isArray(v) ? v.map(troca) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "tarefa" && typeof x === "string" ? TAREFA : k === "tarefas" && Array.isArray(x) ? (x.length ? [TAREFA] : []) : troca(x)])) : v;
  return route.fulfill({ json: troca(await r.json()) });
});

for (const largura of [360, 390]) {
  test(`A-12: a ${largura} px, com a tarefa de 130 letras no filtro: a página tem a largura da janela, o × cabe, os seis cartões têm a mesma altura e o nome em cima, e os filtros ficam em duas colunas iguais`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: largura, height: 844 });
    await page.route(/\/api\/traces/, comTarefaLonga);
    await page.goto(app.url("/traces"));
    await page.getByLabel("Tarefa", { exact: true }).selectOption(TAREFA);
    await expect(page.locator(".traces-pilula[data-largo]").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "rolagem para o lado").toBe(true);
    // o × da pílula ligada cabe dentro da janela
    const xRight = await page.locator(".traces-pilula[data-largo] .traces-pilula-x").first().evaluate((e) => e.getBoundingClientRect().right);
    expect(xRight, "× dentro da janela").toBeLessThanOrEqual(largura);
    // seis cartões: nome (rótulo) acima do número, e a mesma altura (diferença ≤ 1 px)
    const cartoes = await page.evaluate(() => [...document.querySelectorAll('[data-testid="trace-stat"]')].map((c) => {
      const r = c.querySelector(".trace-stat-rotulo")!.getBoundingClientRect();
      const v = c.querySelector('[data-testid^="stat-"]')!.getBoundingClientRect();
      return { acima: v.top >= r.bottom - 1, altura: c.getBoundingClientRect().height };
    }));
    expect(cartoes.length, "seis cartões").toBe(6);
    expect(cartoes.every((c) => c.acima), "nome em cima").toBe(true);
    const alturas = cartoes.map((c) => c.altura);
    expect(Math.max(...alturas) - Math.min(...alturas), "mesma altura").toBeLessThanOrEqual(1);
    // filtros: duas colunas iguais; Tarefa e Buscar na largura toda
    const colunas = await page.locator(".traces-filtros").evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(" ").map(parseFloat));
    expect(colunas.length, "duas colunas").toBe(2);
    expect(Math.abs(colunas[0] - colunas[1]), "colunas iguais").toBeLessThanOrEqual(1);
    const [larg, cheia] = await Promise.all([
      page.locator(".traces-campo:has(> #filtro-tarefa)").boundingBox(),
      page.locator(".traces-filtros").boundingBox(),
    ]);
    expect(larg!.width, "Tarefa na largura toda").toBeGreaterThanOrEqual(cheia!.width * 0.95);
    await page.context().close();
  });
}

test("A-12: a ordem do Tab é Papel, Projeto, Tarefa, Modelo; o Período saiu desta barra (está na faixa); a 1272 muda só essa ordem", async ({ page, start }) => {
  const app = await start();
  for (const largura of [390, 1272]) {
    await page.setViewportSize({ width: largura, height: 844 });
    await page.goto(app.url("/traces"));
    await page.getByLabel("Papel", { exact: true }).focus();
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press("Tab");
      ids.push(await page.evaluate(() => document.activeElement?.id ?? ""));
    }
    expect(ids, `${largura} px`).toEqual(["filtro-projeto", "filtro-tarefa", "filtro-modelo"]);
  }
});
