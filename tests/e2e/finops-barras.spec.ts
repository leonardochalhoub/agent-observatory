// F19 finops-barras: por modelo e por projeto em barras (5 maiores, "Outros", "Ver todos").
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openFinops, test } from "./app";

const MODELOS: [string, number | null, number][] = [["claude-haiku-5-5", 50, 0], ["claude-sonnet-5-5", 400, 0], ["claude-opus-5-5", 300, 3], ["gpt-6.3-astra", 100, 0], ["claude-opus-5-6", 80, 0], ["claude-sonnet-5-6", 40, 0], ["claude-opus-5", 30, 0], ["modelo-sem-preco", null, 0]];
const TOTAL = 1000;
const LONGO = "um-repositorio-de-nome-comprido-que-nao-cabe-no-card-de-jeito-nenhum-mesmo-numa-janela-larga";

/** Troca as quebras por valores fixos que somam US$ 1.000,00; `muda` ajusta o corpo de cada caso. */
async function com(page: Page, muda: (body: any) => void = () => {}) {
  await page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
    const body = await (await route.fetch()).json();
    const m = (usd: number | null, missing = 0) => ({ ...body.total, calls: 10, agents: 2, missing, nanoUsd: usd === null ? null : usd * 1e9 });
    body.total = m(TOTAL);
    body.byModel = MODELOS.map(([key, usd, missing]) => ({ key, metric: m(usd, missing) }));
    body.byProject = Array.from({ length: 41 }, (_, i) => ({ key: `projeto-${String(i).padStart(2, "0")}`, metric: m(i === 0 ? 600 : 10) }));
    muda(body);
    await route.fulfill({ json: body }).catch(() => {});
  });
}
const barras = (page: Page, id: string) =>
  page.getByTestId(id).locator("li[data-barra]").evaluateAll((l) =>
    l.map((li) => {
      const trilha = li.querySelector<HTMLElement>("[data-trilha]")!.getBoundingClientRect();
      const barra = li.querySelector<HTMLElement>("[data-trilha] > *")?.getBoundingClientRect();
      return { texto: (li as HTMLElement).innerText.replace(/\s+/g, " ").trim(), fatia: barra ? (barra.width / trilha.width) * 100 : 0, altura: trilha.height, esquerda: barra ? barra.left - trilha.left : 0 };
    }));

test("BA-3: por modelo mostra as 5 maiores em ordem, Outros com a soma, e barras proporcionais a partir de 0", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  const b = await barras(page, "finops-tabela-model");
  expect(b.map((x) => x.texto)).toEqual([
    "Sonnet 5.5 ≈ US$ 400,00 · 40%",
    "Opus 5.5 parcial ≈ US$ 300,00 · 30%",
    "gpt-6.3-astra ≈ US$ 100,00 · 10%",
    "Opus 5.6 ≈ US$ 80,00 · 8%",
    "Haiku 5.5 ≈ US$ 50,00 · 5%",
    "Outros (3) ≈ US$ 70,00 · 7%",
  ]);
  const esperado = [100, 75, 25, 20, 12.5, 17.5];
  b.forEach((x, i) => {
    expect(Math.abs(x.fatia - esperado[i]!), `${x.texto}: largura`).toBeLessThanOrEqual(1);
    expect(x.esquerda, "a barra começa no 0").toBeLessThanOrEqual(0.5);
    expect(Math.round(x.altura)).toBe(8);
  });
  const opus = page.getByTestId("finops-tabela-model").locator("li[data-barra]").nth(1);
  await expect(opus.getByTitle("falta o custo de 3 chamadas")).toBeVisible();
  await expect(opus.getByTitle("claude-opus-5-5")).toBeVisible();
});

test("BA-4: até 6 itens aparecem todos; o sem custo vai para o fim, com a trilha vazia", async ({ page, start }) => {
  const app = await start();
  await com(page, (b) => { b.byModel = b.byModel.filter((x: any) => ["claude-sonnet-5-5", "claude-opus-5-5", "modelo-sem-preco"].includes(x.key));
    b.projects = [...b.projects, "Todos"];
    b.byProject = [{ ...b.byProject[1], key: "" }, { ...b.byProject[0], key: "Todos" }];
  });
  await openFinops(page, app);
  const b = await barras(page, "finops-tabela-model");
  expect(b.map((x) => x.texto.split(" ≈")[0])).toEqual(["Sonnet 5.5", "Opus 5.5 parcial", "modelo-sem-preco custo não calculado"]);
  expect(b[2]!.fatia).toBe(0);
  await expect(page.getByTestId("finops-tabela-model")).not.toContainText("Outros");
  // tudo já está à vista: o botão diz o que ele acrescenta (os tokens), sem prometer mais itens
  await expect(page.getByTestId("finops-tabela-model").locator("button[aria-expanded]")).toHaveText("Ver como tabela");
  // o projeto tem o mesmo rótulo do filtro: nunca "Todos" (a opção sem filtro) nem vazio; e o nome é o mesmo na tabela
  const projetos = page.getByTestId("finops-tabela-project");
  expect((await barras(page, "finops-tabela-project")).map((x) => x.texto.split(" ≈")[0])).toEqual(["Todos (projeto)", "(sem nome)"]);
  // o botão abre a faixa embaixo dos três cartões (anexo G): a tabela inteira fica nela
  await projetos.locator("button[aria-expanded]").click();
  await expect(page.getByTestId("finops-faixa").locator("tbody th")).toHaveText(["Todos (projeto)", "(sem nome)"]);
});

test("BA-5: Ver todos abre a tabela inteira, do maior custo para o menor, e cada número tem a fonte", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  const card = page.getByTestId("finops-tabela-project");
  const botao = card.locator("button[aria-expanded]");
  await expect(botao).toHaveCount(1);
  await expect(botao).toHaveAttribute("aria-expanded", "false");
  await expect(botao).toHaveText("Ver todos (41)");
  await expect(card.locator("li[data-barra]")).toHaveCount(6);
  await expect(card.locator("li[data-barra]").last()).toContainText("Outros (36)");
  await expect(card.locator("li[data-barra]").last().getByTitle("soma de 36 projetos; veja cada um em Ver todos")).toBeVisible();
  await expect(card.locator("li[data-barra]").first().locator("button[data-metric]")).toHaveCount(1);
  await botao.click();
  const faixa = page.getByTestId("finops-faixa");
  await expect(faixa.locator("tbody tr")).toHaveCount(41);
  await expect(faixa.locator("tbody th").first()).toHaveText("projeto-00");
  await expect(faixa.locator("thead th")).toHaveText(["Projeto", "Equivalente em API", "Total de tokens"]);
  await expect(faixa.locator("tbody td button[data-metric]")).toHaveCount(82);
  // 41 linhas de 32 px = 1.312 px: a faixa é a lista inteira, numa coluna, sem rolagem por dentro (o limite de 380 px saiu com o <details>)
  expect(await faixa.evaluate((e) => e.scrollHeight - e.clientHeight), "rolagem por dentro da faixa").toBeLessThanOrEqual(0);
});

test("BA-7: a 1248 os três cards lado a lado com a mesma altura; a 984 o de factory ocupa a linha de baixo inteira; a 390 um embaixo do outro; o nome longo quebra em até seis linhas, sem reticências, e o valor fica na primeira linha do nome; nada sai do card nem rola na horizontal", async ({ browser, start }) => {
  const app = await start();
  for (const [w, h] of [[1248, 790], [984, 662], [390, 844]] as const) {
    const context = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await context.newPage();
    // um nome de projeto maior que o card: quebra em linhas e o nome inteiro fica no title; a factory é o terceiro cartão
    await com(page, (b) => {
      b.byProject[1].key = LONGO; b.byProject[1].metric = { ...b.byProject[1].metric, nanoUsd: 500e9, missing: 12 };
      b.byFactory = [{ key: "aurora", nome: "Aurora", metric: { ...b.total, calls: 10, agents: 2, missing: 0, nanoUsd: 400e9 } }, { key: "sem-factory", nome: "Sem factory", metric: { ...b.total, calls: 10, agents: 2, missing: 0, nanoUsd: 600e9 } }];
    });
    await openFinops(page, app);
    const [m, p, f] = await Promise.all(["finops-tabela-model", "finops-tabela-project", "finops-tabela-factory"].map((id) => page.getByTestId(id).boundingBox())) as any[];
    if (w >= 1200) {
      expect(Math.abs(m.y - p.y), `${w}: mesmo topo`).toBeLessThanOrEqual(1);
      expect(Math.abs(m.y - f.y), `${w}: mesmo topo do terceiro`).toBeLessThanOrEqual(1);
      expect(Math.abs(m.height - p.height), `${w}: mesma altura`).toBeLessThanOrEqual(1);
      expect(Math.abs(m.height - f.height), `${w}: mesma altura do terceiro`).toBeLessThanOrEqual(1);
      expect(f.x, `${w}: ao lado`).toBeGreaterThan(p.x + p.width);
    } else if (w >= 900) {
      expect(Math.abs(m.y - p.y), `${w}: mesmo topo`).toBeLessThanOrEqual(1);
      expect(f.y, `${w}: a linha de baixo`).toBeGreaterThanOrEqual(m.y + m.height + 8);
      expect(Math.abs(f.x - m.x), `${w}: começa na beirada`).toBeLessThanOrEqual(1);
      expect(Math.abs(f.width - (p.x + p.width - m.x)), `${w}: ocupa a linha inteira`).toBeLessThanOrEqual(2);
    } else {
      expect(p.y, `${w}: embaixo`).toBeGreaterThanOrEqual(m.y + m.height + 8);
      expect(f.y, `${w}: embaixo do de projeto`).toBeGreaterThanOrEqual(p.y + p.height + 8);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}: largura`).toBe(true);
    const fora = await page.locator("li[data-barra]").evaluateAll((l) => l.filter((li) => [...li.querySelectorAll<HTMLElement>("*")].some((e) => e.getBoundingClientRect().right > li.getBoundingClientRect().right + 0.5)).length);
    expect(fora, `${w}: item fora do card`).toBe(0);
    const longo = page.getByTestId("finops-tabela-project").getByTitle(LONGO);
    await expect(longo).toBeVisible();
    expect(await longo.evaluate((e) => getComputedStyle(e).textOverflow), `${w}: sem reticências`).not.toBe("ellipsis");
    expect((await longo.boundingBox())!.width, `${w}: sobra lugar para ler o nome`).toBeGreaterThanOrEqual(80);
    const altura = await longo.evaluate((e) => ({ h: e.getBoundingClientRect().height, fs: parseFloat(getComputedStyle(e).fontSize) }));
    // 92 letras não cabem em duas linhas num cartão de ~394 px: até seis linhas
    expect(altura.h, `${w}: o nome cabe em até seis linhas`).toBeLessThanOrEqual(6 * altura.fs * 1.6 + 2);
    // anexo B: o valor fica na primeira linha do nome, sem encolher
    const itens = page.getByTestId("finops-tabela-project").locator("li[data-barra]").filter({ hasText: LONGO });
    expect(await itens.count(), `${w}: o item do nome longo`).toBe(1);
    const [valor, nome] = [await itens.locator(".barras-valor").boundingBox(), await itens.getByTitle(LONGO).boundingBox()];
    expect(Math.abs(valor!.y - nome!.y), `${w}: o valor na primeira linha do nome`).toBeLessThanOrEqual(6);
    await context.close();
  }
});

test("BA-8: período sem execução diz isso em cada card, sem barra nem tabela vazia", async ({ page, start }) => {
  const app = await start();
  await com(page, (b) => {
    b.total = { ...b.total, calls: 0, agents: 0, nanoUsd: null, missing: 0 };
    b.byModel = []; b.byProject = []; b.byAgent = []; b.byAgentTotal = 0;
  });
  await openFinops(page, app);
  for (const id of ["finops-tabela-model", "finops-tabela-project"]) {
    await expect(page.getByTestId(id)).toContainText("Nenhuma execução neste período.");
    await expect(page.getByTestId(id).locator("li[data-barra], button[aria-expanded]")).toHaveCount(0);
  }
});

test("BA-9: contraste e alvos dos dois cards, abertos, nos dois temas", async ({ browser, start }) => {
  const app = await start();
  for (const scheme of ["light", "dark"] as const)
    for (const w of [1248, 390]) {
      const context = await browser.newContext({ colorScheme: scheme, viewport: { width: w, height: 790 } });
      const page = await context.newPage();
      await com(page);
      await openFinops(page, app);
      for (const bloco of ["finops-tabela-model", "finops-tabela-project"]) {
        await page.getByTestId(bloco).locator("button[aria-expanded]").click();
        const { violations } = await new AxeBuilder({ page }).include('[data-testid="finops-faixa"]').withRules(["color-contrast", "scrollable-region-focusable", "list"]).analyze();
        expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html}`)), `${scheme} ${w} ${bloco}`).toEqual([]);
        const piso = w === 390 ? 44 : 24;
        const pequenos = await page.evaluate(([min]) => [...document.querySelectorAll(`[data-testid="finops-faixa"] :is(button:not(.num), a)`)].map((e) => e.getBoundingClientRect()).filter((r) => r.height < (min as number) - 0.5).length, [piso] as const);
        expect(pequenos, `${scheme} ${w} ${bloco}: alvos`).toBe(0);
      }
      await context.close();
    }
});
