import { expect, test } from "./app";
import { readFileSync } from "node:fs";
import type { Browser } from "@playwright/test";
import type { App } from "./app";

const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };

// O autor do rodapé é o do projeto público; o teste só confere o rótulo e o destino, sem repetir o nome.
const abrir = async (browser: Browser, app: App, width: number, height: number, path = "/", scheme: "light" | "dark" = "light") => {
  const page = await (await browser.newContext({ colorScheme: scheme, viewport: { width, height } })).newPage();
  await page.goto(app.url(path));
  await expect(page.getByTestId("rodape")).toBeVisible();
  return page;
};

test("B-1 e B-2: autor com LinkedIn, Código em outra aba, De onde vêm os dados em /ingestao", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1248, 790);
  const rodape = page.getByTestId("rodape");
  await expect(rodape).toContainText("Feito por");
  const linkedin = rodape.getByRole("link", { name: "LinkedIn (abre em outra aba)" });
  await expect(linkedin).toHaveAttribute("target", "_blank");
  await expect(linkedin).toHaveAttribute("href", /linkedin\.com\/in\//);
  await expect(linkedin).toHaveAttribute("rel", /noopener/);
  const codigo = rodape.getByRole("link", { name: "Código (abre em outra aba)" });
  await expect(codigo).toHaveAttribute("target", "_blank");
  const dados = rodape.getByRole("link", { name: "De onde vêm os dados" });
  await expect(dados).toHaveAttribute("href", "/ingestao");
  await expect(dados).not.toHaveAttribute("target", "_blank");
  await dados.click();
  await expect(page).toHaveURL(/\/ingestao$/);
});

/** A data do atributo `datetime`, no fuso de São Paulo, na ordem do idioma. */
const noFuso = (iso: string, ordem: "dm" | "md") => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  const data = ordem === "dm" ? `${p.day}/${p.month}` : `${p.month}/${p.day}`;
  return `${data}/${p.year} ${p.hour}:${p.minute}`;
};

test("B-3: nome da edição e data em dd/mm/aaaa HH:mm no português, no fuso de São Paulo", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1248, 790, "/");
  const rodape = page.getByTestId("rodape");
  await expect(rodape.locator(".rodape-versao > span").first()).toHaveText(`v${version} · 0.7 - Revisão dos Mestres`);
  const time = rodape.locator("time");
  await expect(time).toHaveText(`atualizado em ${noFuso((await time.getAttribute("datetime"))!, "dm")}`);
});

test("B-3: em inglês a data sai em mm/dd/aaaa e os rótulos mudam", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1248, height: 790 } });
  await ctx.addCookies([{ name: "obs-idioma-escolhido", value: "en", url: app.url("/") }]);
  const page = await ctx.newPage();
  await page.goto(app.url("/"));
  const rodape = page.getByTestId("rodape");
  await expect(rodape.locator(".rodape-versao > span").first()).toHaveText(`v${version} · 0.7 - Masters' Review`);
  await expect(rodape).toContainText("Where the data comes from");
  const time = rodape.locator("time");
  await expect(time).toHaveText(`updated ${noFuso((await time.getAttribute("datetime"))!, "md")}`);
});

test("B-4: a 1248 px, o texto do rodapé alinha com a borda esquerda do título", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1248, 790, "/");
  // desde a tarefa 243 o título mora na faixa, depois da factory: a borda esquerda é a da faixa
  const titulo = (await page.getByTestId("faixa").boundingBox())!;
  const linha = (await page.getByTestId("rodape").locator(".rodape-linha").boundingBox())!;
  expect(Math.abs(linha.x - titulo.x)).toBeLessThanOrEqual(1);
  const altura = (await page.getByTestId("rodape").boundingBox())!.height;
  expect(altura).toBe(49);
});

test("B-5: a 390 px, empilhado e centralizado, com alvos de 44 px nos dois links", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 390, 844, "/");
  const rodape = page.getByTestId("rodape");
  const linhas = await rodape.locator(".rodape-linha > *").evaluateAll((els) => els.map((e) => (e as HTMLElement).getBoundingClientRect().top));
  expect(new Set(linhas.map((y) => Math.round(y))).size).toBeGreaterThan(1);
  for (const nome of ["Código (abre em outra aba)", "De onde vêm os dados"]) {
    const alvo = (await rodape.getByRole("link", { name: nome }).boundingBox())!;
    expect(alvo.height, nome).toBeGreaterThanOrEqual(44);
  }
  const centros = await rodape.locator(".rodape-lado").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return r.x + r.width / 2 - document.documentElement.clientWidth / 2; }));
  for (const d of centros) expect(Math.abs(d)).toBeLessThanOrEqual(1);
});

test("B-6: página curta, o rodapé encosta no fim da janela", async ({ browser, start }) => {
  const app = await start();
  const page = await abrir(browser, app, 1248, 1400, "/ingestao");
  const fim = await page.getByTestId("rodape").evaluate((e) => e.getBoundingClientRect().bottom);
  expect(Math.round(fim)).toBeGreaterThanOrEqual(1399);
});

test("B-7: nas listas, o rodapé vem depois do conteúdo, sem cobrir nada", async ({ browser, start }) => {
  const app = await start();
  for (const path of ["/traces", "/tarefas"]) {
    const page = await abrir(browser, app, 1248, 790, path);
    const sobra = await page.evaluate(() => document.querySelector('[data-testid="rodape"]')!.getBoundingClientRect().top - document.querySelector(".shell")!.getBoundingClientRect().bottom);
    expect(sobra, path).toBeGreaterThanOrEqual(-0.5);
  }
});

test("B-8: o texto cinza de 12 px tem contraste de 4,5:1 ou mais nos dois temas", async ({ browser, start }) => {
  const app = await start();
  for (const scheme of ["light", "dark"] as const) {
    const page = await abrir(browser, app, 1248, 790, "/", scheme);
    const cor = await page.getByTestId("rodape").evaluate((e) => getComputedStyle(e).color);
    const fundo = await page.getByTestId("rodape").evaluate((e) => getComputedStyle(e).backgroundColor);
    const lum = (rgb: string) => {
      const [r, g, b] = rgb.match(/\d+(\.\d+)?/g)!.slice(0, 3).map((v) => {
        const c = Number(v) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [a, b] = [lum(cor), lum(fundo)].sort((x, y) => y - x);
    expect((a + 0.05) / (b + 0.05), scheme).toBeGreaterThanOrEqual(4.5);
  }
});

test("RV-3: nome português da edição e altura nos três idiomas e nas duas telas", async ({ browser, start }) => {
  const app = await start();
  const idiomas = [
    { codigo: "pt", origem: "De onde vêm os dados", data: "atualizado em", ordem: "dm", edicao: `v${version} · 0.7 - Revisão dos Mestres` },
    { codigo: "es", origem: "De dónde vienen los datos", data: "actualizado el", ordem: "dm", edicao: `v${version} · 0.7 - Revisión de los Maestros` },
    { codigo: "en", origem: "Where the data comes from", data: "updated", ordem: "md", edicao: `v${version} · 0.7 - Masters' Review` },
  ] as const;
  const telas = [
    { width: 1272, height: 649, rodape: 49 },
    { width: 390, height: 844, rodape: 133 },
  ];
  for (const idioma of idiomas) {
    for (const tela of telas) {
      const ctx = await browser.newContext({ viewport: { width: tela.width, height: tela.height } });
      try {
        await ctx.addCookies([{ name: "obs-idioma-escolhido", value: idioma.codigo, url: app.url("/") }]);
        const page = await ctx.newPage();
        await page.goto(app.url("/"));
        const rodape = page.getByTestId("rodape");
        const versao = rodape.locator(".rodape-versao > span").first();
        await expect(versao).toHaveText(idioma.edicao);
        await expect(rodape.getByRole("link", { name: idioma.origem })).toBeVisible();
        const time = rodape.locator("time");
        await expect(time).toHaveText(`${idioma.data} ${noFuso((await time.getAttribute("datetime"))!, idioma.ordem)}`);
        expect((await rodape.boundingBox())!.height, idioma.codigo).toBe(tela.rodape);
      } finally {
        await ctx.close();
      }
    }
  }
});
