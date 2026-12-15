// Teste transversal da linguagem visual (SPEC_FRONTEND_PAINEL_V1, seção 5). Cobre a casca da F1 nas quatro telas;
// cada tarefa seguinte soma as suas telas. A largura sem rolagem do FinOps fica para a F2 (não forçar agora).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "@playwright/test";
import { expect, REPO, test } from "./app";

const TELAS = (id: number) => [["Execuções", "/"], ["execução", `/?run=${id}`], ["FinOps", "/finops"], ["Ingestão", "/ingestao"]] as const;
const COMBOS = [[1440, "light"], [1440, "dark"], [390, "light"], [390, "dark"]] as const;

async function cada(browser: Browser, app: any, fn: (page: Page, rotulo: string, tela: string, w: number) => Promise<void>) {
  for (const [w, scheme] of COMBOS) {
    const context = await browser.newContext({ colorScheme: scheme, viewport: { width: w, height: 900 } });
    const page = await context.newPage();
    for (const [tela, path] of TELAS(app.runId("sup-main"))) {
      await page.goto(app.url(path));
      await expect(page.locator("header.top")).toBeVisible();
      await fn(page, `${tela} ${w} ${scheme}`, tela, w);
    }
    await context.close();
  }
}

const luz = (c: string) => {
  const [r, g, b] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const razao = (a: string, b: string) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test("V1: a fonte computada é Geist e o corpo tem 14 px ou mais, nas quatro telas", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r) => {
    const s = await page.evaluate(() => ({ f: getComputedStyle(document.body).fontFamily, px: parseFloat(getComputedStyle(document.body).fontSize), h: getComputedStyle(document.querySelector("header.top strong")!).fontFamily }));
    expect(s.f, r).toMatch(/geist/i);
    expect(s.h, r).toMatch(/geist/i);
    expect(s.px, r).toBeGreaterThanOrEqual(14);
  });
});

test("V2: axe color-contrast com 0 violações na casca, nas quatro telas, dois tamanhos e dois temas", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r) => {
    const { violations, passes } = await new AxeBuilder({ page }).include("header.top").withRules(["color-contrast"]).analyze();
    expect(passes.length + violations.length, `${r}: axe avaliou texto`).toBeGreaterThan(0);
    expect(violations.flatMap((v) => v.nodes.map((n) => n.html)), r).toEqual([]);
  });
});

test("V3: foco visível nas abas e no Tema, com anel de 2 px e contraste de 3:1 contra a barra", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r) => {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const barra = await page.evaluate(() => getComputedStyle(document.querySelector("header.top")!).backgroundColor);
    for (const nome of ["Execuções", "FinOps", "Ingestão", "Tema"]) {
      await page.keyboard.press("Tab");
      const o = await page.evaluate(() => { const s = getComputedStyle(document.activeElement!); return { nome: document.activeElement!.textContent, w: parseFloat(s.outlineWidth), st: s.outlineStyle, c: s.outlineColor }; });
      expect(o.nome, `${r} ${nome}`).toBe(nome);
      expect(o.st, `${r} ${nome}`).toBe("solid");
      expect(o.w, `${r} ${nome}`).toBeGreaterThanOrEqual(2);
      expect(razao(o.c, barra), `${r} ${nome}`).toBeGreaterThanOrEqual(3);
    }
  });
});

test("V4: movimento none na casca (nenhum animation-name nem transition-duration diferente de none e 0)", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r) => {
    const mexe = await page.evaluate(() => [...document.querySelectorAll("header.top, header.top *, [data-testid=shell] > main")].filter((e) => {
      const s = getComputedStyle(e);
      return s.animationName !== "none" || s.transitionDuration.split(",").some((d) => parseFloat(d) > 0);
    }).map((e) => e.tagName));
    expect(mexe, r).toEqual([]);
  });
});

test("V5: nenhuma cor fixa fora de globals.css em src/components e src/app", async () => {
  const arquivos: string[] = [];
  const anda = (d: string) => readdirSync(d).forEach((n) => {
    const p = join(d, n);
    if (statSync(p).isDirectory()) anda(p);
    else if (/\.(tsx?|jsx?)$/.test(n)) arquivos.push(p);
  });
  anda(join(REPO, "src/components"));
  anda(join(REPO, "src/app"));
  const fixa = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/;
  const achados = arquivos.flatMap((f) => readFileSync(f, "utf8").split("\n").map((l, i) => [f.slice(REPO.length), i + 1, l] as const).filter(([, , l]) => fixa.test(l)).map(([a, i]) => `${a}:${i}`));
  expect(achados).toEqual([]);
});

test("V6: a casca não rola na horizontal em Execuções e Ingestão; texto da casca com 12 px ou mais", async ({ browser, start }) => {
  const app = await start();
  // FinOps (scrollWidth 1545 a 1440 px) fica para a F2: não forçar agora
  await cada(browser, app, async (page, r, tela) => {
    if (tela === "Execuções" || tela === "Ingestão") expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), r).toBe(true);
    const pequeno = await page.evaluate(() => [...document.querySelectorAll("header.top, header.top *")].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.tagName));
    expect(pequeno, r).toEqual([]);
  });
});
