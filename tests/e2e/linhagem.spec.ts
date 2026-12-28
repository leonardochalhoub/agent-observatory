// Linhagem (tarefa 350, eval_2): a página /linhagem no navegador, com o esquema que a rota lê do banco de fixtures. Tudo inventado; só nomes do esquema.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

test.describe.configure({ timeout: 60_000 });
expect.configure({ timeout: 15_000 });

// as doze tabelas de openDb (tests/unit/linhagem.spec.ts confere o mesmo esquema)
const TABELAS = ["run", "event", "usage", "decision", "judgment", "edge", "cost_state", "cursor", "ingest_issue", "meta", "item_evento", "mudanca_situacao"];
const ABRE = async (page: Page, url: string) => {
  await page.goto(url);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
};

test("LN-1 (B-1): o menu lista Linhagem antes de Vigia e leva a /linhagem", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/desempenho"));
  await page.getByRole("button", { name: /Mais páginas/ }).click();
  const linkLinhagem = page.locator('#mais-paginas a[href="/linhagem"]');
  await expect(linkLinhagem).toBeVisible();
  await expect(page.locator('#mais-paginas a[href="/vigia"]')).toBeVisible();
  await linkLinhagem.click();
  await expect(page).toHaveURL(/\/linhagem$/);
  await expect(page).toHaveTitle("Linhagem · Agent Observatory");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Linhagem");
});

test("LN-2 (B-2): a lista tem as doze tabelas do esquema, com colunas", async ({ page, start }) => {
  const app = await start();
  await ABRE(page, app.url("/linhagem"));
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await expect(page.locator("ul.tabelas > li")).toHaveCount(TABELAS.length);
  for (const nome of TABELAS) await expect(page.locator("ul.tabelas .nome", { hasText: new RegExp(`^${nome}$`) })).toBeVisible();
});

test("LN-3 (B-3): uma tabela expande para os dois lados", async ({ page, start }) => {
  const app = await start();
  await ABRE(page, app.url("/linhagem"));
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await page.locator("ul.tabelas button.tabela").filter({ has: page.locator(".nome", { hasText: /^run$/ }) }).click();
  await page.locator('[data-lado="d"] button.expande').click();
  await expect(page.locator('[data-lado="d"] .no-nome', { hasText: "event" }).first()).toBeVisible();
  await page.locator('[data-lado="o"] button.expande').click();
  await expect(page.locator('[data-lado="o"] .no-nome').first()).toBeVisible();
});

test("LN-4 (B-4): seleção diferencia coluna com e sem origem comprovada na fixture", async ({ page, start }) => {
  test.setTimeout(120_000);
  const app = await start();
  await ABRE(page, app.url("/linhagem"));
  let comProva = false;
  let semProva = false;
  for (const nome of TABELAS) {
    await page.locator("ul.tabelas button.tabela").filter({ has: page.locator(".nome", { hasText: new RegExp(`^${nome}$`) }) }).click();
    const linhas = page.locator("table.colunas tbody tr:visible");
    for (let i = 0; i < await linhas.count() && !(comProva && semProva); i++) {
      const linha = linhas.nth(i);
      const botao = linha.locator(".botao-col");
      await botao.click();
      if (await linha.locator(".chave").count()) {
        comProva = true;
        await expect(page.locator(".escolha-txt")).toContainText("com prova");
        await expect(page.locator('[data-lado="o"] .no-linha')).toContainText("prova:");
      } else if (await linha.locator(".sem").count()) {
        semProva = true;
        await expect(page.locator(".escolha-txt")).toContainText("sem prova");
        await expect(page.locator('[data-lado="o"]')).toContainText("nenhuma origem comprovada para esta coluna");
      }
    }
    if (comProva && semProva) break;
  }
  expect(semProva, "a fixture contém coluna sem prova").toBe(true);
  expect(comProva, "a fixture contém coluna com origem comprovada").toBe(true);
});

test("LN-5 (B-6): o parecer mostra data, autor e esforço médio, e a página não chama modelo", async ({ page, start }) => {
  const app = await start();
  const chamadas: string[] = [];
  page.on("request", (r) => chamadas.push(r.url()));
  await ABRE(page, app.url("/linhagem"));
  const parecer = page.locator("#parecer");
  await expect(parecer).toContainText("26/12/2026");
  await expect(parecer).toContainText("Claude Sonnet 5.6");
  await expect(parecer).toContainText("esforço médio");
  await expect(parecer).toContainText("Em parte");
  await expect(parecer).toContainText("Há star schema?");
  expect(chamadas.filter((u) => /anthropic|openai/.test(u)), "chamadas a modelo").toEqual([]);
});

test("LN-6 (B-8): três idiomas, dois temas e 1248, 984 e 390 px sem rolagem horizontal; filtro com rótulo e contador aria-live", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/linhagem"));
  for (const [largura, altura, tema] of [[1248, 790, "dark"], [984, 662, "light"], [390, 844, "light"]] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    await page.emulateMedia({ colorScheme: tema });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${largura} px`).toBe(true);
    await expect(page.getByLabel("Filtrar colunas")).toBeVisible();
    await expect(page.locator("[data-contador]")).toHaveAttribute("aria-live", "polite");
  }
  // o seletor de idioma só está à vista em tela larga
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.getByRole("radio", { name: "Español (España)", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Linaje");
  await expect(page).toHaveURL(/\/linaje$/);
  await page.getByRole("radio", { name: "English (United States)", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lineage");
  await expect(page).toHaveURL(/\/lineage$/);
  await page.setViewportSize({ width: 390, height: 844 });
  const altura = await page.locator("table.colunas tbody tr").first().evaluate((tr) => tr.getBoundingClientRect().height);
  expect(altura, "linha de coluna a 390 px").toBeGreaterThanOrEqual(44);
});
