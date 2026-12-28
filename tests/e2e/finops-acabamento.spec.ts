// F68 finops-acabamento (A-9, A-10): o pé dos três cartões, "Sem factory", a barra mínima, o campo Factory e os nomes inteiros.
// Simula /api/finops (page.route). Dados inventados.
import type { Page } from "@playwright/test";
import { expect, openFinops, test } from "./app";

// o link da frase de "Sem factory" (anexo G): a frase é texto, o link é só "Ver de onde vem"
const LINK = "Ver de onde vem";
const CARTOES = ["finops-tabela-model", "finops-tabela-project", "finops-tabela-factory"] as const;

// conta: 1000 + 500 + 1 + 0 + 499 = 2000. A maior linha é Aurora (1000); Cedro é um milésimo dela (1 / 1000).
const FABRICAS: [string, string, number][] = [["aurora", "Aurora", 1000], ["basalto", "Escola Boreal Azul", 500], ["cedro", "Cedro", 1], ["delta", "Delta", 0], ["sem-factory", "Sem factory", 499]];
// conta: 8 projetos (5 barras e "Outros (3)", "Ver todos (8)"): 1300 + 7 x 100 = 2000
const PROJETOS = Array.from({ length: 8 }, (_, i) => [`projeto-${i + 1}`, i === 0 ? 1300 : 100] as const);
// conta: 1500 + 500 = 2000
const MODELOS = [["claude-sonnet-5-5", 1500], ["claude-haiku-5-5", 500]] as const;

const NOME130 = "Revisar o cadastro da Loja Aurora ".repeat(4).slice(0, 130); // 34 x 4 = 136, cortado em 130
const PROJETO45 = "projeto-boreal-".repeat(3); // 15 x 3 = 45
const op = (id: number, x: object = {}) => ({
  id, agente: `agente-${id}`, titulo: `Tarefa ${id}`, quando: new Date(Date.UTC(2026, 11, 10, 15, 0) - id * 60_000).toISOString(), factory: "aurora",
  projeto: "loja", papel: "worker", modelos: ["claude-haiku-5-5"], cobranca: "api", tokens: 1000, nanoUsd: 1e9, missing: 0, calls: 2, ...x,
});
// duas opções em cada filtro, para os sete campos aparecerem
const OPS = [
  op(1, { factory: "basalto", titulo: NOME130, projeto: PROJETO45 }),
  op(2, { factory: "basalto" }),
  op(3, { papel: "juiz", modelos: ["gpt-6.3-astra"], cobranca: "subscription" }),
];

async function com(page: Page) {
  await page.route(/\/api\/finops\?/, async (route) => {
    if (new URL(route.request().url()).searchParams.get("more") === "operacoes") return route.fulfill({ json: { rows: OPS } }).catch(() => {});
    const body = await (await route.fetch()).json();
    const m = (usd: number) => ({ ...body.total, calls: 10, agents: 2, missing: 0, nanoUsd: usd * 1e9 });
    body.total = m(2000);
    body.byModel = MODELOS.map(([key, usd]) => ({ key, metric: m(usd) }));
    body.byProject = PROJETOS.map(([key, usd]) => ({ key, metric: m(usd) }));
    body.byFactory = FABRICAS.map(([key, nome, usd]) => ({ key, nome, metric: m(usd) }));
    await route.fulfill({ json: body }).catch(() => {});
  });
}

/** O topo de cada botão do pé, na ordem dos cartões. */
const pes = (page: Page) => Promise.all(CARTOES.map(async (id) => (await page.getByTestId(id).locator("button[aria-expanded]").boundingBox())!.y));
const mesmaLinha = (ys: number[], oque: string) => expect(Math.max(...ys) - Math.min(...ys), `${oque}: ${ys.join(", ")}`).toBeLessThanOrEqual(1);

test("A-9: os três botões do pé na mesma altura (fechados e um aberto), Sem factory hachurada com a frase-link, e a barra mínima de 3 px", async ({ browser, start }) => {
  test.setTimeout(90_000);
  const app = await start();
  for (const [width, height, deviceScaleFactor] of [[1272, 649, 1.5], [1440, 900, 1]] as const) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor, colorScheme: "dark" });
    const page = await context.newPage();
    await com(page);
    await openFinops(page, app);
    mesmaLinha(await pes(page), `${width}, fechados`);
    // o respiro de hoje entre o título, a lista e o pé: 8 px. Com subgrid a sobra fica nas listas mais curtas; a mais comprida mede 8
    const respiros = await Promise.all(CARTOES.map((id) => page.getByTestId(id).evaluate((c) => {
      const b = (s: string) => c.querySelector(s)!.getBoundingClientRect();
      return { titulo: b("ul.barras").top - b("h2").bottom, pe: b("button[aria-expanded]").top - b("ul.barras").bottom };
    })));
    for (const x of respiros) expect(Math.abs(x.titulo - 8), `${width}: título e lista: ${x.titulo}`).toBeLessThanOrEqual(1);
    const pe = Math.min(...respiros.map((x) => x.pe));
    expect(Math.abs(pe - 8), `${width}: lista e pé: ${pe}`).toBeLessThanOrEqual(1);

    const card = page.getByTestId("finops-tabela-factory");
    const barras = await card.locator("li[data-barra]").evaluateAll((l) =>
      l.map((li) => {
        const b = li.querySelector<HTMLElement>("[data-trilha] > *")!;
        const s = getComputedStyle(b);
        return { largura: b.getBoundingClientRect().width, imagem: s.backgroundImage, cor: s.backgroundColor };
      }));
    expect(barras).toHaveLength(5);
    const [aurora, , cedro, delta, sem] = barras;
    // 1 / 1000 = 0,1%; o piso de 1% de um miolo de 363 px dá 3,6 px
    expect(cedro!.largura, `${width}: a barra de um milésimo`).toBeGreaterThanOrEqual(3);
    expect(delta!.largura, `${width}: quem não gastou não tem barra`).toBe(0);
    expect(aurora!.imagem, "as outras são lisas").toBe("none");
    expect(sem!.imagem, `${width}: hachurada`).toContain("repeating-linear-gradient");
    const cinza = await card.locator("li[data-barra] .barras-valor .muted").first().evaluate((e) => getComputedStyle(e).color);
    expect(sem!.imagem, "a hachura é cinza").toContain(cinza);
    expect([sem!.imagem, sem!.cor].join(" "), "não tem a cor das outras").not.toContain(aurora!.cor);

    const link = card.getByRole("link", { name: LINK });
    await expect(link).toHaveAttribute("href", "/factories/sem-factory");
    await expect(page.getByRole("link", { name: LINK }), "só no cartão por factory").toHaveCount(1);
    await expect(link).toHaveCSS("font-size", "12px");
    await expect(link).toHaveCSS("line-height", "16px");
    // a frase de Sem factory não tem sublinhado: só o link
    await expect(card.locator(".barras-nota")).toHaveCSS("text-decoration-line", "none");
    const ultima = card.locator("li[data-barra]").last();
    const [l, t] = [await link.boundingBox(), await ultima.locator("[data-trilha]").boundingBox()];
    expect(l!.y, "embaixo da barra").toBeGreaterThanOrEqual(t!.y + t!.height - 0.5);
    expect(l!.height, "área de toque").toBeGreaterThanOrEqual(24);

    await page.getByTestId("finops-tabela-model").locator("button[aria-expanded]").click();
    await expect(page.getByTestId("finops-faixa").locator("tbody tr").first()).toBeVisible();
    mesmaLinha(await pes(page), `${width}, um aberto`);
    await context.close();
  }
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await com(page);
  await openFinops(page, app);
  expect((await page.getByRole("link", { name: LINK }).boundingBox())!.height, "no celular").toBeGreaterThanOrEqual(44);
  await context.close();
});

test("A-10: o nome da factory e Mais recentes cabem no campo, os sete campos e Limpar filtros numa linha, e nome e projeto compridos aparecem inteiros", async ({ browser, start }) => {
  test.setTimeout(90_000);
  expect([NOME130.length, PROJETO45.length, "Escola Boreal Azul".length]).toEqual([130, 45, 18]);
  const app = await start();
  for (const [width, height, deviceScaleFactor] of [[1272, 649, 1.5], [984, 662, 1], [390, 844, 1]] as const) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor, colorScheme: "dark" });
    const page = await context.newPage();
    await com(page);
    await openFinops(page, app);
    const card = page.getByTestId("finops-operacoes");
    const linhas = card.locator("tbody tr");
    await expect(linhas).toHaveCount(3);
    await page.evaluate(() => document.fonts.ready);

    if (width === 1272) {
      const filtro = card.getByRole("combobox", { name: "Factory" });
      await filtro.selectOption({ label: "Escola Boreal Azul" });
      await expect(linhas).toHaveCount(2);
      // o texto desenhado contra a caixa menos a margem e a seta (37,5 px); scrollWidth de select não serve
      for (const [campo, texto] of [["Factory", "Escola Boreal Azul"], ["Ordem", "Mais recentes"]] as const) {
        const m = await card.getByRole("combobox", { name: campo }).evaluate((e: HTMLSelectElement) => {
          const s = getComputedStyle(e), c = document.createElement("canvas").getContext("2d")!;
          c.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
          const escolhido = e.selectedOptions[0]!.text;
          return { escolhido, texto: c.measureText(escolhido).width, lugar: e.getBoundingClientRect().width - 37.5 };
        });
        expect(m.escolhido).toBe(texto);
        expect(m.texto, `${campo}: "${texto}" pede ${m.texto} px e há ${m.lugar}`).toBeLessThanOrEqual(m.lugar);
      }
      const campos = await card.locator('.operacoes-campo :is(input, select)').evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top)));
      expect(campos).toHaveLength(7);
      mesmaLinha(campos, "os sete campos");
      const limpar = (await card.getByRole("button", { name: "Limpar filtros" }).boundingBox())!;
      const busca = (await card.getByPlaceholder("título ou projeto").boundingBox())!;
      expect(Math.abs(limpar.y + limpar.height / 2 - (busca.y + busca.height / 2)), "Limpar filtros na mesma linha").toBeLessThanOrEqual(2);
    }

    const longa = linhas.filter({ hasText: NOME130 });
    const nome = longa.getByRole("link");
    const projeto = width < 900 ? longa.locator(".detalhe").getByText(PROJETO45) : longa.locator("td.projeto > span");
    for (const [oque, alvo, inteiro] of [["nome", nome, NOME130], ["projeto", projeto, PROJETO45]] as const) {
      await expect(alvo).toContainText(inteiro);
      const m = await alvo.evaluate((e) => {
        const s = getComputedStyle(e), r = document.createRange();
        r.selectNodeContents(e);
        const b = e.getBoundingClientRect(), dono = e.closest(".card")!.getBoundingClientRect();
        const rs = [...r.getClientRects()];
        return { reticencias: s.textOverflow === "ellipsis", sobraX: e.scrollWidth - e.clientWidth, fora: Math.max(...rs.map((c) => c.right)) - Math.min(b.right, dono.right - 16), linhas: new Set(rs.map((c) => Math.round(c.top))).size };
      });
      expect(m.reticencias, `${width} ${oque}: sem reticências`).toBe(false);
      expect(m.sobraX, `${width} ${oque}: nada escondido`).toBeLessThanOrEqual(0);
      expect(m.fora, `${width} ${oque}: o texto fica na caixa`).toBeLessThanOrEqual(0.5);
      if (oque === "nome") expect(m.linhas, `${width}: quebra em outra linha`).toBeGreaterThan(1);
    }
    const valor = (await longa.getByRole("button", { name: /US\$/ }).boundingBox())!;
    const caixa = (await card.boundingBox())!;
    expect(valor.x + valor.width, `${width}: o valor não sai`).toBeLessThanOrEqual(caixa.x + caixa.width - 16);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: sem rolagem lateral`).toBe(true);
    if (width >= 900) {
      const curta = (await linhas.filter({ hasText: "Tarefa 2" }).boundingBox())!;
      expect(Math.abs(curta.height - 37), `${width}: a de nome curto, ${curta.height}`).toBeLessThanOrEqual(0.5);
    }
    await context.close();
  }
});
