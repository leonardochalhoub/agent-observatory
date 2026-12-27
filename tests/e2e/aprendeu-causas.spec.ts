// F73 aprendeu-causas: a visão Causas de /desempenho (R-6 e R-7), com a cena inventada de aprendeu-cena.ts. Nenhum dado é real.
// Os casos AC- e DC- rodam sem a folha 2 (aprendeu-tela). Os casos PG- dependem da folha 2 e rodam no fechamento.
// Cada número esperado sai da conta escrita em body.md ("Contas dos testes").
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { CAUSAS, RESPOSTA, VAZIA, type DesempenhoAprendeu } from "./aprendeu-cena";

test.describe.configure({ timeout: 90_000 });
const olha = expect.configure({ timeout: 15_000 });

/** Serve a resposta inventada. Trocar `corpo` e recarregar muda o que a tela mostra. */
async function servir(page: Page, corpo: DesempenhoAprendeu) {
  await page.unrouteAll();
  await page.route("**/api/desempenho?*", (r) => r.fulfill({ json: corpo }));
}

const item = (page: Page, causa: string) => page.locator(`[data-causa="${causa}"]`);
const linha = (page: Page, causa: string) => item(page, causa).locator(".dc-linha");
const seta = (page: Page, causa: string) => item(page, causa).locator(".dc-seta");
const lista = (page: Page, causa: string) => page.locator(`ul.dc-lista[data-detalhe="${causa}"] li`);
const medida = async (loc: Locator) => (await loc.first().boundingBox())!;
const perto = (a: number, b: number, nome: string, tol = 2) => expect(Math.abs(a - b), nome).toBeLessThanOrEqual(tol);
const sobraLateral = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const rolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);

/** Luminância relativa (WCAG) de uma cor `rgb(r, g, b)`. */
const canal = (x: number) => {
  const v = x / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luz = (cor: string) => {
  const [r, g, b] = (cor.match(/\d+/g) ?? []).slice(0, 3).map(Number);
  return 0.2126 * canal(r!) + 0.7152 * canal(g!) + 0.0722 * canal(b!);
};
const contraste = (a: string, b: string) => {
  const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};
const corDe = (loc: Locator) => loc.first().evaluate((e) => getComputedStyle(e).color);

/** A ordem da cena: oito causas por minutos (124 a 3), e "Sem explicação" por último. */
const ORDEM = ["vaga", "preparo", "escopo", "testes", "codigo", "parada", "juiz", "ferramenta", "nada"];

test.describe("1272 × 649 com escala de 1,5", () => {
  test.use({ deviceScaleFactor: 1.5, viewport: { width: 1272, height: 649 } });

  test("AC-1: a caixa de Causas tem as medidas do anexo D (relativas à caixa), sem rolagem lateral e o texto tem 4,5:1", async ({ page, start }) => {
    const app = await start();
    await servir(page, RESPOSTA);
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(app.url("/desempenho?visao=causas"));
    await olha(item(page, "vaga")).toBeVisible();

    const caixa = await medida(page.locator(".desempenho-caixa"));
    perto(caixa.width, 1224, "caixa w");
    perto(caixa.height, 246, "caixa h");
    // y de cada peça contado a partir do topo da caixa (M-C2 a M-C4)
    perto((await medida(page.locator(".dc-cab"))).height, 28, "cabeçalho h");
    perto((await medida(page.locator(".dc-cab"))).y - caixa.y, 1, "cabeçalho dentro da borda");
    for (const [i, causa] of ORDEM.slice(0, 4).entries()) {
      const l = await medida(linha(page, causa));
      perto(l.height, 45, `linha ${causa} h`);
      perto(l.y - caixa.y, 29 + 45 * i, `linha ${causa} y relativo`);
    }
    const pe = await medida(page.locator(".dc-pe"));
    perto(pe.y - caixa.y, 209, "pé y relativo");
    perto(pe.height, 36, "pé h");

    // colunas da primeira linha: x relativo à caixa e largura (M-C5)
    const colunas: [string, number, number][] = [
      [".dc-nome", 19, 250],
      [".dc-custou", 289, 96],
      [".dc-parte", 405, 48],
      [".dc-tempo", 473, 442],
      [".dc-lic", 935, 226],
      [".dc-seta", 1184, 18],
    ];
    for (const [sel, x, w] of colunas) {
      const b = await medida(linha(page, "vaga").locator(sel));
      perto(b.x - caixa.x, x, `${sel} x relativo`);
      perto(b.width, w, `${sel} w`);
    }
    // a barra: 358 de trilho, 8 de altura (M-C6)
    const trilho = await medida(linha(page, "vaga").locator(".dc-barra"));
    perto(trilho.width, 358, "trilho w");
    perto(trilho.height, 8, "trilho h");
    expect(await sobraLateral(page)).toBe(0);

    // contraste de 4,5:1 nos textos, medido no tema claro
    const fundo = await page.locator(".desempenho-caixa").first().evaluate((e) => getComputedStyle(e).backgroundColor);
    for (const sel of [".dc-cab", ".dc-nome small", ".dc-pe > span", ".dc-n", ".dc-parte"]) {
      expect(contraste(await corDe(page.locator(sel)), fundo), sel).toBeGreaterThanOrEqual(4.5);
    }
    expect(contraste(await corDe(linha(page, "vaga").locator(".dc-nome b")), fundo)).toBeGreaterThanOrEqual(4.5);
  });
});

test.describe("PG- 1272 × 649: posições absolutas (depende da folha 2)", () => {
  test.use({ deviceScaleFactor: 1.5, viewport: { width: 1272, height: 649 } });

  test("PG-1: a caixa fica em y 314, o cabeçalho e as linhas nos y do anexo, o rodapé em y 600 e a página não rola", async ({ page, start }) => {
    const app = await start();
    await servir(page, RESPOSTA);
    await page.goto(app.url("/desempenho?visao=causas"));
    await olha(item(page, "vaga")).toBeVisible();
    const caixa = await medida(page.locator(".desempenho-caixa"));
    perto(caixa.x, 24, "caixa x");
    perto(caixa.y, 314, "caixa y");
    perto((await medida(page.locator(".dc-cab"))).y, 315, "cabeçalho y");
    for (const [i, causa] of ORDEM.slice(0, 4).entries()) perto((await medida(linha(page, causa))).y, 343 + 45 * i, `linha ${causa} y`);
    perto((await medida(page.locator(".dc-pe"))).y, 523, "pé y");
    const rodape = await medida(page.locator("footer"));
    perto(rodape.y, 600, "rodapé y");
    perto(rodape.height, 49, "rodapé h");
    expect(await rolagem(page)).toBeLessThanOrEqual(1);
  });
});

test("AC-2: cada causa mostra custo, parte, lição de pior leitura; sem lição diz; a traço fica por último", async ({ page, start }) => {
  const app = await start();
  await servir(page, RESPOSTA);
  await page.goto(app.url("/desempenho?visao=causas"));
  await olha(page.locator("[data-causa]")).toHaveCount(4);
  await page.getByTestId("causas-todas").click();
  await olha(page.locator("[data-causa]")).toHaveCount(9);
  expect(await page.locator("[data-causa]").evaluateAll((es) => es.map((e) => e.getAttribute("data-causa")))).toEqual(ORDEM);

  // (causa, custo, parte, lição): contas no contrato, "Contas dos testes"
  const esperado: [string, string, string, string][] = [
    ["vaga", "2 h 4 min", "27%", "voltou em 2 de 9"],
    ["preparo", "1 h 40 min", "22%", "voltou em 2 de 14"],
    ["escopo", "1 h", "13%", "voltou em 1 de 6"],
    ["testes", "58 min", "13%", "não voltou"],
    ["codigo", "49 min", "11%", "não voltou"],
    ["parada", "38 min", "8%", "voltou em 2 de 10"],
    ["juiz", "6 min", "1%", "cedo para dizer"],
    ["ferramenta", "3 min", "1%", "sem lição"],
    ["nada", "15 min", "3%", "—"],
  ];
  for (const [causa, custo, parte, licao] of esperado) {
    await olha(item(page, causa).locator(".dc-custou")).toHaveText(custo);
    await olha(item(page, causa).locator(".dc-parte")).toHaveText(parte);
    await olha(item(page, causa).locator(".dc-lic")).toHaveText(licao);
  }
  await olha(item(page, "vaga").locator(".dc-nome b")).toHaveText("Esperou vaga ou memória");
  await olha(item(page, "vaga").locator(".dc-nome small")).toHaveText("A máquina estava cheia.");
  await olha(item(page, "nada").locator(".dc-nome b")).toHaveText("Sem explicação");
  await olha(item(page, "nada").locator(".dc-nome small")).toHaveText("Minutos sem registro.");
  await olha(item(page, "vaga").locator(".dc-lic .dc-selo")).toHaveAttribute("data-leitura", "voltou");
  await olha(item(page, "juiz").locator(".dc-lic .dc-selo")).toHaveAttribute("data-leitura", "cedo");
});

test("AC-3: abrir a linha lista as tarefas com link e minutos; a soma é o custo; uma aberta por vez", async ({ page, start }) => {
  const app = await start();
  await servir(page, RESPOSTA);
  await page.goto(app.url("/desempenho?visao=causas&periodo=mes"));
  await olha(item(page, "vaga")).toBeVisible();

  await linha(page, "vaga").locator(".dc-nome").click();
  await olha(lista(page, "vaga")).toHaveCount(3);
  // 78 + 34 + 12 = 124, o custo da causa
  await olha(lista(page, "vaga").locator("span")).toHaveText(["1 h 18 min", "34 min", "12 min"]);
  await olha(item(page, "vaga").locator(".dc-custou")).toHaveText("2 h 4 min");
  const primeiro = lista(page, "vaga").first().locator("a");
  await olha(primeiro).toHaveText("312 · Trocar o texto do botão de compra");
  await olha(primeiro).toHaveAttribute("href", /[?&]tarefa=312(&|$)/);
  expect(await primeiro.getAttribute("href")).not.toContain("visao=");
  await olha(seta(page, "vaga")).toHaveAttribute("aria-expanded", "true");
  await olha(seta(page, "vaga")).toHaveAccessibleName("Fechar tarefas de Esperou vaga ou memória");

  // uma aberta por vez
  await linha(page, "preparo").locator(".dc-nome").click();
  await olha(lista(page, "vaga")).toHaveCount(0);
  await olha(lista(page, "preparo")).toHaveCount(2);
  await olha(seta(page, "vaga")).toHaveAttribute("aria-expanded", "false");

  // a seta é o botão: clicar nela fecha a mesma linha, uma vez só
  await seta(page, "preparo").click();
  await olha(lista(page, "preparo")).toHaveCount(0);
});

test("AC-4: as barras partem de zero, na mesma escala (a da primeira causa), e o cabeçalho diz a escala", async ({ page, start }) => {
  const app = await start();
  await servir(page, RESPOSTA);
  await page.goto(app.url("/desempenho?visao=causas"));
  await page.getByTestId("causas-todas").click();
  await olha(page.locator("[data-causa]")).toHaveCount(9);

  const pista = await medida(linha(page, "vaga").locator(".dc-barra"));
  // minutos sobre 124 (a primeira causa): 124, 100, 60, 58, 49, 38, 6, 3, 15
  const minutos: [string, number][] = [["vaga", 124], ["preparo", 100], ["escopo", 60], ["testes", 58], ["codigo", 49], ["parada", 38], ["juiz", 6], ["ferramenta", 3], ["nada", 15]];
  for (const [causa, min] of minutos) {
    const trilho = await medida(item(page, causa).locator(".dc-barra"));
    const preench = await medida(item(page, causa).locator(".dc-barra > i"));
    perto(preench.x, trilho.x, `${causa} parte do zero`, 0.5);
    expect(Math.abs(preench.width / trilho.width - min / 124), causa).toBeLessThan(0.01);
    perto(trilho.x, pista.x, `${causa} mesma escala (x)`, 0.5);
    perto(trilho.width, pista.width, `${causa} mesma escala (w)`, 0.5);
  }
  await olha(page.locator(".dc-cab .dc-escala span")).toHaveText(["0", "2 h 4 min"]);
});

test("AC-5: Ver todas mostra as nove linhas, com Sem explicação por último, e Ver menos volta a quatro", async ({ page, start }) => {
  const app = await start();
  await servir(page, RESPOSTA);
  await page.goto(app.url("/desempenho?visao=causas"));
  await olha(page.locator("[data-causa]")).toHaveCount(4);
  await olha(page.getByTestId("causas-todas")).toHaveText("Ver todas (9)");
  await page.getByTestId("causas-todas").click();
  await olha(page.locator("[data-causa]")).toHaveCount(9);
  await olha(page.getByTestId("causas-todas")).toHaveText("Ver menos");
  expect(await page.locator("[data-causa]").last().getAttribute("data-causa")).toBe("nada");
  await page.getByTestId("causas-todas").click();
  await olha(page.locator("[data-causa]")).toHaveCount(4);
});

test.describe("984 × 662 e 390 × 844: medidas relativas à caixa", () => {
  test("AC-6: 984 e 390: as medidas do anexo D, sem rolagem lateral, e o cabeçalho some a 390", async ({ page, start }) => {
    const app = await start();
    await servir(page, RESPOSTA);

    await page.setViewportSize({ width: 984, height: 662 });
    await page.goto(app.url("/desempenho?visao=causas"));
    await olha(item(page, "vaga")).toBeVisible();
    const c = await medida(page.locator(".desempenho-caixa"));
    perto(c.width, 936, "984 caixa w");
    perto(c.height, 255, "984 caixa h");
    perto((await medida(page.locator(".dc-cab"))).height, 28, "984 cabeçalho h");
    perto((await medida(linha(page, "vaga"))).height, 45, "984 linha h");
    perto((await medida(page.locator(".dc-pe"))).height, 45, "984 pé h");
    const colunas984: [string, number, number][] = [
      [".dc-nome", 19, 220],
      [".dc-custou", 253, 84],
      [".dc-parte", 351, 40],
      [".dc-tempo", 405, 304],
      [".dc-lic", 723, 160],
      [".dc-seta", 898, 18],
    ];
    for (const [sel, x, w] of colunas984) {
      const b = await medida(linha(page, "vaga").locator(sel));
      perto(b.x - c.x, x, `984 ${sel} x relativo`);
      perto(b.width, w, `984 ${sel} w`);
    }
    expect(await sobraLateral(page)).toBe(0);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(app.url("/desempenho?visao=causas"));
    await olha(item(page, "vaga")).toBeVisible();
    const c390 = await medida(page.locator(".desempenho-caixa"));
    perto(c390.width, 358, "390 caixa w");
    perto(c390.height, 543, "390 caixa h");
    await olha(page.locator(".dc-cab")).toBeHidden();
    perto((await medida(linha(page, "vaga"))).height, 109, "390 linha h");
    perto((await medida(page.locator(".dc-pe"))).height, 105, "390 pé h");
    // terceira linha: a lição 15 px dentro da caixa à esquerda, a parte 15 px antes da borda direita
    const lic = await medida(linha(page, "vaga").locator(".dc-lic"));
    perto(lic.x - c390.x, 15, "390 lição x relativo");
    const parte = await medida(linha(page, "vaga").locator(".dc-parte"));
    perto(parte.x + parte.width - c390.x, c390.width - 15, "390 parte borda relativa");
    await olha(page.locator(".dc-pe .dc-cel")).toHaveText("Barras de 0 a 2 h 4 min.");
    expect(await sobraLateral(page)).toBe(0);
  });
});

test("AC-7: a caixa tem 246 px nos três idiomas e os cabeçalhos mudam", async ({ page, start, context }) => {
  const app = await start();
  await servir(page, RESPOSTA);
  await page.setViewportSize({ width: 1272, height: 649 });
  for (const [idioma, titulo] of [
    ["pt", "Por que demorou"],
    ["es", "Por qué tardó"],
    ["en", "Why it took long"],
  ] as const) {
    await context.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
    await page.goto(app.url("/desempenho?visao=causas"));
    await olha(item(page, "vaga")).toBeVisible();
    await olha(page.locator(".desempenho-caixa h2")).toHaveText(titulo);
    perto((await medida(page.locator(".desempenho-caixa"))).height, 246, `${idioma} caixa h`);
  }
  await context.addCookies([{ name: "obs-idioma-escolhido", value: "en", url: app.origin }]);
  await page.goto(app.url("/desempenho?visao=causas"));
  await olha(page.locator(".dc-cab")).toContainText("Cost");
  await olha(page.locator(".dc-cab")).toContainText("Cause");
  await context.addCookies([{ name: "obs-idioma-escolhido", value: "es", url: app.origin }]);
  await page.goto(app.url("/desempenho?visao=causas"));
  await olha(page.locator(".dc-cab")).toContainText("Costó");
});

test("AC-8: causas com o mesmo tempo seguem a ordem recebida; a visão não reordena", async ({ page, start }) => {
  const app = await start();
  // parada (49) vem antes de codigo (49), como a resposta manda
  const corpo: DesempenhoAprendeu = {
    ...RESPOSTA,
    causas: [{ ...CAUSAS[5]!, minutos: 49, parte: 49 / 453 }, { ...CAUSAS[4]!, minutos: 49, parte: 49 / 453 }, CAUSAS[6]!],
  };
  await servir(page, corpo);
  await page.goto(app.url("/desempenho?visao=causas"));
  await olha(item(page, "parada")).toBeVisible();
  expect(await page.locator("[data-causa]").evaluateAll((es) => es.map((e) => e.getAttribute("data-causa")))).toEqual(["parada", "codigo", "juiz", "nada"]);
  await olha(item(page, "parada").locator(".dc-custou")).toHaveText("49 min");
});

test("AC-9: Esc fecha a causa aberta e devolve o foco; só Sem explicação dá uma linha sem vazio; sem causa, o vazio de hoje", async ({ page, start }) => {
  const app = await start();
  await servir(page, RESPOSTA);
  await page.goto(app.url("/desempenho?visao=causas"));
  await linha(page, "vaga").locator(".dc-nome").click();
  await olha(lista(page, "vaga")).toHaveCount(3);
  await lista(page, "vaga").first().locator("a").focus();
  await page.keyboard.press("Escape");
  await olha(lista(page, "vaga")).toHaveCount(0);
  await olha(seta(page, "vaga")).toBeFocused();

  // só "Sem explicação": uma linha, sem lição (traço), sem vazio
  await servir(page, { ...RESPOSTA, causas: [] });
  await page.goto(app.url("/desempenho?visao=causas"));
  await olha(page.locator("[data-causa]")).toHaveCount(1);
  await olha(item(page, "nada").locator(".dc-custou")).toHaveText("15 min");
  await olha(item(page, "nada").locator(".dc-lic")).toHaveText("—");
  await olha(page.locator(".desempenho-vazio")).toHaveCount(0);

  // sem causa nenhuma: o vazio de hoje
  await servir(page, VAZIA);
  await page.goto(app.url("/desempenho?visao=causas"));
  await olha(page.locator(".desempenho-vazio")).toHaveText("Nada passou do previsto.Quando passar, a causa aparece aqui com os minutos.");
  await olha(page.locator("[data-causa]")).toHaveCount(0);
});

test.describe("PG- posições e faixa (depende da folha 2)", () => {
  test("PG-2: 984 e 390: a caixa e o rodapé com os vãos do anexo", async ({ page, start }) => {
    const app = await start();
    await servir(page, RESPOSTA);
    await page.setViewportSize({ width: 984, height: 662 });
    await page.goto(app.url("/desempenho?visao=causas"));
    await olha(item(page, "vaga")).toBeVisible();
    const c = await medida(page.locator(".desempenho-caixa"));
    perto(c.x, 24, "984 caixa x");
    const trilho = await medida(page.locator(".desempenho-trilho"));
    perto(c.y - (trilho.y + trilho.height), 8, "984 vão após o trilho"); // 420 − (368 + 44)
    perto(c.height, 255, "984 caixa h");
    perto((await medida(page.locator("footer"))).y - (c.y + c.height), 14, "984 vão antes do rodapé"); // 689 − (420 + 255)

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(app.url("/desempenho?visao=causas"));
    await olha(item(page, "vaga")).toBeVisible();
    const c390 = await medida(page.locator(".desempenho-caixa"));
    perto(c390.x, 16, "390 caixa x");
    const trilho390 = await medida(page.locator(".desempenho-trilho"));
    perto(trilho390.height, 82, "390 trilho h"); // Ponto de partida, B-8: quatro botões em duas linhas
    perto(c390.y - (trilho390.y + trilho390.height), 10, "390 vão após o trilho"); // 720 − (666 + 44)
    perto(c390.height, 543, "390 caixa h");
    perto((await medida(page.locator("footer"))).height, 133, "390 rodapé h");
  });

  test("PG-3: a faixa abre Causas com a primeira causa aberta e focada", async ({ page, start }) => {
    const app = await start();
    await servir(page, RESPOSTA);
    await page.goto(app.url("/desempenho"));
    await page.getByTestId("pesa-causa").click();
    await olha(page).toHaveURL(/visao=causas/);
    await olha(seta(page, "vaga")).toHaveAttribute("aria-expanded", "true");
    await olha(seta(page, "vaga")).toBeFocused();
    await olha(lista(page, "vaga")).toHaveCount(3);
  });
});
