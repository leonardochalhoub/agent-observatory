// F19 finops-barras: por modelo e por projeto em barras (5 maiores, "Outros", "Ver todos").
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openFinops, test } from "./app";

const MODELOS: [string, number | null, number][] = [["claude-haiku-5-5", 50, 0], ["claude-sonnet-5-5", 400, 0], ["claude-opus-5-5", 300, 3], ["gpt-6.3-astra", 100, 0], ["claude-opus-5-6", 80, 0], ["claude-sonnet-5-6", 40, 0], ["claude-opus-5", 30, 0], ["modelo-sem-preco", null, 0]];
const TOTAL = 1000;
const LONGO = "um-repositorio-de-nome-comprido-que-nao-cabe-no-card-de-jeito-nenhum-mesmo-numa-janela-larga";

/** Troca as quebras por valores fixos que somam US$ 1.000,00; `muda` ajusta o corpo de cada caso. */
async function com(page: Page, muda: (body: any) => void = () => {}) {
  await page.route(/\/api\/finops\?/, async (route) => {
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
  await expect(page.getByTestId("finops-tabela-model").locator("details > summary")).toHaveText("Ver como tabela");
  // o projeto tem o mesmo rótulo do filtro: nunca "Todos" (a opção sem filtro) nem vazio; e o nome é o mesmo na tabela
  const projetos = page.getByTestId("finops-tabela-project");
  expect((await barras(page, "finops-tabela-project")).map((x) => x.texto.split(" ≈")[0])).toEqual(["Todos (projeto)", "(sem nome)"]);
  await projetos.locator("details > summary").click();
  await expect(projetos.locator("tbody th")).toHaveText(["Todos (projeto)", "(sem nome)"]);
});

test("BA-5: Ver todos abre a tabela inteira, do maior custo para o menor, e cada número tem a fonte", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  const card = page.getByTestId("finops-tabela-project");
  const todos = card.locator("details");
  await expect(todos).toHaveCount(1);
  await expect(todos).not.toHaveAttribute("open", "");
  await expect(todos.locator("> summary")).toHaveText("Ver todos (41)");
  await expect(card.locator("li[data-barra]")).toHaveCount(6);
  await expect(card.locator("li[data-barra]").last()).toContainText("Outros (36)");
  await expect(card.locator("li[data-barra]").last().getByTitle("soma de 36 projetos; veja cada um em Ver todos")).toBeVisible();
  await expect(card.locator("li[data-barra]").first().locator("button[data-metric]")).toHaveCount(1);
  await todos.locator("> summary").click();
  await expect(todos.locator("tbody tr")).toHaveCount(41);
  await expect(todos.locator("tbody th").first()).toHaveText("projeto-00");
  await expect(todos.locator("thead th")).toHaveText(["Projeto", "Equivalente em API", "Total de tokens"]);
  await expect(todos.locator("tbody td button[data-metric]")).toHaveCount(82);
  // aberta, a tabela rola dentro do card: a página não vira uma lista de 41 linhas
  expect((await todos.boundingBox())!.height, "altura do bloco aberto").toBeLessThanOrEqual(380);
});

test("BA-6: Por agente abre com 10 linhas, do mais caro ao mais barato, e o recolhido segue a mesma ordem", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  const { byAgent } = await app.json("/api/finops?period=mes");
  const custo = byAgent.map((a: any) => a.metric.nanoUsd ?? -1);
  expect(custo.length).toBeGreaterThan(10);
  expect(custo).toEqual([...custo].sort((a: number, b: number) => b - a));
  const card = page.getByTestId("finops-tabela-agent");
  await expect(card.locator("table").first().locator("tbody th")).toHaveText(byAgent.slice(0, 10).map((a: any) => a.name));
});

test("BA-7: a 1248 e a 984 modelo e projeto ficam lado a lado, com a mesma altura; a 390, um embaixo do outro; nada sai do card nem rola na horizontal", async ({ browser, start }) => {
  const app = await start();
  for (const [w, h] of [[1248, 790], [984, 662], [390, 844]] as const) {
    const context = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await context.newPage();
    // um nome de projeto maior que o card: corta com reticências, e o nome inteiro fica no title
    await com(page, (b) => { b.byProject[1].key = LONGO; b.byProject[1].metric = { ...b.byProject[1].metric, nanoUsd: 500e9, missing: 12 }; });
    await openFinops(page, app);
    const [m, p] = await Promise.all([page.getByTestId("finops-tabela-model").boundingBox(), page.getByTestId("finops-tabela-project").boundingBox()]);
    if (w >= 900) {
      expect(Math.abs(m!.y - p!.y), `${w}: mesmo topo`).toBeLessThanOrEqual(1);
      expect(Math.abs(m!.height - p!.height), `${w}: mesma altura`).toBeLessThanOrEqual(1);
      expect(p!.x, `${w}: ao lado`).toBeGreaterThan(m!.x + m!.width);
    } else expect(p!.y, `${w}: embaixo`).toBeGreaterThanOrEqual(m!.y + m!.height + 8);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}: largura`).toBe(true);
    const fora = await page.locator("li[data-barra]").evaluateAll((l) => l.filter((li) => [...li.querySelectorAll<HTMLElement>("*")].some((e) => e.getBoundingClientRect().right > li.getBoundingClientRect().right + 0.5)).length);
    expect(fora, `${w}: item fora do card`).toBe(0);
    const longo = page.getByTestId("finops-tabela-project").getByTitle(LONGO);
    await expect(longo).toBeVisible();
    expect((await longo.boundingBox())!.width, `${w}: sobra lugar para ler o nome`).toBeGreaterThanOrEqual(80);
    expect((await longo.boundingBox())!.height, `${w}: o nome fica numa linha`).toBeLessThanOrEqual(24);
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
    await expect(page.getByTestId(id).locator("li[data-barra], details")).toHaveCount(0);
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
        await page.getByTestId(bloco).locator("details > summary").click();
        const { violations } = await new AxeBuilder({ page }).include(`[data-testid="${bloco}"]`).withRules(["color-contrast", "scrollable-region-focusable", "list"]).analyze();
        expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html}`)), `${scheme} ${w} ${bloco}`).toEqual([]);
        const piso = w === 390 ? 44 : 24;
        const pequenos = await page.evaluate(([b, min]) => [...document.querySelectorAll(`[data-testid="${b}"] :is(button:not(.num), summary)`)].map((e) => e.getBoundingClientRect()).filter((r) => r.height < (min as number) - 0.5).length, [bloco, piso] as const);
        expect(pequenos, `${scheme} ${w} ${bloco}: alvos`).toBe(0);
      }
      await context.close();
    }
});
