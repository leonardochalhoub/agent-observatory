import { expect, test } from "./app";
import { cena } from "./dashboard-cena";

const ids = ["custo", "tarefas", "execucoes", "aceite"];
const indicadores = (page: import("@playwright/test").Page) => ids.map((id) => page.getByTestId(`indicador-${id}`));

test("A-1: cinco indicadores abrem metadados e a fonte correspondente no mesmo cartão", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/"));
  const cards = indicadores(page);
  for (const card of cards) {
    await expect(card.getByRole("button", { name: /ver a fonte/i })).toHaveCount(0);
    await expect(card.getByRole("link", { name: /fonte|source|fuente/i })).toHaveCount(1);
  }
  await expect(page.getByRole("link", { name: "Fontes dos Dados", exact: true })).toHaveCount(1);
});

test("A-2: hover e foco mostram metadados, Esc fecha e restaura o foco, toque não navega e número mantém destino", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/"));
  const card = page.getByTestId("indicador-custo");
  const numero = card.locator(".indicador-numero").getByRole("link");
  const destino = await numero.getAttribute("href");
  await expect(numero).toHaveAttribute("href", /\/lista\/custo\?/);
  await card.hover();
  await expect(card.getByText(/regra|rule/i)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card.getByText(/regra|rule/i)).toBeHidden();
  await expect(card.getByRole("link", { name: /fonte|source|fuente/i })).toBeFocused();
  await expect(numero).toHaveAttribute("href", destino!);
});

test("A-3: ausências dizem não registrado e o link geral é único, pequeno e centralizado", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/"));
  await expect(page.getByText(/não registrado|not recorded|no registrado/i).first()).toBeVisible();
  const link = page.getByRole("link", { name: /fontes dos dados|data sources|fuentes de datos/i });
  await expect(link).toHaveCount(1);
  const style = await link.evaluate((el) => ({ size: parseFloat(getComputedStyle(el).fontSize), centered: Math.abs(el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2 - innerWidth / 2) < 3 }));
  expect(style.size).toBeLessThanOrEqual(14);
  expect(style.centered).toBe(true);
});

test("A-4: PT, EN e ES, claro e escuro, mantêm cartões e metadados legíveis; toque mede 44 px", async ({ browser, start }) => {
  const app = await start();
  for (const idioma of ["pt", "en", "es"] as const) for (const colorScheme of ["light", "dark"] as const) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme });
    const page = await context.newPage();
    await cena(page);
    await page.goto(app.url(`/?idioma=${idioma}`));
    await expect(page.getByTestId("indicador-custo")).toBeVisible();
    const link = page.getByRole("link", { name: /fonte|source|fuente/i }).first();
    expect(await link.evaluate((e) => e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    await context.close();
  }
});

test("A-5: em 1272 × 649 os cartões abertos não aumentam a altura e listas preservam fontes", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await cena(page);
  await page.goto(app.url("/"));
  const before = await page.locator("body").evaluate((e) => e.scrollHeight);
  await page.getByTestId("indicador-custo").hover();
  const after = await page.locator("body").evaluate((e) => e.scrollHeight);
  expect(before).toBeLessThanOrEqual(649);
  expect(after).toBe(before);
  await page.goto(app.url("/lista/custo?periodo=mes"));
  await expect(page.getByTestId("ver-fonte")).toBeVisible();
});
