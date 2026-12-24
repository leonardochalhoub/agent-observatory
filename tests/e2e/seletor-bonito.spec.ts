// F28 seletor-bonito: o seletor de idioma e o interruptor de tema são um par: o mesmo trilho liso e o mesmo pino, sem bordas.
// Direção e medidas do Designer em 23/12/2026 (REVISAO_DESIGNER_F28_SELETOR; nota 9,2). Dados fictícios.
import type { Browser, Page } from "@playwright/test";
import { expect, test } from "./app";
import { abrirEm, type Idioma } from "./idiomas";
import { razao } from "./telas";

const IDIOMAS = ["pt", "es", "en"] as const;
const TEMAS = ["dark", "light"] as const;
const NOMES = { pt: "Português (Brasil)", es: "Español (España)", en: "English (United States)" } as const;
const radio = (page: Page, i: Idioma) => page.getByRole("radio", { name: NOMES[i], exact: true });
const botao = (page: Page) => page.locator("header.top .idioma-botao");
const lista = (page: Page) => page.getByTestId("idioma-lista");
const abre = (browser: Browser, url: string, i: Idioma, colorScheme: (typeof TEMAS)[number], [width, height]: readonly [number, number] = [1248, 790]) => abrirEm(browser, url, i, { colorScheme, viewport: { width, height } });

/** Medidas e cores de um elemento, arredondadas a meio pixel. */
const ve = (page: Page, seletor: string) => page.locator(seletor).evaluate((e) => {
  const [r, s] = [e.getBoundingClientRect(), getComputedStyle(e)];
  const m = (n: number) => Math.round(n * 2) / 2;
  return { x: m(r.left), direita: m(r.right), embaixo: m(r.bottom), tamanho: [m(r.width), m(r.height)], meio: m(r.top + r.height / 2), raio: parseFloat(s.borderTopLeftRadius), borda: parseFloat(s.borderTopWidth), fundo: s.backgroundColor, cor: s.color };
});

test("SB-1: a 1248, parado (sem sigla à vista), um trilho de 108 x 32 só de bandeiras e um pino de 34 x 26 sob a escolhida, com as medidas e as cores do interruptor de tema ao lado", async ({ browser, start }) => {
  const app = await start();
  for (const tema of TEMAS) for (const [n, i] of IDIOMAS.entries()) {
    const r = `${tema} ${i}`;
    const page = await abre(browser, app.url("/ingestao"), i, tema);
    const [trilho, pino, temaTrilho, temaPino] = [await ve(page, ".idioma-trilho"), await ve(page, ".idioma-pino"), await ve(page, ".tema-trilho"), await ve(page, ".tema-pino")];
    expect({ tamanho: trilho.tamanho, meio: trilho.meio, raio: trilho.raio, borda: trilho.borda }, `${r}: trilho`).toEqual({ tamanho: [108, 32], meio: 24, raio: 16, borda: 0 });
    // conta parada: trilho 108 = 3 + 3 x 34 + 3 (três bandeiras de 34, sem a escolhida crescer); o pino de 34 fica na casa da escolhida, então x = 3 + n x 34
    expect({ tamanho: pino.tamanho, x: pino.x - trilho.x, meio: pino.meio, raio: pino.raio, borda: pino.borda }, `${r}: pino sob o escolhido`).toEqual({ tamanho: [34, 26], x: 3 + n * 34, meio: 24, raio: 13, borda: 0 });
    expect({ tamanho: temaTrilho.tamanho, meio: temaTrilho.meio, fundo: temaTrilho.fundo, pino: temaPino.fundo, borda: temaTrilho.borda }, `${r}: o tema é da mesma família`).toEqual({ tamanho: [56, 32], meio: 24, fundo: trilho.fundo, pino: pino.fundo, borda: 0 });
    expect(temaTrilho.x - trilho.direita, `${r}: 12 px entre os dois`).toBe(12);
    expect(razao(pino.fundo, trilho.fundo), `${r}: pino e trilho`).toBeGreaterThanOrEqual(7);
    // só o pino marca o escolhido: nenhum segmento tem borda, fundo nem peso próprio, e as bandeiras ficam vivas
    const opcoes = await page.locator(".idioma-trilho .idioma-opcao").evaluateAll((l) => l.map((e) => {
      const [s, b] = [getComputedStyle(e), getComputedStyle(e.querySelector(".bandeira")!)];
      return { tamanho: [e.getBoundingClientRect().width, e.getBoundingClientRect().height], borda: [s.borderTopWidth, getComputedStyle(e.querySelector("input")!).borderTopWidth], fundo: s.backgroundColor, bandeira: [b.opacity, b.borderTopWidth, b.outlineStyle], texto: (e as HTMLElement).innerText.trim() };
    }));
    for (const [k, o] of opcoes.entries()) {
      expect({ tamanho: o.tamanho, borda: o.borda, fundo: o.fundo, bandeira: o.bandeira, texto: o.texto }, `${r}: segmento ${k}`).toEqual({ tamanho: [34, 26], borda: ["0px", "0px"], fundo: "rgba(0, 0, 0, 0)", bandeira: ["1", "0px", "none"], texto: "" });
    }
    await page.context().close();
  }
});

test("SB-2: o pino desliza em 180 ms até o escolhido, e nada se move para quem pede menos movimento", async ({ browser, start }) => {
  const app = await start();
  const movimento = (page: Page) => page.evaluate(() => [".idioma-pino", ".tema-pino", ".idioma-seta"].map((c) => { const s = getComputedStyle(document.querySelector(c)!); return `${s.transitionProperty} ${s.transitionDuration}`; }));
  const page = await abrirEm(browser, app.url("/ingestao"), "pt", { reducedMotion: "no-preference" });
  // o pino do idioma também muda de largura quando a sigla abre: desliza e alarga em 180 ms
  expect(await movimento(page)).toEqual(["transform, width 0.18s, 0.18s", "transform 0.18s", "transform 0.18s"]);
  await radio(page, "en").click();
  await expect.poll(async () => (await ve(page, ".idioma-pino")).x - (await ve(page, ".idioma-trilho")).x).toBe(71);
  const calma = await abrirEm(browser, app.url("/ingestao"), "pt", { reducedMotion: "reduce" });
  expect((await movimento(calma)).map((m) => m.split(" ").at(-1))).toEqual(["0s", "0s", "0s"]);
  await radio(calma, "es").click();
  expect((await ve(calma, ".idioma-pino")).x - (await ve(calma, ".idioma-trilho")).x).toBe(37);
});

test("SB-3: o segmento sob o mouse se destaca do trilho, e o foco do teclado tem o mesmo anel de 2 px das abas, que o clique não mostra", async ({ browser, start }) => {
  const app = await start();
  for (const tema of TEMAS) {
    const page = await abre(browser, app.url("/ingestao"), "pt", tema);
    const es = page.locator(".idioma-trilho .idioma-opcao").nth(1);
    const alfa = () => es.evaluate((e) => Number(getComputedStyle(e).backgroundColor.match(/[\d.]+\)$/)![0].slice(0, -1)));
    await es.hover();
    expect(await alfa(), `${tema}: fundo sob o mouse`).toBeCloseTo(tema === "dark" ? 0.1 : 0.05, 2);
    await page.mouse.move(5, 400);
    const anel = (i: Idioma) => radio(page, i).evaluate((e) => { const s = getComputedStyle(e); return [s.outlineStyle, s.outlineWidth, s.outlineOffset, s.outlineColor]; });
    await page.locator("header.top nav .mais").focus();
    await page.keyboard.press("Tab");
    await expect(radio(page, "pt")).toBeFocused();
    const doIdioma = await anel("pt");
    // a aba de verdade (a última `a` do nav) é focada à parte, para medir o anel dela
    await page.locator("header.top nav a").last().focus();
    const daAba = await page.locator("header.top nav a").last().evaluate((e) => { const s = getComputedStyle(e); return [s.outlineStyle, s.outlineWidth, s.outlineOffset, s.outlineColor]; });
    expect(doIdioma.slice(0, 3), `${tema}: anel`).toEqual(["solid", "2px", "2px"]);
    expect(doIdioma, `${tema}: o mesmo anel das abas`).toEqual(daAba);
    await radio(page, "en").click();
    expect((await anel("en"))[0], `${tema}: o clique não mostra o anel`).toBe("none");
    await page.context().close();
  }
});

test("SB-4: abaixo de 1200 px, o botão tem o mesmo tamanho nas três línguas e a lista abre inteira, com o aviso todo à vista", async ({ browser, start }) => {
  const app = await start();
  for (const janela of [[984, 662], [390, 780]] as const) for (const tema of TEMAS) for (const i of IDIOMAS) {
    const r = `${janela[0]} ${tema} ${i}`;
    const page = await abre(browser, app.url("/ingestao"), i, tema, janela);
    const [b, t] = [await ve(page, ".idioma-botao"), await ve(page, ".tema-trilho")];
    expect({ tamanho: b.tamanho, raio: b.raio, borda: b.borda, fundo: b.fundo, meio: b.meio }, `${r}: botão`).toEqual({ tamanho: [56, 32], raio: 16, borda: 0, fundo: t.fundo, meio: t.meio });
    expect(t.x - b.direita, `${r}: 12 px até o tema`).toBe(12);
    await botao(page).click();
    await expect(lista(page), r).toBeVisible();
    const l = await ve(page, ".idioma-lista");
    expect({ largura: l.tamanho[0], raio: l.raio, borda: l.borda }, `${r}: lista`).toEqual({ largura: 280, raio: 12, borda: 1 });
    expect(janela[0] === 984 ? l.direita - b.direita : janela[0] - l.direita, `${r}: alinhada ao botão; no celular, a 8 px da borda`).toBe(janela[0] === 984 ? 0 : 8);
    const m = await lista(page).evaluate((e) => {
      const [aviso, caixa] = [e.querySelector(".idioma-aviso")!, e.getBoundingClientRect()];
      const texto = document.createRange();
      texto.selectNodeContents(aviso);
      const q = texto.getBoundingClientRect();
      const linhas = [...e.querySelectorAll(".idioma-opcao")];
      return {
        folga: [q.left - caixa.left, caixa.right - q.right, caixa.bottom - q.bottom],
        linhas: linhas.map((x) => x.getBoundingClientRect().height),
        certos: linhas.map((x) => getComputedStyle(x.querySelector(".idioma-certo")!).visibility),
        fundos: linhas.map((x) => getComputedStyle(x).backgroundColor),
        sobra: [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight, document.documentElement.scrollWidth - innerWidth],
        contorno: getComputedStyle(e).borderTopColor,
      };
    });
    for (const f of m.folga) expect(f, `${r}: o aviso inteiro dentro da lista`).toBeGreaterThanOrEqual(8);
    expect(m.linhas, `${r}: linhas de 44`).toEqual([44, 44, 44]);
    expect(m.sobra, `${r}: nada rola`).toEqual([0, 0, 0]);
    expect(m.certos, `${r}: um só marcado`).toEqual(IDIOMAS.map((x) => (x === i ? "visible" : "hidden")));
    expect(m.fundos, `${r}: o escolhido com o fundo do trilho`).toEqual(IDIOMAS.map((x) => (x === i ? b.fundo : "rgba(0, 0, 0, 0)")));
    if (tema === "light") expect(m.contorno, `${r}: contorno leve`).toBe("rgb(212, 212, 216)");
    await page.context().close();
  }
});

test("SB-5: pelo teclado, Home e End vão às pontas; na lista, Enter confirma, fecha e não abre de novo", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app.url("/ingestao"), "pt", "dark");
  await radio(page, "pt").focus();
  for (const [tecla, i] of [["End", "en"], ["Home", "pt"]] as const) {
    await page.keyboard.press(tecla);
    await expect(radio(page, i), tecla).toBeFocused();
    await expect(radio(page, i), tecla).toBeChecked();
  }
  const menor = await abre(browser, app.url("/ingestao"), "pt", "dark", [984, 662]);
  await botao(menor).focus();
  await menor.keyboard.press("Enter");
  await expect(lista(menor)).toBeVisible();
  await menor.keyboard.press("Tab");
  await menor.keyboard.press("ArrowDown");
  await expect(radio(menor, "es")).toBeChecked();
  await menor.keyboard.press("Enter");
  await expect(lista(menor), "Enter fecha").toBeHidden();
  await menor.waitForTimeout(300);
  await expect(lista(menor), "e o mesmo Enter não abre de novo").toBeHidden();
  await expect(botao(menor)).toBeFocused();
  // abaixo de 1200 px o botão é só bandeira e seta: a sigla sai no balão, por 3 s
  await expect(botao(menor)).not.toContainText("ES-ES");
  await expect(menor.locator(".idioma-sigla:visible")).toHaveText("ES-ES");
});
