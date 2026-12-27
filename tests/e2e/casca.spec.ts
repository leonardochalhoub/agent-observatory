import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const INK = { light: "rgb(0, 0, 0)", dark: "rgb(250, 250, 250)" } as const;
const TEMAS = {
  light: { subtle: "rgb(255, 255, 255)", canvas: "rgb(220, 220, 224)", strong: "rgb(0, 0, 0)" },
  dark: { subtle: "rgb(24, 24, 27)", canvas: "rgb(9, 9, 11)", strong: "rgb(228, 228, 231)" },
} as const;
const ABAS = [["FactoryOps Dashboard", "/"], ["Agile", "/agile"], ["Factories", "/factories"], ["Tarefas", "/tarefas"], ["Execuções", "/execucoes"], ["Traces", "/traces"], ["FinOps", "/finops"], ["Tokenomics", "/tokenomics"]] as const;

const css = (page: Page, sel: string, props: string[]) =>
  page.locator(sel).first().evaluate((e, p) => Object.fromEntries(p.map((k) => [k, getComputedStyle(e).getPropertyValue(k)])), props);
const abrir = async (browser: any, app: any, scheme: "light" | "dark", width: number, path = "/") => {
  const page: Page = await (await browser.newContext({ colorScheme: scheme, viewport: { width, height: 900 } })).newPage();
  await page.goto(app.url(path));
  await expect(page.locator("header.top")).toBeVisible();
  return page;
};

test("C1 e C9: barra de 48 px em subtle, com borda inferior, marca à esquerda, nos dois temas", async ({ browser, start }) => {
  const app = await start();
  for (const scheme of ["light", "dark"] as const) {
    const page = await abrir(browser, app, scheme, 1440);
    const box = (await page.locator("header.top").boundingBox())!;
    expect(box.height, scheme).toBe(48);
    expect(box.y).toBe(0);
    const s = await css(page, "header.top", ["background-color", "border-bottom-width", "border-bottom-style"]);
    expect(s["background-color"]).toBe(TEMAS[scheme].subtle);
    expect(s["border-bottom-width"]).toBe("1px");
    const marca = (await page.locator("header.top .marca").boundingBox())!;
    await expect(page.locator("header.top .marca-nome")).toHaveText("Agent Observatory");
    await expect(page.locator("header.top .marca a")).toHaveCount(0);
    expect(marca.x).toBeLessThan(48);
    const abas = page.locator("header.top nav a");
    expect(await abas.allTextContents()).toEqual(ABAS.map(([n]) => n));
  }
});

test("C2: só a aba da tela atual leva aria-current=page e sublinhado de 2 px (ainda com ?run=)", async ({ browser, start }) => {
  const app = await start();
  for (const [path, atual] of [["/", "FactoryOps Dashboard"], ["/factories", "Factories"], ["/tarefas", "Tarefas"], ["/execucoes", "Execuções"], ["/?run=999999", "Execuções"], ["/traces", "Traces"], ["/finops", "FinOps", "Tokenomics"]] as const) {
    const page = await abrir(browser, app, "light", 1440, path);
    const marcadas = await page.locator("header.top nav a[aria-current]").evaluateAll((as) => as.map((a) => [a.textContent, a.getAttribute("aria-current")]));
    expect(marcadas, path).toEqual([[atual, "page"]]);
    const linha = (nome: string) => css(page, `header.top nav a:has-text("${nome}")`, ["border-bottom-width", "border-bottom-color"]);
    const on = await linha(atual);
    expect(on["border-bottom-width"]).toBe("2px");
    expect(on["border-bottom-color"]).toBe(TEMAS.light.strong);
    const off = await linha(ABAS.map(([n]) => n).find((n) => n !== atual)!);
    expect(off["border-bottom-color"]).not.toBe(TEMAS.light.strong);
  }
  // Desempenho e Ingestão ficam no botão de três pontos: não têm aba marcada, e o botão leva o nome da página
  for (const [path, atual] of [["/desempenho", "Desempenho"], ["/ingestao", "Ingestão"]] as const) {
    const page = await abrir(browser, app, "light", 1440, path);
    expect(await page.locator("header.top nav a[aria-current]").count(), path).toBe(0);
    await expect(page.locator("header.top nav .mais"), path).toHaveText(atual);
  }
});

test("C3: o interruptor de tema fica à direita da barra, depois das abas; as abas têm 32 px de altura e ele, 44", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, "light", 1440);
  const tema = (await page.getByTestId("tema").boundingBox())!;
  const ultima = (await page.locator("header.top nav a").last().boundingBox())!;
  expect(tema.x).toBeGreaterThan(ultima.x + ultima.width);
  expect(tema.x + tema.width).toBeGreaterThanOrEqual(1440 - 32);
  for (const a of await page.locator("header.top nav a").all()) expect((await a.boundingBox())!.height).toBe(32);
  expect((await page.getByTestId("tema").boundingBox())!.height).toBe(44);
});

test("C4: a 390 px a barra quebra em três linhas (marca e Tema, depois as abas em duas) e nada rola na horizontal", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, "light", 390);
  const h = (await page.locator("header.top").boundingBox())!.height;
  expect(h).toBeGreaterThan(48);
  // F72: com sete abas, a barra a 390 mede 146 px: 2 linhas de 44 + 4 de vão entre elas + 54 de cabeçalho (marca e tema)
  expect(h).toBeLessThanOrEqual(146);
  expect(await page.locator("header.top").evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByTestId("tema").scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("C5 e C6: conteúdo direto sobre o canvas, sem moldura de cartão, com largura máxima 1280 e margem de 16 a 24", async ({ browser, start }) => {
  const app = await start();
  for (const path of ["/", "/finops", "/ingestao"]) {
    const wide = await abrir(browser, app, "light", 1440, path);
    const shell = (await wide.getByTestId("shell").boundingBox())!;
    expect(shell.width, path).toBeLessThanOrEqual(1280);
    expect(shell.width).toBeGreaterThanOrEqual(1100);
    expect(shell.x).toBeGreaterThanOrEqual(24);
    const card = await css(wide, '[data-testid="shell"] > main', ["background-color", "border-top-width"]);
    // F6a sem-moldura: o contêiner da página não é mais um cartão (os cartões ficam direto no canvas)
    expect(card["background-color"], path).toBe("rgba(0, 0, 0, 0)");
    expect(card["border-top-width"]).toBe("0px");
    expect(await wide.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(TEMAS.light.canvas);
    const main = (await wide.locator('[data-testid="shell"] > main').boundingBox())!;
    expect(main.width).toBeGreaterThanOrEqual(shell.width - 2);

    const narrow = await abrir(browser, app, "dark", 390, path);
    const n = (await narrow.getByTestId("shell").boundingBox())!;
    expect(n.x, path).toBe(16);
    expect(n.width).toBe(390 - 32);
    expect((await css(narrow, '[data-testid="shell"] > main', ["background-color"]))["background-color"]).toBe("rgba(0, 0, 0, 0)");
  }
});

test("C7: foco por teclado com anel de 2 px na cor strong e offset de 2 px, nas abas e no Tema", async ({ browser, start }) => {
  const app = await start();
  for (const scheme of ["light", "dark"] as const) {
    const page = await abrir(browser, app, scheme, 1440);
    for (const nome of ["Telescópio", "FactoryOps Dashboard", "Agile", "Factories", "Tarefas", "Execuções", "Traces", "FinOps", "Tokenomics", "Mais páginas: Desempenho, Ingestão, Agentes, Bots, Tipos de Tarefas, Linhagem e Vigia, Teste Simples", "Português (Brasil)", "Modo escuro"]) {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => document.activeElement?.textContent || document.activeElement?.getAttribute("aria-label")), `${scheme} ${nome}`).toBe(nome);
      // o interruptor de tema desenha o anel no trilho, que é a forma que se vê (F28, SB-3)
      const o = await page.evaluate(() => { const e = document.activeElement!; const mais = e.classList.contains("mais"); const s = getComputedStyle(mais ? e.querySelector(".pontos")! : (e.querySelector(".tema-trilho") ?? e), mais ? "::before" : undefined); return [s.outlineWidth, s.outlineStyle, s.outlineColor, s.outlineOffset]; });
      expect(o, `${scheme} ${nome}`).toEqual(["2px", "solid", nome.startsWith("Mais") ? INK[scheme] : TEMAS[scheme].strong, "2px"]);
    }
  }
});

test("C10: o telescópio só apaga ao clicar, acende no próximo hover e não navega", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/finops"));
  const marca = page.locator(".marca");
  const botao = page.getByTestId("marca-telescopio");
  const caixa = (await botao.boundingBox())!;
  const x = caixa.x + caixa.width / 2, y = caixa.y + caixa.height / 2;
  await expect(page.locator(".marca a")).toHaveCount(0);
  await expect(page.getByText("Agent Observatory", { exact: true })).toBeVisible();
  await page.mouse.move(x, y);
  await expect(marca).toHaveAttribute("data-acesa", "true");
  await botao.click();
  await expect(marca).not.toHaveAttribute("data-acesa");
  await expect(page).toHaveURL(app.url("/finops"));
  await page.mouse.move(1200, 700);
  await page.mouse.move(x, y);
  await expect(marca).toHaveAttribute("data-acesa", "true");
  await botao.click();
  await expect(marca).not.toHaveAttribute("data-acesa");
  await expect(page).toHaveURL(app.url("/finops"));
});

test("C11: menu completo cabe no celular e na janela 1272 × 649", async ({ page, start }) => {
  const app = await start();
  for (const [width, height] of [[390, 844], [1272, 649]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(app.url("/"));
    await expect(page.locator("header.top nav a")).toHaveText(["FactoryOps Dashboard", "Agile", "Factories", "Tarefas", "Execuções", "Traces", "FinOps", "Tokenomics"]);
    const caixas = await page.locator("header.top nav a, header.top .marca-botao, header.top .idioma, header.top button.tema").evaluateAll((els) => els.map((e) => {
      const r = e.getBoundingClientRect();
      return { nome: e.textContent || e.getAttribute("aria-label"), left: r.left, right: r.right, width: r.width };
    }));
    expect(await page.locator("header.top").evaluate((e) => e.scrollWidth <= e.clientWidth), `${width}: barra sem corte ou rolagem`).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: página sem rolagem horizontal`).toBe(true);
    for (const item of caixas) {
      expect(item.width, `${width}: ${item.nome} está desenhado`).toBeGreaterThan(0);
      expect(item.left, `${width}: ${item.nome} começa na janela`).toBeGreaterThanOrEqual(0);
      expect(item.right, `${width}: ${item.nome} termina na janela`).toBeLessThanOrEqual(width);
    }
    await page.screenshot({ path: `/tmp/painel-v1-menu-${width}.png` });
  }
});
