import { expect, test } from "./app";
import { cena } from "./dashboard-cena";

const destinos = { custo: "custo", tarefas: "tarefas", execucoes: "agentes", aceite: "aceite" };

test("A-1: cinco indicadores abrem metadados e a fonte correspondente no mesmo cartão", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/"));
  for (const [id, lista] of Object.entries(destinos)) {
    const card = page.getByTestId(`indicador-${id}`);
    await expect(card.getByTestId("ver-fonte")).toHaveCount(0);
    await card.locator(".indicador-info").click();
    const meta = card.getByRole("region");
    await expect(meta.getByText("Fonte", { exact: true })).toBeVisible();
    const link = meta.getByRole("link", { name: "Abrir lista" });
    await expect(link).toHaveAttribute("href", new RegExp(`^/lista/${lista}[?]periodo=`));
    await expect(link).toHaveAttribute("href", (await card.locator(".indicador-numero a").getAttribute("href"))!);
    await page.keyboard.press("Escape");
  }
  const tempo = page.getByTestId("tempos-faixa");
  await expect(tempo.getByTestId("ver-fonte")).toHaveCount(0);
  await tempo.locator(".indicador-info").click();
  await expect(tempo.getByRole("region").getByRole("link", { name: "Abrir lista" })).toHaveAttribute("href", /\/lista\/horas\?parte=agentes(?:&|$)/);
  await page.keyboard.press("Escape");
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
  const info = card.locator(".indicador-info");
  await card.hover({ position: { x: 3, y: 3 } });
  await expect(card.getByText(/regra|rule/i)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card.getByText(/regra|rule/i)).toBeHidden();
  await expect(info).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.mouse.move(0, 0);
  await page.keyboard.press("Tab");
  await expect(info).toBeFocused();
  await expect(card.getByRole("region")).toBeVisible();
  await expect(numero).toHaveAttribute("href", destino!);
});

test("A-3: ausências dizem não registrado e o link geral é único, pequeno e centralizado", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/"));
  await page.getByTestId("tempos-faixa").locator(".indicador-info").click();
  await expect(page.getByTestId("tempos-faixa").getByRole("region").getByText("Não registrado pela fonte", { exact: true }).first()).toBeVisible();
  const link = page.getByRole("link", { name: /fontes dos dados|data sources|fuentes de datos/i });
  await expect(link).toHaveCount(1);
  const style = await link.evaluate((el) => ({ size: parseFloat(getComputedStyle(el).fontSize), centered: Math.abs(el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2 - innerWidth / 2) < 3 }));
  expect(style.size).toBeLessThanOrEqual(14);
  expect(style.centered).toBe(true);
});

test("A-4: PT, EN e ES, claro e escuro, mantêm cartões e metadados legíveis; toque mede 44 px", async ({ browser, start }) => {
  const app = await start();
  for (const idioma of ["pt", "en", "es"] as const) for (const colorScheme of ["light", "dark"] as const) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme, hasTouch: true, locale: idioma });
    await context.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    const page = await context.newPage();
    await cena(page);
    await page.goto(app.url("/"));
    await expect(page.getByTestId("indicador-custo")).toBeVisible();
    const card = page.getByTestId("indicador-custo");
    const info = card.locator(".indicador-info");
    const url = page.url();
    await info.tap();
    await expect(page).toHaveURL(url);
    const meta = card.getByRole("region");
    await expect(meta.getByText({ pt: "Regra", en: "Rule", es: "Regla" }[idioma], { exact: true })).toBeVisible();
    expect(await info.evaluate((e) => e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    const link = meta.getByRole("link", { name: idioma === "en" ? "Open list" : "Abrir lista", exact: true });
    expect(await link.evaluate((e) => e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    await context.close();
  }
});

test("A-5: em 1272 × 649 os cartões abertos não aumentam a altura e listas preservam fontes", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await cena(page);
  await page.goto(app.url("/"));
  const before = await page.locator("html").evaluate((e) => e.scrollHeight);
  await page.getByTestId("indicador-custo").locator(".indicador-info").click();
  await expect(page.getByTestId("indicador-custo").getByRole("region")).toBeVisible();
  const after = await page.locator("html").evaluate((e) => e.scrollHeight);
  expect(before).toBeLessThanOrEqual(649);
  expect(after).toBe(before);
  await page.goto(app.url("/lista/custo?periodo=mes"));
  await expect(page.getByTestId("ver-fonte")).toBeVisible();
});
