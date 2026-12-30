// Folha equipes-lado-a-lado (T-20261222-equipes-lado-a-lado): as equipes de 3, 8 e 20 ao lado da factory, a régua de data e os três
// cartões do risco de contratar, no servidor compilado. Dados INVENTADOS (tokenomics-dados.ts, DADOS_LADO e fabricasDe).
// Seletores pedidos no contrato: [data-bloco="lado"], [data-bloco="risco"], [data-linha], [data-barra], [data-cartao], [data-lado],
// [data-papel], [data-acao] e a régua (input range dentro de [data-bloco="lado"]). Cada número tem a conta ao lado, feita antes
// (script fora do repositório, com src/lib/equipe.ts): H = [4.800, 6.000, 7.200], dono = [6, 8, 10], N = 12, 5 dias úteis no período.
import { expect, test, type App } from "./app";
import { DADOS_LADO, fabricasDe } from "./tokenomics-dados";
import type { Page } from "@playwright/test";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

/** Abre a aba com a resposta inventada (DADOS_LADO, sem `risco`: o cartão da factory diz "sem dado"). */
async function abre(page: Page, app: App, caminho = "/tokenomics?periodo=6meses", tema: "claro" | "escuro" = "claro", largura = 1272) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.context().addCookies([{ name: "obs-tema", value: tema === "escuro" ? "dark" : "light", url: app.origin }]);
  await page.emulateMedia({ colorScheme: tema === "escuro" ? "dark" : "light" });
  await page.setViewportSize({ width: largura, height: 649 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS_LADO }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.goto(app.url(caminho));
  await expect(page.locator("#b1 h1")).toBeVisible();
}

const lado = (page: Page) => page.locator('[data-bloco="lado"]');
const risco = (page: Page) => page.locator('[data-bloco="risco"]');
const regua = (page: Page) => lado(page).locator('input[type="range"]');

test("LA-1 (B-1, B-5, B-14): as três equipes e a factory, com prazo, custo, custo por tarefa, vezes e quando termina; as barras começam em zero e o eixo é 48 meses e R$ 4 milhões", async ({ page, start }) => {
  // Conta feita antes (12 tarefas, H = [4.800, 6.000, 7.200], dono = [6, 8, 10]):
  //   de 3: prazo 31,1 meses = 653 dias úteis; custo R$ 2.334.246; por tarefa R$ 194.520; 178 vezes; termina em 19/06/2029 (dia 908; 653 dias úteis desde o início, 18/12/2026).
  //   de 8: prazo 14,2 meses = 298 dias úteis; custo R$ 2.289.083; por tarefa R$ 190.757; 175 vezes; termina em 08/02/2028.
  //   de 20: prazo 8,1 meses = 170 dias úteis; custo R$ 2.880.665; por tarefa R$ 240.055; 220 vezes; termina em 12/08/2027.
  //   factory: 2.000 × 5,6568 + 8 × 30.103,08 ÷ 136,5 = R$ 13.078; por tarefa R$ 1.090; termina no último dia, 24/12/2026.
  //   Eixo: maior faixa de prazo 36,5 meses → 48; maior faixa de custo R$ 3.037.250 → R$ 4.000.000.
  const app = await start();
  await abre(page, app);
  await expect(lado(page)).toBeVisible();
  // a seção vem logo depois do Engenheiro N vezes e antes dos cartões do risco
  const ids = await page.locator("section#b6, section#b6a, section#b6b, section#b4").evaluateAll((s) => s.map((e) => e.id));
  expect(ids).toEqual(["b6", "b6a", "b6b", "b4"]);
  await expect(lado(page).locator('[data-linha="3"]')).toContainText("31,1 meses");
  await expect(lado(page).locator('[data-linha="3"]')).toContainText("653 dias úteis");
  await expect(lado(page).locator('[data-linha="3"]')).toContainText("R$ 2.334.246");
  await expect(lado(page).locator('[data-linha="3"]')).toContainText("R$ 194.520");
  await expect(lado(page).locator('[data-linha="3"]')).toContainText("178 vezes");
  await expect(lado(page).locator('[data-linha="3"]')).toContainText("Fim 19/06/2029");
  await expect(lado(page).locator('[data-linha="8"]')).toContainText("14,2 meses");
  await expect(lado(page).locator('[data-linha="8"]')).toContainText("R$ 2.289.083");
  await expect(lado(page).locator('[data-linha="8"]')).toContainText("Fim 08/02/2028");
  await expect(lado(page).locator('[data-linha="20"]')).toContainText("8,1 meses");
  await expect(lado(page).locator('[data-linha="20"]')).toContainText("R$ 2.880.665");
  await expect(lado(page).locator('[data-linha="20"]')).toContainText("Fim 12/08/2027");
  await expect(lado(page).locator('[data-linha="factory"]')).toContainText("R$ 13.078");
  await expect(lado(page).locator('[data-linha="factory"]')).toContainText("R$ 1.090");
  await expect(lado(page).locator('[data-linha="factory"]')).toContainText("24 de dezembro de 2026");
  // as duas barras de cada equipe ficam em eixos separados, a partir de zero
  await expect(lado(page).locator('[data-barra="prazo"]').first()).toHaveAttribute("data-max", "48");
  await expect(lado(page).locator('[data-barra="custo"]').first()).toHaveAttribute("data-max", "4000000");
  await expect(lado(page).getByText("estimativa").first()).toBeVisible();
});

test("LA-2 (B-2): 'de 175 a 220 vezes mais (estimativa)' e, com o exagero de 10, 'mais de 17 vezes'; a palavra superior não aparece", async ({ page, start }) => {
  // Provável: 178,49 (de 3), 175,03 (de 8), 220,27 (de 20). Menor 175,03 → 175; maior 220,27 → 220. Exagero: 175,03 ÷ 10 = 17,5 → 17.
  const app = await start();
  await abre(page, app);
  await expect(lado(page)).toContainText("de 175 a 220 vezes mais (estimativa)");
  await expect(lado(page)).toContainText("mais de 17 vezes");
  await expect(lado(page)).not.toContainText("superior");
});

test("LA-3 (B-3, B-4): a régua abre no último dia; setas andam 1 dia, PgUp e PgDn 7, Home e End vão às pontas; o texto diz a data e as equipes", async ({ page, start }) => {
  // Dia 0 = 24/12/2026: as três ainda não entregaram nada (mês de contratação).
  // Dia 1 = 25/12/2026. Dia 7 = 31/12/2026. Dia 424 = 21/02/2028: a de 8 e a de 20 já terminaram, a de 3 tem 4 tarefas (R$ 1.056.450).
  // Dia 908 = 19/06/2029: as três terminaram; é a ponta da régua (a de 3 é a última).
  const app = await start();
  await abre(page, app);
  const r = regua(page);
  await expect(r).toHaveAttribute("min", "0");
  await expect(r).toHaveAttribute("max", "908");
  await expect(r).toHaveValue("0");
  await expect(r).toHaveAttribute("aria-valuetext", "24 de dezembro de 2026: as factories entregaram as 12; a de 3 tem 0 tarefas; a de 8 tem 0 tarefas; a de 20 tem 0 tarefas");
  await r.focus();
  await page.keyboard.press("ArrowRight");
  await expect(r).toHaveValue("1");
  await expect(r).toHaveAttribute("aria-valuetext", "25 de dezembro de 2026: as factories entregaram as 12; a de 3 tem 0 tarefas; a de 8 tem 0 tarefas; a de 20 tem 0 tarefas");
  await page.keyboard.press("PageDown");
  await expect(r).toHaveValue("8");
  await page.keyboard.press("Home");
  await expect(r).toHaveValue("0");
  await page.keyboard.press("End");
  await expect(r).toHaveValue("908");
  await expect(r).toHaveAttribute("aria-valuetext", "19 de junho de 2029: as factories entregaram as 12; já terminaram a de 3, a de 8 e a de 20");
  // dia 424: 60 passos de 7 (420) e mais 4 de 1
  await page.keyboard.press("Home");
  for (let i = 0; i < 60; i++) await page.keyboard.press("PageDown");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  await expect(r).toHaveValue("424");
  await expect(r).toHaveAttribute("aria-valuetext", "21 de fevereiro de 2028: as factories entregaram as 12; já terminaram a de 8 e a de 20; a de 3 tem 4 tarefas");
  await expect(lado(page).locator('[data-linha="3"]')).toContainText("R$ 1.056.450");
});

test("LA-4 (B-6): 'R$ 174 mil por mês sem tarefa' ao lado de 'a factory parada não gasta token'", async ({ page, start }) => {
  // De 8, mês provável sem tarefa: R$ 173.951 → R$ 174 mil.
  const app = await start();
  await abre(page, app);
  await expect(lado(page)).toContainText("R$ 174 mil por mês sem tarefa");
  await expect(lado(page)).toContainText("a factory parada não gasta token");
});

test("LA-5 (B-7, B-8, B-11): três cartões, Pessoa com traço tracejado e Factory com traço cheio, número em 24 px, fonte com link; sem dado da factory; sem barra", async ({ page, start }) => {
  // Pessoa: até 90 dias (CLT art. 445); um Pleno custa 3 × R$ 20.549,75 = R$ 61.649 → R$ 61,6 mil (estimativa); 6 a 7 meses; ½ a 2 salários; 33,64%.
  // Factory: sem `risco` na resposta → "sem dado" nos três cartões.
  const app = await start();
  await abre(page, app);
  await expect(risco(page)).toContainText("Contratar tem risco; aqui o risco é medido");
  await expect(risco(page).locator('[data-cartao="contratar"]')).toContainText("Quando não dá certo");
  await expect(risco(page).locator('[data-cartao="render"]')).toContainText("Até começar a render");
  await expect(risco(page).locator('[data-cartao="sair"]')).toContainText("Quando alguém sai");
  await expect(risco(page).locator('[data-cartao="contratar"] [data-lado="pessoa"]')).toContainText("até 90 dias");
  await expect(risco(page).locator('[data-cartao="contratar"] [data-lado="pessoa"]')).toContainText("R$ 61,6 mil");
  await expect(risco(page).locator('[data-cartao="render"] [data-lado="pessoa"]')).toContainText("6 a 7 meses");
  await expect(risco(page).locator('[data-cartao="sair"] [data-lado="pessoa"]')).toContainText("33,64%");
  await expect(risco(page).locator('[data-lado="factory"]')).toHaveCount(3);
  await expect(risco(page).locator('[data-lado="factory"]')).toContainText(["sem dado", "sem dado", "sem dado"]);
  // pessoa com traço tracejado, factory com traço cheio; número em 24 px
  await expect(risco(page).locator('[data-lado="pessoa"]').first()).toHaveCSS("border-left-style", "dashed");
  await expect(risco(page).locator('[data-lado="factory"]').first()).toHaveCSS("border-left-style", "solid");
  await expect(risco(page).locator('[data-cartao] b').first()).toHaveCSS("font-size", "24px");
  // a fonte fica embaixo, com link; nenhum eixo nem barra entre unidades
  await expect(risco(page).locator("a[href]").first()).toBeVisible();
  await expect(risco(page).locator("svg, .barra")).toHaveCount(0);
});

test("LA-6 (B-9): o texto fala do risco e não diminui pessoas; embaixo, 'O que a conta não prova: qualidade, decisão e cuidado com gente.'", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expect(risco(page)).toContainText("O que a conta não prova: qualidade, decisão e cuidado com gente.");
  const texto = (await risco(page).innerText()).toLowerCase();
  expect(texto).not.toContain("superior");
  expect(texto).not.toContain("falham");
  expect(texto).not.toContain("pessoas ruins");
});

test("LA-7 (B-12): a equipe montada entra como quarta linha só depois de mudar a equipe; com um Júnior a mais, custa R$ 183.356 por mês e termina em 14/01/2028", async ({ page, start }) => {
  // Conta feita antes: 8 com 1 Júnior a mais: R$ 173.951,33 + R$ 9.404,19 = R$ 183.355,52 por mês → R$ 183.356; 281 dias úteis desde 18/12/2026 (14/01/2028).
  const app = await start();
  await abre(page, app);
  await expect(lado(page).locator('[data-linha="montada"]')).toHaveCount(0);
  await page.locator('[data-bloco="equipe"] [data-papel="junior"] [data-acao="mais"]').click();
  await expect(lado(page).locator('[data-linha="montada"]')).toContainText("R$ 183.356");
  await expect(lado(page).locator('[data-linha="montada"]')).toContainText("Fim 14/01/2028");
});

test("LA-8 (B-15): em 1272 px os cartões ficam lado a lado e em 390 px um embaixo do outro; nada rola para o lado; no escuro, pessoa e factory continuam separados", async ({ page, start }) => {
  // Mesma resposta (DADOS_LADO). A largura do celular é 390 px; a de desktop, 1272 px.
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=6meses", "claro", 1272);
  const cartoes = risco(page).locator("[data-cartao]");
  const emCima = await cartoes.nth(0).boundingBox();
  const aoLado = await cartoes.nth(1).boundingBox();
  expect(aoLado!.x).toBeGreaterThan(emCima!.x);
  await page.setViewportSize({ width: 390, height: 844 });
  const depois = await cartoes.nth(1).boundingBox();
  const primeiro = await cartoes.nth(0).boundingBox();
  expect(depois!.y).toBeGreaterThanOrEqual(primeiro!.y + primeiro!.height);
  // nada rola para o lado nem no bloco da equipe lado a lado nem no do risco
  for (const bloco of [lado(page), risco(page)]) {
    const larguras = await bloco.evaluate((e) => ({ rolagem: e.scrollWidth, caixa: e.clientWidth }));
    expect(larguras.rolagem).toBeLessThanOrEqual(larguras.caixa);
  }
  // no escuro, a pessoa e a factory continuam separadas pelo traço (tracejado e cheio)
  await page.context().addCookies([{ name: "obs-tema", value: "dark", url: app.origin }]);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(risco(page).locator('[data-lado="pessoa"]').first()).toHaveCSS("border-left-style", "dashed");
  await expect(risco(page).locator('[data-lado="factory"]').first()).toHaveCSS("border-left-style", "solid");
});

// Queixa do dono (25/12): todo valor em reais diz a unidade. Vale também para a comparação e os cartões.
test("LA-9 (B-16): todo R$ das seções b6a e b6b diz por mês, por ano, no período ou por tarefa", async ({ page, start }) => {
  const app = await start();
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS_LADO }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.goto(app.url("/tokenomics?periodo=6meses"));
  await expect(page.locator("#b6a")).toContainText("R$");
  const t = `${await page.locator("#b6a").innerText()}\n${await page.locator("#b6b").innerText()}`;
  const sem = [...t.matchAll(/R\$\s?[\d.]+(,\d+)?( (mil|milhão|milhões))?/g)].filter((m) => !/^\s*(por mês|por ano|no período|por tarefa|até )/.test(t.slice(m.index! + m[0].length)) && !/custo mensal de\s*$/.test(t.slice(Math.max(0, m.index! - 40), m.index!))).map((m) => t.slice(m.index!, m.index! + 40));
  expect(sem).toEqual([]);
});
