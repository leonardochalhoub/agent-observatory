// Como trabalhamos no padrão do site, com PDF (tarefa 334, folha como-no-padrao). Dados INVENTADOS (fixtures/como/medida-inventada.json).
// CN-1 compara com os textos e números gravados na base (fixtures/como/textos-antes.json). O diálogo de impressão não abre no teste:
// window.print é trocado por um contador, e o PDF sai por page.pdf() com o @page da página.
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

type Lingua = "pt" | "es" | "en";
const LINGUAS: Lingua[] = ["pt", "es", "en"];
const fixture = (nome: string) => fileURLToPath(new URL(`../fixtures/como/${nome}`, import.meta.url));

const temps: string[] = [];
test.afterEach(() => {
  for (const d of temps.splice(0)) rmSync(d, { recursive: true, force: true });
});

async function sobe(start: (o: { env: Record<string, string> }) => Promise<App>): Promise<App> {
  const dir = mkdtempSync(join(tmpdir(), "obs-como-padrao-"));
  temps.push(dir);
  copyFileSync(fixture("medida-inventada.json"), join(dir, "como-trabalhamos.json"));
  return start({ env: { OBS_AGILE: dir } });
}

async function abre(page: Page, app: App, o: { idioma?: Lingua; tema?: "claro" | "escuro"; largura?: number } = {}) {
  await page.addInitScript(() => {
    const w = window as unknown as { impressoes: number };
    w.impressoes = 0;
    window.print = () => void w.impressoes++;
  });
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: o.idioma ?? "pt", url: app.origin }]);
  await page.context().addCookies([{ name: "obs-tema", value: o.tema === "escuro" ? "dark" : "light", url: app.origin }]);
  await page.emulateMedia({ media: "screen", colorScheme: o.tema === "escuro" ? "dark" : "light" });
  await page.setViewportSize({ width: o.largura ?? 1272, height: 649 });
  await page.goto(app.url("/agile?visao=como"));
  await expect(page.locator("#principio-12")).toBeVisible();
}

/** O que a página diz: cada pedaço de texto do artigo, mais rótulos, links e selos. Ordenado: mudar de lugar pode, mudar o texto não. A peça do PDF fica de fora. */
const diz = (page: Page) =>
  page.locator("article.ct").evaluate((ct) => {
    const fora = ".pdf-botao, .pdf-folha, .pdf-aviso, .pdf-cabecalho";
    const textos: string[] = [];
    const w = document.createTreeWalker(ct, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const s = n.textContent!.replace(/\s+/g, " ").trim();
      if (s && !n.parentElement!.closest(fora)) textos.push(s);
    }
    const de = (sel: string, f: (e: Element) => string) => Array.from(ct.querySelectorAll(sel)).filter((e) => !e.closest(fora)).map(f).sort();
    return {
      textos: textos.sort(),
      rotulos: de("[aria-label]", (e) => e.getAttribute("aria-label")!),
      links: de("a[href]", (e) => e.getAttribute("href")!),
      selos: de("article[id] .ct-selo", (e) => `${e.closest("article[id]")!.id}=${e.getAttribute("data-selo")}`),
    };
  });

test("CN-1 (B-3): textos, números, links e selos são os mesmos de antes, nos três idiomas", async ({ page, start }) => {
  const app = await sobe(start);
  const agora: Record<string, unknown> = {};
  for (const idioma of LINGUAS) {
    await abre(page, app, { idioma });
    agora[idioma] = await diz(page);
  }
  expect(agora).toEqual(JSON.parse(readFileSync(fixture("textos-antes.json"), "utf8")));
});

/** Estilo calculado de um elemento e o do "molde" do site (fichas de cor de outras visões), na mesma página. */
const estilos = (page: Page) =>
  page.evaluate(() => {
    const molde = document.createElement("div");
    molde.style.cssText = "background:var(--color-subtle);border:1px solid var(--contorno);border-radius:12px";
    document.querySelector(".agile")!.append(molde);
    const cartao = (e: Element) => {
      const s = getComputedStyle(e);
      return { fundo: s.backgroundColor, borda: [s.borderTopStyle, s.borderTopWidth, s.borderTopColor, s.borderLeftColor, s.borderLeftStyle].join(" "), raio: s.borderTopLeftRadius };
    };
    const r = {
      molde: cartao(molde),
      cartoes: Array.from(document.querySelectorAll("article.ct article[id]")).map(cartao),
      letra: getComputedStyle(document.body).fontFamily,
      letras: [...new Set(Array.from(document.querySelectorAll("article.ct, article.ct *")).map((e) => getComputedStyle(e).fontFamily))],
      fundo: getComputedStyle(document.body).backgroundColor,
    };
    molde.remove();
    return r;
  });

test("CN-2 (B-1, B-2): nos dois temas o fundo, os cartões e a letra são os das outras visões", async ({ page, start }) => {
  const app = await sobe(start);
  for (const tema of ["claro", "escuro"] as const) {
    await abre(page, app, { tema });
    const como = await estilos(page);
    await page.goto(app.url("/agile"));
    await expect(page.locator(".agile-visoes")).toBeVisible();
    const epicos = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(como.fundo, `${tema}: fundo`).toBe(epicos);
    expect(como.letras, `${tema}: letra`).toEqual([como.letra]);
    expect(como.cartoes).toHaveLength(16);
    for (const c of como.cartoes) expect(c, `${tema}: cartão`).toEqual(como.molde);
  }
});

const baixar = (page: Page, nome = "Baixar PDF") => page.getByRole("button", { name: nome, exact: true });
const impressoes = (page: Page) => page.evaluate(() => (window as unknown as { impressoes: number }).impressoes);
/** Largura e altura da primeira página do PDF que a página imprimiria, pelo @page dela. */
async function folha(page: Page): Promise<[number, number]> {
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  const m = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/.exec(pdf);
  return [Number(m![1]), Number(m![2])];
}

test("CN-3 (B-4): o botão de PDF tem Retrato (marcado) e Paisagem, cada um imprime a folha certa e avisa, com 44 px a 984", async ({ page, start }) => {
  const app = await sobe(start);
  await abre(page, app, { largura: 984 });
  const retrato = page.getByRole("radio", { name: "Retrato", exact: true });
  const paisagem = page.getByRole("radio", { name: "Paisagem", exact: true });
  await expect(retrato).toBeChecked();
  expect((await baixar(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // o botão tem cara de botão: a regra da aba (.agile button) zera a borda de quem não se declara
  expect(await baixar(page).evaluate((e) => parseFloat(getComputedStyle(e).borderTopWidth))).toBeGreaterThanOrEqual(1);
  await baixar(page).click();
  await expect.poll(() => impressoes(page)).toBe(1);
  await expect(page.getByTestId("pdf-aviso")).toContainText("PDF");
  let [l, a] = await folha(page);
  expect(a).toBeGreaterThan(l);
  await paisagem.check();
  await baixar(page).click();
  await expect.poll(() => impressoes(page)).toBeGreaterThanOrEqual(2);
  [l, a] = await folha(page);
  expect(l).toBeGreaterThan(a);
  for (const largura of [1272, 984, 390]) {
    await page.setViewportSize({ width: largura, height: 649 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${largura} px`).toBeLessThanOrEqual(0);
  }
});

/** A4 com 10 mm de margem, em px de CSS: 190 mm e 277 mm. */
const PAPEIS = [["Retrato", 718], ["Paisagem", 1047]] as const;
const NUMEROS = "article.ct .ct-prova b, article.ct .ct-placar p b, article.ct .ct-dora dd b";

test("CN-4 (B-5, B-6): no papel, retrato e paisagem, nos três idiomas e com a tela escura: nada cortado, só a página, claro e com os números da tela", async ({ page, start }) => {
  const app = await sobe(start);
  for (const idioma of LINGUAS) {
    await abre(page, app, { idioma, tema: "escuro" });
    const tela = await page.locator(NUMEROS).allInnerTexts();
    expect(tela.length).toBeGreaterThanOrEqual(24);
    for (const [nome, largura] of PAPEIS) {
      const onde = `${idioma} ${nome}`;
      await page.setViewportSize({ width: largura, height: 649 });
      await page.emulateMedia({ media: "print", colorScheme: "dark" });
      for (const sel of ["header.top", '[data-testid="faixa"]', '[data-testid="rodape"]', ".agile-cab", ".pdf-botao", ".pdf-folha", ".pdf-aviso"])
        for (const e of await page.locator(sel).all()) await expect(e, `${onde}: ${sel}`).toBeHidden();
      expect(await page.locator(NUMEROS).allInnerTexts(), onde).toEqual(tela);
      const r = await page.evaluate(() => {
        const cortados: string[] = [];
        for (const e of Array.from(document.querySelectorAll("main *"))) {
          if (e.closest("svg") || !e.checkVisibility({ visibilityProperty: true })) continue;
          const b = e.getBoundingClientRect();
          if (b.width <= 1) continue;
          const s = getComputedStyle(e);
          const texto = Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim());
          const aperta = s.overflow !== "visible" && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1);
          if ((texto && (b.left < -0.5 || b.right > window.innerWidth + 0.5)) || aperta) cortados.push(`${e.tagName}.${e.className} ${e.textContent!.trim().slice(0, 30)}`);
        }
        const blocos = Array.from(document.querySelectorAll("article.ct article, .ct-dora > div, .ct-cenas > li, .ct-falta > div"));
        const [vr, vg, vb] = (getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
        return {
          cortados,
          sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          blocos: blocos.length,
          cortaveis: blocos.filter((e) => getComputedStyle(e).breakInside !== "avoid").length,
          claro: (vr! + vg! + vb!) / 3,
        };
      });
      expect(r.cortados, onde).toEqual([]);
      expect(r.sobra, onde).toBeLessThanOrEqual(0);
      expect(r.blocos, onde).toBeGreaterThanOrEqual(28); // 16 ideias + 5 lentes + 5 medidas + 4 cenas = 30, mais "o que falta"
      expect(r.cortaveis, onde).toBe(0);
      expect(r.claro, `${onde}: fundo claro`).toBeGreaterThan(240);
      await page.emulateMedia({ media: "screen", colorScheme: "dark" });
    }
    await page.setViewportSize({ width: 1272, height: 649 });
  }
});

test("CN-5 (B-7): em espanhol e inglês o botão e as orientações saem traduzidos", async ({ page, start }) => {
  const app = await sobe(start);
  for (const [idioma, botao, em, deitado] of [["es", "Descargar PDF", "Vertical", "Horizontal"], ["en", "Download PDF", "Portrait", "Landscape"]] as const) {
    await abre(page, app, { idioma });
    await expect(baixar(page, botao)).toBeVisible();
    await expect(page.getByRole("radio", { name: em, exact: true })).toBeChecked();
    await expect(page.getByRole("radio", { name: deitado, exact: true })).toBeVisible();
  }
});
