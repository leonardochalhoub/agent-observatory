// F59 logo-acende: o logo do alto é um pouco maior; o mouse acende a estrela e a Cassiopeia acima do nome, e ele fica aceso até um clique.
import type { Browser, BrowserContextOptions, Page } from "@playwright/test";
import { expect, type App, test } from "./app";

test.describe.configure({ timeout: 90_000 });
const calma = expect.configure({ timeout: 15_000 });
const logo = (page: Page) => page.locator("header.top .marca");
const LARGA = { width: 1248, height: 790 };

async function abre(browser: Browser, app: App, opcoes: BrowserContextOptions) {
  const page = await (await browser.newContext(opcoes)).newPage();
  await page.goto(app.url("/ingestao"));
  await calma(logo(page)).toBeVisible();
  return page;
}

/** opacidade de cada peça que acende, e quantas ainda se mexem */
const estado = (page: Page) => logo(page).evaluate((a) => {
  const o = (s: string) => [...a.querySelectorAll(s)].map((e) => Number(getComputedStyle(e).opacity));
  return { estrela: [...o(".acesa"), ...o(".halo")], ceu: o(".marca-ceu circle"), linhas: o(".marca-ceu path"), forca: o(".marca-ceu")[0], mexe: a.getAnimations({ subtree: true }).length };
});
const PARADO = { estrela: [0, 0], ceu: [0, 0, 0, 0, 0], linhas: [0, 0, 0, 0, 0], forca: 1, mexe: 0 };
const ACESO = { estrela: [1, 1], ceu: [0.92, 0.92, 0.92, 0.92, 0.92], linhas: [0.4, 0.45, 0.45, 0.45, 0.45], forca: 1, mexe: 0 };
/** aceso e sem o mouse: a estrela continua cheia; o halo e a constelação descansam mais fracos, porque ficam na tela o tempo todo */
const DESCANSO = { ...ACESO, estrela: [1, 0.6], forca: 0.7 };
const giro = (page: Page) => logo(page).evaluate((a) => [".marca-icone", ".luneta", ".estrela"].map((s) => a.querySelector(s)).map((e) => e && getComputedStyle(e).transform));
/** acender leva até 0,75 s e apagar, 0,2 s: passado este tempo, o que fosse mudar sozinho já teria começado */
const espia = async (page: Page) => {
  await page.waitForTimeout(400);
  return estado(page);
};

const medida = (page: Page) => page.locator("header.top").evaluate((h) => {
  const caixa = (e: Element) => e.getBoundingClientRect();
  const meio = (e: Element) => caixa(e).top + caixa(e).height / 2;
  const a = h.querySelector(".marca")!, nome = a.querySelector(".marca-nome")!;
  const s = getComputedStyle(nome);
  const c = document.createElement("canvas").getContext("2d")!;
  c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  const m = c.measureText("A");
  const topoDasMaiusculas = meio(nome) + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 - m.actualBoundingBoxAscent;
  const estrelas = [...a.querySelectorAll(".marca-ceu circle")].map(caixa);
  return {
    icone: getComputedStyle(a.querySelector(".marca-icone")!).width, nome: `${s.fontSize} ${s.fontWeight}`,
    alto: caixa(h).height, rola: [h.scrollWidth - h.clientWidth, h.scrollHeight - h.clientHeight, document.documentElement.scrollWidth - innerWidth],
    foraDasAbas: Math.abs(meio(a) - meio(h.querySelector("nav a")!)),
    ateLetra: topoDasMaiusculas - Math.max(...estrelas.map((r) => r.bottom)), ateBorda: Math.min(...estrelas.map((r) => r.top)) - caixa(h).top,
  };
});

test("LA-1: parado, o logo é um pouco maior e alinhado com as abas; o mouse acende a estrela e a constelação cabe acima do nome; sem o mouse ele continua aceso", async ({ browser, start }) => {
  const app = await start();
  for (const [width, colorScheme] of [[1248, "dark"], [1248, "light"], [1100, "dark"], [984, "dark"]] as const) {
    const r = `${width} ${colorScheme}`, alto = width > 1139 ? 48 : 92;  // 1100 a 1139 px: o menu desce de linha (agile-epicos-d)
    const page = await abre(browser, app, { colorScheme, viewport: { width, height: 790 } });
    await page.mouse.move(width / 2, 600);
    const antes = await medida(page);
    expect(antes, `${r}: parado`).toMatchObject({ icone: "24px", nome: "16px 600", alto, rola: [0, 0, 0] });
    const toque = await page.locator("header.top button.mais").evaluate((b) => parseFloat(getComputedStyle(b, "::after").height));
    expect(toque, `${r}: área de toque do botão de três pontos`).toBeGreaterThanOrEqual(44);
    if (width > 1139) expect(antes.foraDasAbas, `${r}: logo e abas na mesma altura`).toBeLessThanOrEqual(0.5);
    await calma.poll(() => estado(page), { message: `${r}: parado, nada aceso` }).toEqual(PARADO);
    const giroParado = await giro(page);

    await logo(page).hover();
    // só transições: animação de @keyframes cortada no meio faz o halo encolher de repente
    expect(await logo(page).evaluate((a) => a.getAnimations({ subtree: true }).filter((x) => !(x instanceof CSSTransition)).length), `${r}: nada que salte ao apagar no meio`).toBe(0);
    await calma.poll(() => estado(page), { message: `${r}: o mouse acende` }).toEqual(ACESO);
    (await giro(page)).forEach((g, k) => expect(g, `${r}: ícone, luneta e estrela se mexem`).not.toBe(giroParado[k]));
    const depois = await medida(page);
    expect(depois.ateLetra, `${r}: da estrela mais baixa ao topo das maiúsculas`).toBeGreaterThanOrEqual(3);
    expect(depois.ateBorda, `${r}: da estrela mais alta à borda da barra`).toBeGreaterThanOrEqual(2);
    expect([depois.alto, depois.rola], `${r}: a barra não cresce nem rola`).toEqual([alto, [0, 0, 0]]);

    await page.mouse.move(width / 2, 600);
    await calma.poll(() => estado(page), { message: `${r}: sem o mouse, continua aceso` }).toEqual(DESCANSO);
    expect(await espia(page), `${r}: e não apaga sozinho`).toEqual(DESCANSO);
    await page.context().close();
  }
});

test("LA-2: aceso, ele segue aceso em outra página; o clique só apaga, e só volta a acender quando o mouse sai e passa de novo", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, { viewport: LARGA });
  const parado = await giro(page);
  await logo(page).hover();
  await calma.poll(() => estado(page), { message: "o mouse acende" }).toEqual(ACESO);
  await page.mouse.move(600, 600);
  const resposta = await page.goto(app.url("/finops"));
  expect(await resposta!.text(), "o servidor já manda a marca acesa: não pisca ao trocar de página").toMatch(/<div [^>]*data-acesa/);
  await calma.poll(() => estado(page), { message: "outra página, sem o mouse" }).toEqual(DESCANSO);

  await page.getByTestId("marca-telescopio").click();
  await calma(page).toHaveURL(app.url("/finops"));
  await calma.poll(() => estado(page), { message: "o clique apaga" }).toEqual(PARADO);
  expect(await giro(page), "apagado, tudo volta ao lugar").toEqual(parado);
  const c = (await logo(page).boundingBox())!;
  for (const x of [40, 90, 60]) await page.mouse.move(c.x + x, c.y + c.height / 2);
  await page.keyboard.press("Shift");
  expect(await espia(page), "nem o mouse que ficou em cima nem uma tecla acendem de novo").toEqual(PARADO);

  // no Dashboard o clique também só apaga: o endereço e o período escolhido continuam
  await page.goto(app.url("/?periodo=mes"));
  await expect(page.getByTestId("periodo-mes")).toHaveAttribute("aria-pressed", "true");
  await logo(page).hover();
  await calma.poll(() => estado(page), { message: "acende no Dashboard" }).toEqual(ACESO);
  await page.getByTestId("marca-telescopio").click();
  await calma.poll(() => estado(page), { message: "o clique apaga no Dashboard" }).toEqual(PARADO);
  await expect(page).toHaveURL(/\?periodo=mes$/);
  await expect(page.getByTestId("periodo-mes")).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(600, 600);
  await page.reload();
  await calma(logo(page)).toBeVisible();
  expect(await espia(page), "recarregada, a página lembra que ele está apagado").toEqual(PARADO);

  // apagar no meio do caminho, várias vezes: nenhuma estrela perdida
  for (let k = 0; k < 4; k++) {
    await logo(page).hover();
    await page.getByTestId("marca-telescopio").click();
    await page.mouse.move(600, 600);
  }
  await calma.poll(() => estado(page), { message: "acendendo e apagando rápido, tudo volta" }).toEqual(PARADO);
  await logo(page).hover();
  await calma.poll(() => estado(page), { message: "o mouse sai, passa de novo e acende" }).toEqual(ACESO);
  await page.context().close();
});

test("LA-3: com o teclado só a estrela acende e Enter apaga sem navegar; com movimento reduzido acende na hora, sem girar; no toque nada fica aceso; até 379 px não há constelação", async ({ browser, start }) => {
  const app = await start();
  let page = await abre(browser, app, { viewport: LARGA });
  await page.mouse.move(600, 600);
  await page.keyboard.press("Tab");
  await calma(page.getByTestId("marca-telescopio")).toBeFocused();
  await calma.poll(() => estado(page), { message: "teclado: a constelação cruzaria o anel do foco" }).toEqual({ ...PARADO, estrela: [1, 1] });
  await page.keyboard.press("Enter");
  await calma(page).toHaveURL(app.url("/ingestao"));
  await calma(page.getByTestId("marca-telescopio")).toHaveAttribute("aria-pressed", "false");
  await calma(logo(page)).not.toHaveAttribute("data-acesa");
  await page.context().close();

  page = await abre(browser, app, { viewport: LARGA, reducedMotion: "reduce" });
  await page.mouse.move(600, 600);
  const parado = await giro(page);
  await logo(page).hover();
  await calma(logo(page)).toHaveAttribute("data-acesa");
  expect(await estado(page), "movimento reduzido: acende na hora").toEqual(ACESO);
  expect(await giro(page), "movimento reduzido: nada gira nem cresce").toEqual(parado);
  await page.keyboard.press("Tab");
  expect(await estado(page), "aceso e com o foco do teclado: a constelação sai de baixo do anel").toEqual({ ...PARADO, estrela: [1, 1] });
  await page.context().close();

  page = await abre(browser, app, { viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
  expect(await medida(page), "celular").toMatchObject({ icone: "24px", nome: "13px 600", rola: [0, 0, 0] });
  await page.context().addCookies([{ name: "obs-logo", value: "1", url: app.url("/") }]);
  await page.goto(app.url("/ingestao"));
  await calma.poll(() => estado(page), { message: "toque: estado inicial aceso" }).toEqual(DESCANSO);
  await page.getByTestId("marca-telescopio").tap();
  expect(await espia(page), "toque: nada fica aceso").toEqual(PARADO);
  await page.context().close();

  page = await abre(browser, app, { viewport: { width: 360, height: 780 } });
  await logo(page).hover();
  await calma.poll(async () => (await estado(page)).estrela, { message: "360 px: a estrela acende" }).toEqual([1, 1]);
  await expect(page.locator(".marca-ceu"), "360 px: sem o nome não há constelação").toBeHidden();
  await page.context().close();
});
