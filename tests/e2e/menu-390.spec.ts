// F6b menu-390: a barra do topo cabe a 390 e a 360 (todos os itens e o botão Tema visíveis, sem rolagem), com alvos de 44 px; a aba atual segue sublinhada.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const LARGURAS = [390, 360] as const;
const ABAS = [["FactoryOps Dashboard", "/"], ["Agile", "/agile"], ["Factories", "/factories"], ["Tarefas", "/tarefas"], ["Execuções", "/execucoes"], ["Traces", "/traces"], ["FinOps", "/finops"], ["Tokenomics", "/tokenomics"]] as const;

const abrir = async (browser: any, app: any, width: number, path = "/") => {
  const page: Page = await (await browser.newContext({ colorScheme: "light", viewport: { width, height: 800 } })).newPage();
  await page.goto(app.url(path));
  await expect(page.locator("header.top")).toBeVisible();
  await page.mouse.move(0, 0);
  return page;
};

test("MN-1: a 390 e a 360 a barra não rola e todos os itens e o Tema ficam dentro da janela", async ({ browser, start }) => {
  const app = await start();
  for (const w of LARGURAS) {
    const page = await abrir(browser, app, w);
    const m = await page.evaluate(() => {
      const h = document.querySelector("header.top")!;
      const alvos = [...h.querySelectorAll("nav a, button")].map((e) => { const r = e.getBoundingClientRect(); return { nome: e.textContent || e.getAttribute("aria-label"), esq: r.left, dir: r.right, larg: r.width }; });
      return { scroll: h.scrollWidth, client: h.clientWidth, janela: window.innerWidth, alvos };
    });
    expect(m.alvos.map((a) => a.nome), `${w}: itens da barra`).toEqual(["Telescópio", "FactoryOps Dashboard", "Agile", "Factories", "Tarefas", "Execuções", "Traces", "FinOps", "Tokenomics", "Mais páginas: Desempenho, Ingestão, Agentes, Bots, Tipos de Tarefas, Linhagem e Vigia, Teste Simples", "Português (Brasil)", "Modo escuro"]);
    expect(m.scroll, `${w}: scrollWidth da barra ${m.scroll} > clientWidth ${m.client}`).toBeLessThanOrEqual(m.client);
    for (const a of m.alvos) {
      expect(a.larg, `${w}: ${a.nome} visível`).toBeGreaterThan(0);
      expect(a.esq, `${w}: ${a.nome} começa dentro da janela`).toBeGreaterThanOrEqual(0);
      expect(a.dir, `${w}: ${a.nome} termina dentro da janela (${a.dir} > ${m.janela})`).toBeLessThanOrEqual(m.janela);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${w}: a página não rola`).toBe(true);
  }
});

test("MN-2: a 390 e a 360 todo alvo da barra tem 44 px ou mais de altura", async ({ browser, start }) => {
  const app = await start();
  for (const w of LARGURAS) {
    const page = await abrir(browser, app, w);
    // a altura que recebe o clique, e não a da caixa: o botão de idioma tem 32 px à vista e 44 de alvo (F28, IS-4)
    const alturas = await page.evaluate(() => [...document.querySelectorAll("header.top nav a, header.top button")].map((e) => {
      const r = e.getBoundingClientRect();
      const meio = r.top + r.height / 2;
      const dela = (y: number) => document.elementFromPoint(r.left + r.width / 2, y)?.closest("a, button") === e;
      let [cima, baixo] = [meio, meio];
      while (dela(cima - 1)) cima--;
      while (dela(baixo + 1)) baixo++;
      return [e.textContent || e.getAttribute("aria-label"), baixo - cima + 1];
    }));
    for (const [nome, h] of alturas) expect(h as number, `${w}: altura de ${nome}`).toBeGreaterThanOrEqual(44);
  }
});

test("MN-3: a aba atual segue sublinhada a 390 (só ela), em cada tela", async ({ browser, start }) => {
  const app = await start();
  for (const [atual, path] of [...ABAS, ["Execuções", "/?run=999999"]] as const) {
    const page = await abrir(browser, app, 390, path);
    const m = await page.evaluate(() => [...document.querySelectorAll("header.top nav a")].map((a) => [a.textContent, getComputedStyle(a).borderBottomWidth, a.getAttribute("aria-current")]));
    expect(m.filter(([, , c]) => c === "page").map(([n]) => n), path).toEqual([atual]);
    const cor = (n: string) => page.locator("header.top nav a").filter({ hasText: new RegExp(`^${n}$`) }).evaluate((a) => getComputedStyle(a).borderBottomColor);
    const on = await cor(atual);
    for (const [n] of ABAS) if (n !== atual) expect(await cor(n), `${path}: ${n} sem sublinhado`).not.toBe(on);
  }
  // Desempenho e Ingestão ficam no botão de três pontos: a marcada é o botão, com o nome da página e o traço
  for (const [atual, path] of [["Desempenho", "/desempenho"], ["Ingestão", "/ingestao"]] as const) {
    const page = await abrir(browser, app, 390, path);
    await expect(page.locator("header.top nav .mais"), path).toHaveText(atual);
    expect(await page.locator("header.top nav .mais").evaluate((b) => getComputedStyle(b).borderBottomWidth), path).toBe("2px");
    expect(await page.locator("header.top nav a[aria-current]").count(), path).toBe(0);
  }
});

test("MN-4: a 1440 a barra segue de 48 px, com abas de 32 px e o interruptor de tema com alvo de 44", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1440);
  expect((await page.locator("header.top").boundingBox())!.height).toBe(48);
  for (const e of await page.locator("header.top nav a").all()) expect((await e.boundingBox())!.height).toBe(32);
  expect((await page.getByTestId("tema").boundingBox())!.height).toBe(44);
});
