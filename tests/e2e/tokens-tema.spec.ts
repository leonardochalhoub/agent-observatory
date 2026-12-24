import { expect, test } from "./app";

const LIGHT: Record<string, string> = {
  "--color-canvas": "#dcdce0", "--color-subtle": "#ffffff", "--color-border": "#71717a", "--color-muted": "#3f3f46",
  "--color-body": "#000000", "--color-strong": "#000000", "--color-ink": "#000000",
  "--color-income": "#14532d", "--color-expense": "#7f1d1d", "--color-warn": "#b45309",
  "--chart-1": "#2a78d6", "--chart-2": "#1baf7a", "--chart-3": "#eda100", "--chart-4": "#008300",
  "--chart-5": "#4a3aa7", "--chart-6": "#e34948", "--chart-7": "#e87ba4", "--chart-8": "#eb6834",
  "--radius-sm": "4px", "--radius-md": "6px", "--radius-lg": "8px",
};
const DARK: Record<string, string> = {
  "--color-canvas": "#09090b", "--color-subtle": "#18181b", "--color-border": "#27272a", "--color-muted": "#a1a1aa",
  "--color-body": "#d4d4d8", "--color-strong": "#e4e4e7", "--color-ink": "#fafafa",
  "--color-income": "#22c55e", "--color-expense": "#ef4444", "--color-warn": "#fbbf24",
  "--chart-1": "#3987e5", "--chart-2": "#199e70", "--chart-3": "#c98500", "--chart-4": "#008300",
  "--chart-5": "#9085e9", "--chart-6": "#e66767", "--chart-7": "#d55181", "--chart-8": "#d95926",
  "--radius-sm": "4px", "--radius-md": "6px", "--radius-lg": "8px",
};
// o minificador do CSS encurta #000000 para #000: compara sempre na forma longa
const long = (v: string) => v.replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/, "#$1$1$2$2$3$3");
const read = (names: string[]) => async (page: any) =>
  Object.fromEntries(
    Object.entries(await page.evaluate((n: string[]) => Object.fromEntries(n.map((k) => [k, getComputedStyle(document.documentElement).getPropertyValue(k).trim().toLowerCase()])), names)).map(([k, v]) => [k, long(v as string)]));
const tokens = read(Object.keys(LIGHT));

test("T1 e T2: tokens do Caixa Forte no tema claro e no escuro (sistema)", async ({ browser, start }) => {
  const app = await start();
  for (const [scheme, want] of [["light", LIGHT], ["dark", DARK]] as const) {
    const page = await (await browser.newContext({ colorScheme: scheme })).newPage();
    await page.goto(app.url("/execucoes"));
    expect(await tokens(page), scheme).toEqual(want);
  }
});

test("T3: o atributo data-theme vence o tema do sistema nos dois sentidos", async ({ browser, start }) => {
  const app = await start();
  for (const [scheme, theme, want] of [["light", "dark", DARK], ["dark", "light", LIGHT]] as const) {
    const page = await (await browser.newContext({ colorScheme: scheme })).newPage();
    await page.goto(app.url("/execucoes"));
    await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
    expect(await tokens(page), `${scheme}+${theme}`).toEqual(want);
  }
});

test("T4: o fundo da página é o canvas e a fonte é Geist (sans e mono carregadas)", async ({ browser, start }) => {
  const app = await start();
  for (const [scheme, bg] of [["light", "rgb(220, 220, 224)"], ["dark", "rgb(9, 9, 11)"]] as const) {
    const page = await (await browser.newContext({ colorScheme: scheme })).newPage();
    await page.goto(app.url("/execucoes"));
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), scheme).toBe(bg);
    expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toMatch(/geist/i);
    const mono = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--font-geist-mono").trim());
    expect(mono).toMatch(/geist/i);
    await page.evaluate(() => document.fonts.ready);
    const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family));
    expect(loaded.join(" ")).toMatch(/geist/i);
  }
});

test("T5: números em tabular-nums e nenhuma animação nem transição, menos os pinos e a seta dos dois controles da barra (F28, SB-2) e as peças do logo (F59)", async ({ browser, start }) => {
  const app = await start();
  const page = await (await browser.newContext()).newPage();
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-item").first()).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.body).fontVariantNumeric)).toContain("tabular-nums");
  const moving = await page.evaluate(() =>
    [...document.querySelectorAll("*:not(.tema-pino, .idioma-pino, .idioma-seta, .marca *)")].filter((e) => {
      const s = getComputedStyle(e);
      return s.animationName !== "none" || s.transitionDuration.split(",").some((d) => parseFloat(d) > 0);
    }).map((e) => e.tagName));
  expect(moving).toEqual([]);
});

test("T6: os nomes antigos continuam valendo (alias dos tokens), sem quebrar o tema", async ({ browser, start }) => {
  const app = await start();
  const page = await (await browser.newContext({ colorScheme: "dark" })).newPage();
  await page.goto(app.url("/execucoes"));
  const old = await read(["--bg", "--panel", "--fg", "--muted", "--border", "--accent", "--bad", "--good"])(page);
  for (const [k, v] of Object.entries(old)) expect(v, k).not.toBe("");
  expect(old["--muted"]).toBe(DARK["--color-muted"]);
});
