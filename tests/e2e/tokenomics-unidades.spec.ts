// Folha equipe-unidades: unidade ao lado de todo R$, a tabela do N vezes com a conta da equipe, e fontes sem texto interno.
// Dados INVENTADOS (tokenomics-dados.ts, DADOS_TRES).
import { expect, test, type App } from "./app";
import { DADOS_TRES, fabricasDe } from "./tokenomics-dados";
import type { Page } from "@playwright/test";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

async function abre(page: Page, app: App, idioma = "pt") {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
  await page.setViewportSize({ width: 1272, height: 649 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS_TRES }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.goto(app.url("/tokenomics?periodo=6meses"));
  await expect(page.locator('[data-bloco="equipe"]')).toBeVisible();
  for (const b of await page.locator('[data-bloco="equipe"] [data-abre="itens"]').all()) await b.click();
}

const texto = async (page: Page) =>
  `${await page.locator('[data-bloco="equipe"]').innerText()}\n${await page.locator('[data-bloco="engenheiro"]').innerText()}`;

test("UN-1: todo R$ do bloco da equipe e do N vezes diz por mês, por ano ou no período", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const t = await texto(page);
  const valores = [...t.matchAll(/R\$\s?[\d.]+(,\d+)?/g)];
  expect(valores.length).toBeGreaterThan(50);
  const sem = valores.filter((m) => !/^\s*(por mês|por ano|no período)/.test(t.slice(m.index! + m[0].length)) && !/custo mensal de\s*$/.test(t.slice(Math.max(0, m.index! - 40), m.index!))).map((m) => t.slice(m.index!, m.index! + 40));
  expect(sem).toEqual([]);
});

test("UN-2: a tabela sob o número grande é a conta da equipe: horas da equipe ÷ suas horas, e a linha provável repete o número", async ({ page, start }) => {
  // Conta (TT-7): N provável = 172,88 ÷ 34 = 5,08 → 5,1; horas da equipe prováveis 172,88 → 173.
  const app = await start();
  await abre(page, app);
  const card = page.locator('[data-bloco="engenheiro"]');
  await expect(card.locator("table thead")).toContainText("Horas da equipe");
  await expect(card.locator("table caption")).toContainText("horas da equipe ÷ suas horas");
  const grande = (await card.locator(".gigante").innerText()).trim();
  const linha = card.locator("table tbody tr", { hasText: "Provável" });
  await expect(linha.locator("td").last()).toHaveText(grande);
  await expect(linha).toContainText("173 h");
  await expect(linha).toContainText("102 h");
});

test("UN-3: as fontes dos itens e dos descontos não mostram texto interno, e saem traduzidas", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const t = await page.locator('[data-bloco="equipe"]').innerText();
  expect(t).not.toMatch(/nesta folha|\bF\d+\b|seção \d/);
  await expect(page.locator('[data-bloco="equipe"] [data-descontos]')).toContainText("hipótese");
  await abre(page, app, "es");
  await expect(page.locator('[data-bloco="equipe"] [data-descontos]')).toContainText("hipótesis");
  await expect(page.locator('[data-bloco="equipe"] [data-descontos]')).not.toContainText("hipótese");
});
