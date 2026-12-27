// F79 parte 3 (faixa-e-bandeira), anexo G: a lista inteira do cartão abre numa faixa embaixo dos três cartões.
// Dados inventados: 53 modelos ("modelo-00" a "modelo-52") e 7 projetos ("projeto-0" a "projeto-6"), como a direção do Designer (D8).
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openFinops, setRange, test } from "./app";

const CARTOES = ["finops-tabela-model", "finops-tabela-project", "finops-tabela-factory"] as const;
const JANELAS = [[1272, 649], [984, 662], [390, 844]] as const;

/** Troca as linhas de modelo e de projeto em /api/finops (o servidor da prova tem outros). */
async function com(page: Page) {
  await page.route(/\/api\/finops\?/, async (route) => {
    if (new URL(route.request().url()).searchParams.get("more") === "operacoes") return route.continue();
    const body = await (await route.fetch()).json();
    const m = (usd: number) => ({ ...body.total, calls: 10, agents: 2, missing: 0, nanoUsd: usd * 1e9 });
    // 53 modelos, de 100 a 48 dólares: a maior é a escala, e todos têm barra
    body.byModel = Array.from({ length: 53 }, (_, i) => ({ key: `modelo-${String(i).padStart(2, "0")}`, metric: m(100 - i) }));
    // 7 projetos: o botão diz "Ver todos (7)" (de 7 para cima, a lista tem "Outros")
    body.byProject = Array.from({ length: 7 }, (_, i) => ({ key: `projeto-${i}`, metric: m(70 - i * 5) }));
    return route.fulfill({ json: body }).catch(() => {});
  });
}

/** O botão do cartão (o que abre e fecha a faixa). */
const botaoDo = (page: Page, id: string) => page.getByTestId(id).locator("button[aria-expanded]");
const faixa = (page: Page) => page.getByTestId("finops-faixa");

test("FA-1: com cada faixa aberta, a altura dos três cartões é a de quando estão fechados, nas três janelas", async ({ page, start }) => {
  const app = await start();
  for (const [width, height] of JANELAS) {
    await page.setViewportSize({ width, height });
    await com(page);
    await openFinops(page, app);
    const fechados = await Promise.all(CARTOES.map(async (id) => (await page.getByTestId(id).boundingBox())!.height));
    for (const id of CARTOES) {
      await botaoDo(page, id).click();
      const abertos = await Promise.all(CARTOES.map(async (c) => (await page.getByTestId(c).boundingBox())!.height));
      // 3 cartões: a altura de cada um não pode mudar com a faixa aberta (tolerância de meio pixel)
      abertos.forEach((h, k) => expect(Math.abs(h - fechados[k]!), `${width} ${id}: cartão ${k}`).toBeLessThanOrEqual(0.5));
    }
  }
});

test("FA-2: uma faixa por vez; abrir outra fecha a anterior, e a escolha segue quando o período muda", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  await botaoDo(page, "finops-tabela-model").click();
  await expect(faixa(page)).toHaveCount(1);
  await expect(faixa(page).getByRole("heading", { name: "Por modelo" })).toBeVisible();
  await expect(botaoDo(page, "finops-tabela-model")).toHaveAttribute("aria-expanded", "true");
  await botaoDo(page, "finops-tabela-project").click();
  await expect(faixa(page)).toHaveCount(1);
  await expect(faixa(page).getByRole("heading", { name: "Por projeto" })).toBeVisible();
  await expect(botaoDo(page, "finops-tabela-model")).toHaveAttribute("aria-expanded", "false");
  // A faixa continua aberta após chegar a resposta do novo período.
  const resposta = page.waitForResponse((r) => {
    const url = new URL(r.url());
    return url.pathname === "/api/finops"
      && url.searchParams.get("period") === "intervalo"
      && url.searchParams.get("from") === "2026-12-01"
      && url.searchParams.get("to") === "2026-12-03"
      && !url.searchParams.has("more");
  });
  await setRange(page, "2026-12-01", "2026-12-03");
  expect((await resposta).ok()).toBe(true);
  await expect(faixa(page).getByRole("heading", { name: "Por projeto" })).toBeVisible();
});

test("FA-3: a faixa tem a lista inteira, uma coluna, sem rolagem por dentro", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  await botaoDo(page, "finops-tabela-model").click();
  // 53 linhas (um modelo por linha), e a faixa não tem barra de rolagem: altura igual à de dentro
  await expect(faixa(page).locator("tbody tr")).toHaveCount(53);
  expect(await faixa(page).evaluate((e) => e.scrollHeight - e.clientHeight), "rolagem por dentro").toBeLessThanOrEqual(0);
  // 53 linhas de 32 px = 1.696 px: a faixa é alta, a página rola por fora
  const altura = (await faixa(page).boundingBox())!.height;
  expect(altura, "altura da faixa").toBeGreaterThanOrEqual(53 * 32);
});

test("FA-4: Fechar, de cima e de baixo, e Esc devolvem o foco ao botão do cartão", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  const botao = botaoDo(page, "finops-tabela-model");
  // de cima
  await botao.click();
  await faixa(page).getByRole("button", { name: "Fechar" }).first().click();
  await expect(faixa(page)).toHaveCount(0);
  await expect(botao).toBeFocused();
  // de baixo: com 53 linhas o de cima some, o de baixo é o que a pessoa acha
  await botao.click();
  await faixa(page).getByRole("button", { name: "Fechar" }).last().click();
  await expect(faixa(page)).toHaveCount(0);
  await expect(botao).toBeFocused();
  // Esc com o foco dentro da faixa
  await botao.click();
  await faixa(page).getByRole("button", { name: "Fechar" }).first().focus();
  await page.keyboard.press("Escape");
  await expect(faixa(page)).toHaveCount(0);
  await expect(botao).toBeFocused();
});

test("FA-5: ao abrir, o título da faixa fica a 16 px do topo da janela", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  await botaoDo(page, "finops-tabela-project").click();
  // scroll-margin-top de 16 px: o título sobe até 16 px do topo; ±1 px de arredondamento
  const topo = await faixa(page).locator("h3").evaluate((e) => e.getBoundingClientRect().top);
  expect(Math.abs(topo - 16), `topo do título: ${topo}`).toBeLessThanOrEqual(1);
});

test("FA-6: a frase de Sem factory não tem sublinhado; 'Ver de onde vem' é o link, para /factories/sem-factory", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  const card = page.getByTestId("finops-tabela-factory");
  const link = card.getByRole("link", { name: "Ver de onde vem" });
  await expect(link).toHaveAttribute("href", "/factories/sem-factory");
  await expect(card.locator(".barras-nota")).toHaveCSS("text-decoration-line", "none");
  await expect(link).toHaveCSS("text-decoration-line", "underline");
  // alvo de 24 px no mínimo (44 px abaixo de 900 px)
  expect((await link.boundingBox())!.height, "área do link").toBeGreaterThanOrEqual(24);
});

test("FA-7: a faixa aberta não tem falha de acessibilidade (axe)", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  await botaoDo(page, "finops-tabela-model").click();
  const { violations } = await new AxeBuilder({ page }).include('[data-testid="finops-faixa"]').analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]!.html.slice(0, 90)}`)).toEqual([]);
});
