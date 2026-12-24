// F79 parte 3 (faixa-e-bandeira), anexo G: a sigla do idioma aparece 3 s depois de escolher e some; as abas não se mexem.
// O relógio é do navegador (page.clock): nenhuma espera de verdade para os 3 s. Dados: os do painel da prova.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const NOME = { pt: "Português (Brasil)", es: "Español (España)", en: "English (United States)" } as const;
/** a sigla da opção `i` dentro do trilho (a partir de 1200 px) */
const siglaDe = (page: Page, i: keyof typeof NOME) => page.locator(`.idioma-trilho .idioma-opcao:has(input[value="${i}"]) .idioma-sigla`);
const escolhe = (page: Page, i: keyof typeof NOME) => page.getByRole("radio", { name: NOME[i], exact: true }).click();

/** Relógio do navegador parado no instante fixo, antes de a página abrir. */
async function relogio(page: Page) {
  await page.clock.install({ time: new Date("2026-12-24T12:00:00Z") });
}

test("BS-1: escolhida, a sigla aparece e some 3 s depois, não antes (2,9 s ainda aberta; 3,1 s fechada)", async ({ page, start }) => {
  const app = await start();
  await relogio(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/finops"));
  await escolhe(page, "es");
  await expect(siglaDe(page, "es")).toBeVisible();
  // 2.900 ms depois da escolha: ainda aberta
  await page.clock.runFor(2900);
  await expect(siglaDe(page, "es")).toBeVisible();
  // 3.100 ms depois: fechada (a conta de 3.000 ms, com 100 ms de folga)
  await page.clock.runFor(200);
  await expect(siglaDe(page, "es")).toBeHidden();
});

test("BS-2: outra escolha no meio recomeça a conta: 2,9 s depois da segunda, ainda aberta; 3,1 s, fechada", async ({ page, start }) => {
  const app = await start();
  await relogio(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/finops"));
  await escolhe(page, "es");
  await page.clock.runFor(2000);
  await escolhe(page, "en");
  await expect(siglaDe(page, "en")).toBeVisible();
  // 2.000 ms + 2.900 ms = 4.900 ms desde a primeira escolha, 2.900 desde a segunda: a conta é da segunda
  await page.clock.runFor(2900);
  await expect(siglaDe(page, "en")).toBeVisible();
  await page.clock.runFor(200);
  await expect(siglaDe(page, "en")).toBeHidden();
});

test("BS-3: ao abrir a página, nenhuma sigla aparece sem escolha", async ({ page, start }) => {
  const app = await start();
  await relogio(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/finops"));
  for (const i of ["pt", "es", "en"] as const) await expect(siglaDe(page, i)).toBeHidden();
});

test("BS-4: clicar na que já está escolhida também mostra a sigla", async ({ page, start }) => {
  const app = await start();
  await relogio(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/finops"));
  await escolhe(page, "pt");
  await expect(siglaDe(page, "pt")).toBeVisible();
});

test("BS-5: as setas do teclado escolhem e mostram a sigla; Tab sai do grupo", async ({ page, start }) => {
  const app = await start();
  await relogio(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/finops"));
  await page.getByRole("radio", { name: NOME.pt, exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: NOME.es, exact: true })).toBeChecked();
  await expect(siglaDe(page, "es")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: NOME.es, exact: true })).not.toBeFocused();
});

/** As abas do cabeçalho mostram um contador cada (vêm de /api/caminho). Aqui, de quatro algarismos: 1.234, 2.345 e 3.456. */
async function contadoresDeQuatroAlgarismos(page: Page) {
  const aba = (href: string, n: number, por: string) => ({ href, n, por });
  await page.route("**/api/caminho?*", (r) =>
    r.fulfill({ json: { passos: [], abas: { tarefas: aba("/tarefas", 1234, "tarefa"), execucoes: aba("/execucoes", 2345, "execução"), traces: aba("/traces", 3456, "trace") } } }),
  );
}

test("BS-6: a 1200 px, a sigla abrir e fechar não mexe em nenhuma aba do cabeçalho, nos três idiomas", async ({ page, start }) => {
  const app = await start();
  await relogio(page);
  await page.setViewportSize({ width: 1200, height: 700 });
  await contadoresDeQuatroAlgarismos(page);
  await page.goto(app.url("/finops"));
  // o nome das abas muda com o idioma: a comparação é entre aberta e fechada, no mesmo idioma
  const abas = () => page.locator("header.top a").evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().x)));
  for (const i of ["es", "en", "pt"] as const) {
    await escolhe(page, i);
    await expect(siglaDe(page, i)).toBeVisible();
    const aberta = await abas();
    await page.clock.runFor(3400);
    await expect(siglaDe(page, i)).toBeHidden();
    expect(await abas(), `${i}: posição das abas`).toEqual(aberta);
  }
});

test("BS-7: a 1200 px, com o pino aberto, sobram 16 px ou mais entre a última aba e o trilho", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1200, height: 700 });
  await contadoresDeQuatroAlgarismos(page);
  await page.goto(app.url("/finops"));
  // a folga é a distância entre a aba mais à direita e a borda esquerda do trilho: 16 px é o mínimo do anexo G
  const folga = await page.evaluate(() => {
    const ultima = [...document.querySelectorAll("header.top a")].at(-1)!.getBoundingClientRect().right;
    const trilho = document.querySelector(".idioma-trilho")!.getBoundingClientRect().left;
    return Math.round(trilho - ultima);
  });
  expect(folga, "folga em px").toBeGreaterThanOrEqual(16);
});

test("BS-8: com o mouse, o nome do idioma aparece na bandeira (balão); com o teclado, na hora", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/finops"));
  // o atraso de 400 ms do mouse é transition-delay do CSS: conferido aqui, sem esperar o relógio
  const atraso = await page.locator(".idioma-trilho .idioma-opcao:has(input[value=\"es\"]) .idioma-nome").evaluate((e) => getComputedStyle(e).transitionDelay);
  expect(atraso, "atraso do balão com mouse").toBe("0.4s");
  const nome = page.locator(".idioma-trilho .idioma-opcao:has(input[value=\"es\"]) .idioma-nome");
  await page.getByRole("radio", { name: NOME.es, exact: true }).hover();
  await expect(nome).toBeVisible();
  // toBeVisible não vê corte: o ponto 4 px acima da base do balão tem de ser o próprio balão (medido com o ponteiro liberado só aqui)
  const inteiro = await nome.evaluate((e) => {
    const r = e.getBoundingClientRect();
    e.style.pointerEvents = "auto";
    const ok = document.elementFromPoint(r.left + r.width / 2, r.bottom - 4) === e;
    e.style.pointerEvents = "";
    return ok;
  });
  expect(inteiro, "balão inteiro à vista com o mouse").toBe(true);
  await page.getByRole("radio", { name: NOME.es, exact: true }).focus();
  await expect(nome).toBeVisible();
});

test("BS-14: com a sigla aberta e o mouse em outra bandeira, nenhum balão de nome à vista", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/finops"));
  await escolhe(page, "es");
  await expect(siglaDe(page, "es")).toHaveClass(/aberta/);
  await page.getByRole("radio", { name: NOME.pt, exact: true }).hover();
  const visiveis = await page.locator(".idioma-trilho .idioma-nome").evaluateAll((els) => els.filter((e) => getComputedStyle(e).visibility === "visible").length);
  expect(visiveis, "balões de nome à vista com a sigla aberta").toBe(0);
});

test("BS-9: movimento reduzido: a sigla não desliza (duração 0 s)", async ({ browser, start }) => {
  const app = await start();
  const contexto = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1272, height: 649 } });
  const page = await contexto.newPage();
  await page.goto(app.url("/finops"));
  await escolhe(page, "en");
  const duracao = await siglaDe(page, "en").evaluate((e) => getComputedStyle(e).transitionDuration);
  expect(duracao).toBe("0s");
  await contexto.close();
});

test("BS-10: a 390 px, escolher não muda a largura do botão nem a altura da barra", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(app.url("/finops"));
  const botao = page.locator(".idioma-botao");
  const barra = page.locator("header.top");
  const [antesB, antesH] = [(await botao.boundingBox())!.width, (await barra.boundingBox())!.height];
  // abaixo de 1200 px os rádios ficam na lista, que o botão abre
  await botao.click();
  await escolhe(page, "en");
  // o botão fica 56 px de largura (alvo de 44 px) e a barra não cresce: a sigla sai num balão embaixo
  expect((await botao.boundingBox())!.width, "largura do botão").toBe(antesB);
  expect((await barra.boundingBox())!.height, "altura da barra").toBe(antesH);
});

test("BS-11: o grupo se chama Idioma, cada bandeira é um rádio com o nome por extenso, e a sigla é só enfeite", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/finops"));
  await expect(page.getByRole("radiogroup", { name: "Idioma", exact: true })).toBeVisible();
  for (const i of ["pt", "es", "en"] as const) {
    await expect(page.getByRole("radio", { name: NOME[i], exact: true })).toBeVisible();
    await expect(siglaDe(page, i)).toHaveAttribute("aria-hidden", "true");
  }
});

test("BS-12: ao escolher, o aviso ao leitor de tela diz o idioma novo", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/finops"));
  await escolhe(page, "es");
  await expect(page.locator("header.top").getByRole("status")).toHaveText("Idioma: Español (España)");
});

test("BS-13: parado, o trilho tem 108 px e o pino 34; com a sigla à vista, 154 e 80; 3 s depois, de volta a 108 e 34", async ({ page, start }) => {
  const app = await start();
  await relogio(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/finops"));
  // largura do trilho, do pino e da opção escolhida (todas em px, medidas pelo layout)
  const medidas = () => page.evaluate(() => {
    const w = (s: string) => Math.round(document.querySelector(s)!.getBoundingClientRect().width);
    return [w(".idioma-trilho"), w(".idioma-pino"), w(".idioma-trilho .idioma-opcao:has(input:checked)")];
  });
  // parado: 108 = 3 + 3 x 34 + 3 (padding); o pino e a escolhida têm 34
  expect(await medidas(), "parado").toEqual([108, 34, 34]);
  await escolhe(page, "es");
  await expect(siglaDe(page, "es")).toBeVisible();
  // com a sigla à vista: 154 = 3 + 80 + 2 x 34 + 3; o pino e a escolhida têm 80. O CSS desliza em 180 ms, então a medida espera o fim do movimento
  await expect.poll(medidas, "aberto").toEqual([154, 80, 80]);
  // 3 s depois de escolher, a sigla fecha e o trilho volta a 108 (o relógio é do navegador, sem espera real)
  await page.clock.runFor(3100);
  await expect(siglaDe(page, "es")).toBeHidden();
  await expect.poll(medidas, "fechado").toEqual([108, 34, 34]);
});
