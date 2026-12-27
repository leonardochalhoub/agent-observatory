// F64 folha tarefa-cabe: a página da tarefa cabe numa janela de 1272 × 649 com zoom de 150%, com o rodapé. A conta é a de src/lib/tarefa-cabe.ts.
import type { Page } from "@playwright/test";
import { expect, node, test } from "./app";
import { abreTarefa, arvore, ESTADOS, grupo } from "./imagem";

// a tela do dono: 1272 × 649 com zoom de 150%
test.use({ viewport: { width: 1272, height: 649 }, deviceScaleFactor: 1.5 });

const TITULO = "Canteiro novo";
const RESUMO = "Pedido do dono: arrume a página e mostre o resto.";

/** Uma tarefa com um supervisor, como a imagem da tela do dono. */
const abreUm = async (page: Page, start: any, over: Record<string, unknown> = {}) => {
  await arvore(page, 5);
  const app = await start();
  await abreTarefa(page, app, [grupo(1, app.runId("tree-main"), { titulo: TITULO, estado: "working", estadoAgente: ESTADOS[7] })], over);
  await expect(node(page, "tree-main")).toBeVisible();
};
const caixa = async (page: Page) => (await page.getByTestId("graph").boundingBox())!;
const fimDaCaixa = async (page: Page) => { const g = await caixa(page); return g.y + g.height; };

test("CB-1: a 1272 × 649 com zoom de 150%, a página da tarefa não rola e o rodapé fica inteiro no fim da janela", async ({ page, start }) => {
  await abreUm(page, start);
  expect(await page.evaluate(() => window.innerWidth - document.documentElement.clientWidth), "sem barra de rolagem").toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight), "sem rolagem").toBe(true);
  const rodape = (await page.getByTestId("rodape").boundingBox())!;
  expect(rodape.y + rodape.height, "rodapé no fim da janela").toBeLessThanOrEqual(649.5);
  expect(await fimDaCaixa(page), "a caixa acaba antes do rodapé").toBeLessThanOrEqual(rodape.y + 0.5);
  // as abas na linha do título não empurram a caixa
  // 161: até 700 px de altura a linha dos números e do seletor tem 28 px (eram 40, caixa em 173)
  expect(Math.abs((await caixa(page)).y - 161), "topo da caixa").toBeLessThanOrEqual(0.5);
});

test("CB-2: a caixa vai até 17 px do fim da janela (1 da borda e 16 da margem); sem rodapé, sobe até lá", async ({ page, start }) => {
  await abreUm(page, start);
  await page.getByTestId("rodape").evaluate((e) => ((e as HTMLElement).style.display = "none"));
  await expect.poll(() => fimDaCaixa(page)).toBeGreaterThanOrEqual(631);
  expect(await fimDaCaixa(page)).toBeLessThanOrEqual(632);
});

test("CB-3: a 1272 × 649 a legenda diz o lugar que a conta deu; na barra, fica dentro da barra da arquitetura", async ({ page, start }) => {
  await abreUm(page, start);
  const legenda = page.getByTestId("graph-legend");
  const lugar = await legenda.getAttribute("data-lugar");
  expect(lugar, "nesta janela a legenda não fica fora").not.toBe("fora");
  if (lugar === "barra") {
    const barra = (await page.locator(".graph-bar").boundingBox())!;
    const l = (await legenda.boundingBox())!;
    expect(l.y >= barra.y - 1 && l.y + l.height <= barra.y + barra.height + 1, "dentro da barra").toBe(true);
  }
});

for (const idioma of ["pt", "es"] as const)
  test(`CB-3 (${idioma}): a legenda na barra não encosta em botão nenhum, e Baixar imagem recebe o clique`, async ({ page, context, start }) => {
    await arvore(page, 5);
    const app = await start();
    await context.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: new URL("/", app.url("/")).href }]);
    await abreTarefa(page, app, [grupo(1, app.runId("tree-main"), { titulo: TITULO, estado: "working", estadoAgente: ESTADOS[7] })], {});
    await expect(node(page, "tree-main")).toBeVisible();
    const legenda = page.getByTestId("graph-legend");
    await expect(legenda).toHaveAttribute("data-lugar", /barra|pe/);
    const l = (await legenda.boundingBox())!;
    for (const botao of await page.locator(".graph-bar button").all()) {
      const b = await botao.boundingBox();
      if (!b || l.y + l.height <= b.y || b.y + b.height <= l.y) continue;
      expect(Math.max(b.x - (l.x + l.width), l.x - (b.x + b.width)), "folga entre a legenda e o botão").toBeGreaterThanOrEqual(8);
    }
    await page.getByTestId("baixar-imagem").click({ trial: true, timeout: 3000 });
  });

test("CB-4: a 984 × 662 a legenda fica escondida e continua no DOM, para a imagem baixada", async ({ browser, start }) => {
  const context = await browser.newContext({ viewport: { width: 984, height: 662 } });
  const page = await context.newPage();
  await abreUm(page, start);
  const legenda = page.getByTestId("graph-legend");
  await expect(legenda).toBeVisible();
  await node(page, "tree-main").click();
  await expect(page.getByTestId("painel-agente")).toBeVisible();
  const mais = page.locator(".graph-bar .barra-mais");
  await expect(mais).toBeVisible();
  await mais.click();
  await expect(mais).toHaveAttribute("aria-expanded", "true");
  await expect(legenda).toBeHidden();
  expect(await page.locator('[data-testid="graph-legend"] > li').count(), "itens na legenda").toBeGreaterThan(0);
  await context.close();
});

test("CB-5: o painel do agente começa na linha dos números e termina junto com a caixa; quem rola é ele, nunca a página", async ({ page, start }) => {
  await abreUm(page, start);
  await node(page, "tree-main").click();
  const painel = page.getByTestId("painel-agente");
  await expect(painel).toBeVisible();
  const p = (await painel.boundingBox())!;
  const linha = (await page.locator(".tarefa-faixa-linha").boundingBox())!;
  expect(Math.abs(p.y - linha.y), "começa na linha dos números").toBeLessThanOrEqual(2);
  expect(Math.abs(p.y + p.height - (await fimDaCaixa(page))), "termina junto com a caixa").toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight), "a página não rola").toBe(true);
});

// bot de 32 letras e título de 70
const LONGOS = { bot: "bot-inventado-da-horta-do-bairro", titulo: "Canteiros novos da horta inventada com irrigação, adubo e placas novas" };

/** `abreTarefa` cobra o título curto: aqui a tarefa longa é aberta à parte. */
const abreLongo = async (page: Page, start: any) => {
  await arvore(page, 5);
  const app = await start();
  const despachos = [grupo(1, app.runId("tree-main"), { titulo: TITULO, estado: "working", estadoAgente: ESTADOS[7] })];
  const tarefa = {
    numero: 77, ...LONGOS, resumo: "", estado: "in_progress", criadaEm: "2026-12-22T12:00:00Z", atualizadaEm: "2026-12-22T15:00:00Z", despachos,
    execucoes: despachos[0]!.execucoes, total: despachos[0]!.total,
  };
  await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: { tarefa, despachos } }));
  await page.goto(app.url("/tarefas/77"));
  await expect(node(page, "tree-main")).toBeVisible();
};

/** As abas são o último filho da linha do título, ao lado da situação, e o título aparece inteiro, sem reticências. */
const abasNoTitulo = async (page: Page) => {
  expect(await page.locator(".tarefa-topo > :last-child").getAttribute("data-testid")).toBe("tarefa-trilho");
  const titulo = page.locator(".tarefa-topo h1");
  await expect(titulo).toHaveText(LONGOS.titulo);
  expect(await titulo.evaluate((e) => e.scrollHeight <= e.clientHeight && e.scrollWidth <= e.clientWidth && getComputedStyle(e).textOverflow !== "ellipsis"), "título inteiro").toBe(true);
  const trilho = (await page.getByTestId("tarefa-trilho").boundingBox())!;
  const t = (await titulo.boundingBox())!;
  expect(trilho.height, "trilho de 32 px").toBeCloseTo(32, 0);
  expect(trilho.x, "à direita do título").toBeGreaterThanOrEqual(t.x + t.width);
  expect(Math.abs(trilho.y + trilho.height / 2 - (t.y + t.height / 2)), "na linha do título").toBeLessThanOrEqual(1);
};

test("CB-5b: com bot e título compridos e o painel aberto, as abas ficam na linha do título e a página não rola", async ({ page, start }) => {
  expect([LONGOS.bot.length, LONGOS.titulo.length]).toEqual([32, 70]);
  await abreLongo(page, start);
  await node(page, "tree-main").click();
  await expect(page.getByTestId("painel-agente")).toBeVisible();
  await abasNoTitulo(page);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight), "a página não rola").toBe(true);
});

test("CB-5c: a 984 × 662, sem painel, o título quebra em 2 linhas e a página não rola", async ({ browser, start }) => {
  const context = await browser.newContext({ viewport: { width: 984, height: 662 } });
  const page = await context.newPage();
  await abreLongo(page, start);
  await abasNoTitulo(page);
  expect((await page.locator(".tarefa-topo h1").boundingBox())!.height, "2 linhas de 28").toBeCloseTo(56, 0);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight)).toBe(662);
  await context.close();
});

test("CB-6: o Resumo fica na aba Spec, que mostra o rótulo com o círculo tracejado quando não há spec", async ({ page, start }) => {
  await abreUm(page, start, { resumo: RESUMO });
  const trilho = page.getByTestId("tarefa-trilho");
  const arquitetura = trilho.getByRole("tab", { name: "Arquitetura" });
  const spec = trilho.getByRole("tab", { name: "Spec" });
  await expect(arquitetura).toHaveAttribute("aria-selected", "true");
  await expect(spec).toHaveAttribute("data-falta", "true");
  await spec.click();
  await expect(spec).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("tarefa-resumo")).toContainText("Pedido do dono");
});

test("CB-7: a 390 px o trilho ocupa a linha toda, com 44 px, e a página não rola de lado", async ({ browser, start }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await abreUm(page, start, { resumo: RESUMO });
  expect((await page.getByTestId("tarefa-trilho").boundingBox())!.height).toBeCloseTo(44, 0);
  const abas = page.getByTestId("tarefa-trilho").getByRole("tab");
  for (const escolhida of ["Arquitetura", "Spec"]) {
    await abas.filter({ hasText: escolhida }).click();
    const [a, b] = [(await abas.nth(0).boundingBox())!, (await abas.nth(1).boundingBox())!];
    expect(Math.abs(a.width - b.width), `metade para cada, com ${escolhida}`).toBeLessThanOrEqual(1);
    expect(Math.min(a.height, b.height), "alvo de 44 px (menos as bordas do trilho)").toBeGreaterThanOrEqual(42);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "sem rolagem lateral").toBe(true);
  await context.close();
});

test("CB-8: se algo acima da caixa muda de altura depois de montada, a caixa refaz a conta e a base continua no mesmo lugar", async ({ page, start }) => {
  await abreUm(page, start);
  const antes = await caixa(page);
  const fim = antes.y + antes.height;
  await page.addStyleTag({ content: ".tarefa-topo { padding-bottom: 30px !important; }" });
  await expect.poll(async () => (await caixa(page)).y).toBeGreaterThan(antes.y + 25);
  // o rodapé continua na tela: a base é a mesma de antes, e não a de sem rodapé
  await expect.poll(async () => Math.abs((await fimDaCaixa(page)) - fim)).toBeLessThanOrEqual(1);
});
