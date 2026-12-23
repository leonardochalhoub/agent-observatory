// F28 tema-novo: o botão "Tema" vira um interruptor com sol e lua, e a escolha vale nas outras páginas e depois de recarregar.
// Direção do Designer em 22/12/2026 (REVISAO_DESIGNER_F28). Dados fictícios.
import type { Browser, BrowserContextOptions, Page } from "@playwright/test";
import { expect, test } from "./app";
import { razao } from "./telas";

const JANELAS = [[1248, 790], [984, 662], [390, 780]] as const;
const TEMAS = ["light", "dark"] as const;

const abrir = async (browser: Browser, url: string, tema: (typeof TEMAS)[number], [width, height]: readonly [number, number] = JANELAS[0], mais: BrowserContextOptions = {}) => {
  const contexto = await browser.newContext({ colorScheme: tema, viewport: { width, height }, ...mais });
  const page = await contexto.newPage();
  await page.goto(url);
  const botao = page.getByRole("switch", { name: "Modo escuro", exact: true });
  await expect(botao).toBeVisible();
  return { contexto, page, botao };
};

/** Medidas do interruptor: tamanhos, folga do pino até a borda de fora do trilho, ícones à vista e cores. */
const medidas = (page: Page) => page.getByTestId("tema").evaluate((b) => {
  const caixa = (e: Element) => e.getBoundingClientRect();
  const trilho = b.querySelector(".tema-trilho")!, pino = b.querySelector(".tema-pino")!;
  const [t, p] = [caixa(trilho), caixa(pino)];
  const visivel = (e: Element) => caixa(e).width > 0 && getComputedStyle(e).visibility !== "hidden";
  const nome = (e: Element) => (e.classList.contains("tema-sol") ? "sol" : e.classList.contains("tema-lua") ? "lua" : "?");
  const gravados = [...trilho.children].filter((e) => e.tagName === "svg" && visivel(e)).sort((x, y) => caixa(x).left - caixa(y).left);
  const noPino = [...pino.querySelectorAll("svg")].filter(visivel);
  const cor = (e: Element, k: "color" | "backgroundColor" | "borderTopColor") => getComputedStyle(e)[k];
  return {
    area: [caixa(b).width, caixa(b).height],
    trilho: [t.width, t.height],
    pino: [p.width, p.height],
    raio: [parseFloat(getComputedStyle(trilho).borderTopLeftRadius), getComputedStyle(pino).borderTopLeftRadius],
    folga: { esquerda: p.left - t.left, direita: t.right - p.right, acima: p.top - t.top, abaixo: t.bottom - p.bottom },
    noPino: noPino.map(nome),
    gravados: gravados.map(nome),
    icones: [...gravados, ...noPino].map((e) => caixa(e).width),
    escondidos: [...b.querySelectorAll("svg")].every((e) => e.getAttribute("aria-hidden") === "true"),
    texto: b.textContent,
    cores: {
      barra: cor(document.querySelector("header.top")!, "backgroundColor"),
      trilho: cor(trilho, "backgroundColor"),
      borda: cor(trilho, "borderTopColor"),
      pino: cor(pino, "backgroundColor"),
      icone: cor(noPino[0]!, "color"),
      gravado: cor(gravados[0]!, "color"),
    },
  };
});
const FOLGA = { light: { esquerda: 3, direita: 27, acima: 3, abaixo: 3 }, dark: { esquerda: 27, direita: 3, acima: 3, abaixo: 3 } } as const;
const ICONE = { light: ["sol"], dark: ["lua"] } as const;

/** O interruptor mostra o tema: posição, ícone e o que o leitor de tela ouve, sempre juntos. */
const mostra = async (page: Page, tema: (typeof TEMAS)[number], r: string) => {
  await expect(page.getByTestId("tema"), r).toHaveAttribute("aria-checked", String(tema === "dark"));
  await expect.poll(async () => (await medidas(page)).folga, { message: r }).toEqual(FOLGA[tema]);
  expect((await medidas(page)).noPino, r).toEqual(ICONE[tema]);
  expect(await page.evaluate(() => getComputedStyle(document.body).colorScheme || getComputedStyle(document.documentElement).colorScheme), r).toBe(tema);
};

test("TN-1: interruptor de 52 x 28 com pino de 22 px: claro à esquerda com sol, escuro à direita com lua, nas três janelas", async ({ browser, start }) => {
  const app = await start();
  for (const janela of JANELAS) for (const tema of TEMAS) {
    const r = `${janela[0]} ${tema}`;
    const { contexto, page } = await abrir(browser, app.url("/ingestao"), tema, janela);
    await mostra(page, tema, r);
    const m = await medidas(page);
    expect(m.area[0], `${r}: largura do alvo`).toBeGreaterThanOrEqual(52);
    expect(m.area[1], `${r}: altura do alvo`).toBeGreaterThanOrEqual(44);
    expect(m.trilho, r).toEqual([52, 28]);
    expect(m.pino, r).toEqual([22, 22]);
    expect(m.raio, r).toEqual([14, "50%"]);
    expect(m.gravados, `${r}: os dois ícones ficam gravados nas pontas do trilho`).toEqual(["sol", "lua"]);
    expect(m.icones, `${r}: ícones de 14 px`).toEqual([14, 14, 14]);
    expect(m.escondidos, `${r}: o leitor de tela ouve só o nome do interruptor`).toBe(true);
    expect(m.texto, r).toBe("");
    // nada da barra sai da janela
    const lado = await page.getByTestId("tema").evaluate((e) => window.innerWidth - e.getBoundingClientRect().right);
    expect(lado, `${r}: o interruptor fica dentro da janela, à direita`).toBeGreaterThanOrEqual(0);
    expect(lado, r).toBeLessThanOrEqual(24);
    await contexto.close();
  }
});

test("TN-2: borda do trilho, ícone do pino e ícones gravados com contraste de 3:1 ou mais, nos dois temas", async ({ browser, start }) => {
  const app = await start();
  for (const tema of TEMAS) {
    const { contexto, page } = await abrir(browser, app.url("/ingestao"), tema);
    const { cores: c } = await medidas(page);
    expect(razao(c.borda, c.barra), `${tema}: borda e barra`).toBeGreaterThanOrEqual(3);
    expect(razao(c.icone, c.pino), `${tema}: ícone e pino`).toBeGreaterThanOrEqual(3);
    expect(razao(c.gravado, c.trilho), `${tema}: ícone gravado e trilho`).toBeGreaterThanOrEqual(3);
    await contexto.close();
  }
});

test("TN-3: a escolha vale ao recarregar e na página seguinte, e o servidor já entrega a página no tema escolhido", async ({ browser, start }) => {
  const app = await start();
  for (const sistema of TEMAS) {
    const outro = sistema === "light" ? "dark" : "light";
    const { contexto, page, botao } = await abrir(browser, app.url("/ingestao"), sistema);
    await botao.click();
    await mostra(page, outro, `${sistema}: depois do clique`);
    await page.reload();
    await mostra(page, outro, `${sistema}: depois de recarregar`);
    await page.getByRole("link", { name: "Factories", exact: true }).click();
    await expect(page).toHaveURL(app.url("/factories"));
    await mostra(page, outro, `${sistema}: na página seguinte`);
    // sem JavaScript só existe o que o servidor desenhou: se o tema está certo aqui, a página não pisca ao abrir
    const parado = await browser.newContext({ colorScheme: sistema, viewport: { width: 1248, height: 790 }, javaScriptEnabled: false });
    await parado.addCookies(await contexto.cookies());
    const semJs = await parado.newPage();
    await semJs.goto(app.url("/ingestao"));
    await mostra(semJs, outro, `${sistema}: sem JavaScript`);
    // e o segundo clique volta
    await page.getByTestId("tema").click();
    await mostra(page, sistema, `${sistema}: segundo clique`);
    await parado.close();
    await contexto.close();
  }
});

test("TN-4: segue o sistema até o primeiro clique; depois a escolha vence o sistema", async ({ browser, start }) => {
  const app = await start();
  const { contexto, page, botao } = await abrir(browser, app.url("/ingestao"), "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await mostra(page, "dark", "o sistema mudou para escuro");
  expect(await contexto.cookies(), "sem clique nada fica guardado").toEqual([]);
  await botao.click();
  await mostra(page, "light", "o clique escolheu claro");
  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  await mostra(page, "light", "o sistema mudou e a escolha ficou");
  await contexto.close();
});

test("TN-5: valor desconhecido no cookie não entra na página: vale o tema do sistema", async ({ browser, start }) => {
  const app = await start();
  for (const valor of ["azul", "dark%22%20onload%3D%22x", ""]) {
    const contexto = await browser.newContext({ colorScheme: "dark", viewport: { width: 1248, height: 790 } });
    await contexto.addCookies([{ name: "obs-tema", value: valor, url: app.url("/") }]);
    const page = await contexto.newPage();
    await page.goto(app.url("/ingestao"));
    await expect(page.locator("html"), `"${valor}"`).not.toHaveAttribute("data-theme");
    await mostra(page, "dark", `cookie "${valor}"`);
    await contexto.close();
  }
});

test("TN-6: o pino desliza em 150 ms, e fica parado para quem pede menos movimento", async ({ browser, start }) => {
  const app = await start();
  const movimento = (page: Page) => page.locator(".tema-pino").evaluate((e) => { const s = getComputedStyle(e); return [s.transitionProperty, s.transitionDuration]; });
  const solto = await abrir(browser, app.url("/ingestao"), "light", JANELAS[0], { reducedMotion: "no-preference" });
  expect(await movimento(solto.page)).toEqual(["transform", "0.15s"]);
  const calmo = await abrir(browser, app.url("/ingestao"), "light", JANELAS[0], { reducedMotion: "reduce" });
  expect((await movimento(calmo.page))[1]).toBe("0s");
  await solto.contexto.close();
  await calmo.contexto.close();
});

test("TN-7: Espaço e Enter mudam o tema pelo teclado", async ({ browser, start }) => {
  const app = await start();
  const { contexto, page, botao } = await abrir(browser, app.url("/ingestao"), "light");
  await botao.focus();
  await page.keyboard.press("Space");
  await mostra(page, "dark", "Espaço");
  await page.keyboard.press("Enter");
  await mostra(page, "light", "Enter");
  await expect(botao).toBeFocused();
  await contexto.close();
});
