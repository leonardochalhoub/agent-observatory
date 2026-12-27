// F26 caminho-no-topo: a faixa Factory › Tarefa › Execução › Trace, e as abas que levam o recorte junto.
// A resposta de /api/caminho é sintética, com a forma do contrato, menos no CM-6, que usa o servidor de verdade.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const TITULO = "Canteiro novo com um título comprido o bastante para não caber num passo do caminho";
const FACTORY = { tipo: "factory", nome: "Factory Horta do Bairro", href: "/factories/horta" };
const TAREFA = { tipo: "tarefa", nome: TITULO, href: "/tarefas/10" };
const EXECUCAO = { tipo: "execucao", nome: "de 21/12 às 21:10", href: "/?run=2" };
const TRACE = { tipo: "trace", nome: "Regador da manhã, o worker do canteiro de trás", href: "/traces/3" };
const ABAS = {
  tarefas: { href: "/tarefas?factory=horta", n: 13, por: "Factory Horta do Bairro" },
  execucoes: { href: "/execucoes?tarefa=10", n: 2, por: `Tarefa ${TITULO}` },
  traces: { href: "/traces?tarefa=10", n: 1199, por: `Tarefa ${TITULO}` },
};
type Corpo = { passos: unknown[]; abas: unknown };

/** Abre com /api/caminho trocado; `pedidos` guarda o alvo de cada busca. */
async function abre(browser: any, app: any, caminho: string, corpo: Corpo = { passos: [FACTORY, TAREFA], abas: ABAS }, { largura = 1248, altura = 790, tema = "dark" }: { largura?: number; altura?: number; tema?: "dark" | "light" } = {}) {
  const page: Page = await (await browser.newContext({ colorScheme: tema, viewport: { width: largura, height: altura } })).newPage();
  const pedidos: string[] = [];
  await page.route("**/api/caminho?*", (r) => {
    pedidos.push(new URL(r.request().url()).search.slice(1));
    return r.fulfill({ json: corpo });
  });
  await page.goto(app.url(caminho));
  return { page, pedidos };
}
const faixa = (page: Page) => page.getByRole("navigation", { name: "Caminho" });
const abas = (page: Page) => page.getByRole("navigation", { name: "Principal" }).getByRole("link");
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector("header.top")!.scrollWidth <= document.querySelector("header.top")!.clientWidth);

test("CM-1: a faixa mostra cada passo com o seu link, e o atual sem link, em 36 px abaixo das abas", async ({ browser, start }) => {
  const app = await start();
  const { page, pedidos } = await abre(browser, app, "/traces/3", { passos: [FACTORY, TAREFA, EXECUCAO, TRACE], abas: ABAS });
  await expect(faixa(page)).toHaveCount(1);
  await expect(faixa(page).getByRole("listitem")).toHaveText(["Factory Horta do Bairro", `Tarefa ${TITULO}`, "Execução 2 de 21/12 às 21h10", `Trace ${TRACE.nome}`]);
  expect(await faixa(page).getByRole("listitem").getByRole("link").evaluateAll((l: Element[]) => l.map((a) => [a.getAttribute("href"), a.getAttribute("title")]))).toEqual([["/factories/horta", FACTORY.nome], ["/tarefas/10", TITULO], ["/?run=2", EXECUCAO.nome]]);
  const atual = faixa(page).locator('[aria-current="page"]');
  await expect(atual).toHaveCount(1);
  await expect(atual).toHaveText(TRACE.nome);
  expect(await atual.evaluate((e) => e.closest("a"))).toBeNull();
  const pedido = new URLSearchParams(pedidos[0]);
  expect(pedido.size).toBe(2);
  expect(pedido.get("trace")).toBe("3");
  expect(pedido.get("periodo")).toBe("semana");
  const m = await page.evaluate(() => {
    // a faixa inteira (data-testid="faixa"): o caminho mora dentro dela desde a tarefa 243
    const [f, t] = [document.querySelector('[data-testid="faixa"]')!.getBoundingClientRect(), document.querySelector("header.top")!.getBoundingClientRect()];
    return { alto: Math.round(f.height), junto: Math.round(f.top - t.bottom), letra: getComputedStyle(document.querySelector('nav[aria-label="Caminho"] li a')!).fontSize, passos: [...document.querySelectorAll<HTMLElement>('nav[aria-label="Caminho"] li a')].map((a) => a.clientWidth) };
  });
  // 40 px: a faixa de 40 px (A-1 da tarefa 243); "junto" 0 = encostada na barra do topo
  expect(m).toMatchObject({ alto: 40, junto: 0, letra: "13px" });
  // nome comprido de quem está acima cede com reticências (22 letras); o inteiro fica no title
  for (const largura of m.passos) expect(largura).toBeLessThanOrEqual(200);
  await faixa(page).getByRole("link", { name: TITULO }).click();
  await expect(page).toHaveURL(/\/tarefas\/10$/);
});

test("CM-2: na raiz de cada aba não há caminho nem número, e a tela não pede caminho nenhum", async ({ browser, start }) => {
  const app = await start();
  for (const rota of ["/", "/factories", "/tarefas", "/execucoes", "/traces", "/finops", "/ingestao", "/traces?tarefa=Regador%20novo"]) {
    const { page, pedidos } = await abre(browser, app, rota);
    await expect(page.locator("main")).toBeVisible();
    await page.waitForTimeout(300);
    await expect(faixa(page), rota).toHaveCount(0);
    // R-1 da tarefa 243: a faixa da factory existe em toda página; o caminho (passos) não
    await expect(page.getByTestId("faixa"), rota).toHaveCount(1);
    await expect(abas(page), rota).toHaveText(["Dashboard", "Factories", "Agile", "Tarefas", "Execuções", "Traces", "FinOps", "Tokenomics"]);
    expect(pedidos, rota).toEqual([]);
    await page.context().close();
  }
});

test("CM-3: dentro do caminho, Tarefas, Execuções e Traces levam à lista só do que é dele, com o número de linhas", async ({ browser, start }) => {
  const app = await start();
  const { page } = await abre(browser, app, "/tarefas/10");
  await expect(abas(page)).toHaveText(["Dashboard", "Factories", "Agile", "Tarefas 13", "Execuções 2", "Traces 1.199", "FinOps", "Tokenomics"]);
  expect(await abas(page).evaluateAll((l: Element[]) => l.map((a) => a.getAttribute("href")))).toEqual(["/", "/factories", "/agile", "/tarefas?factory=horta", "/execucoes?tarefa=10", "/traces?tarefa=10", "/finops", "/tokenomics"]);
  await expect(abas(page).nth(4)).toHaveAttribute("aria-label", `Execuções 2, só de Tarefa ${TITULO}`);
  await expect(abas(page).nth(3)).toHaveAttribute("aria-current", "page");
  // o ponto marca a aba recortada que não é a atual
  const pontos = await abas(page).evaluateAll((l: Element[]) => l.map((a) => { const e = getComputedStyle(a, "::before"); return e.content !== "none" && e.width === "6px"; }));
  expect(pontos).toEqual([false, false, false, true, true, true, false, false]); // Agile entra antes de Tarefas: as posições andam uma
  await abas(page).nth(5).click();
  await expect(page).toHaveURL(/\/traces\?tarefa=10$/);
  // na lista recortada, a tarefa continua com link e o passo atual é a lista
  await expect(faixa(page).getByRole("listitem")).toHaveText(["Factory Horta do Bairro", `Tarefa ${TITULO}`, "Traces"]);
  await expect(faixa(page).getByRole("link", { name: TITULO })).toHaveAttribute("href", "/tarefas/10");
  await expect(faixa(page).locator('[aria-current="page"]')).toHaveText("Traces");
});

test("CM-4: elo que o registro não tem vira texto, sem link", async ({ browser, start }) => {
  const app = await start();
  const sem = { tipo: "tarefa", nome: "Sem tarefa registrada", href: null };
  const { page } = await abre(browser, app, "/?run=9", { passos: [FACTORY, sem, { ...EXECUCAO, href: "/?run=9" }], abas: { ...ABAS, execucoes: { href: "/execucoes?factory=horta", n: 0, por: FACTORY.nome } } });
  await expect(faixa(page).getByRole("listitem")).toHaveText(["Factory Horta do Bairro", "Sem tarefa registrada", "Execução 9 de 21/12 às 21h10"]);
  expect(await faixa(page).getByRole("listitem").getByRole("link").evaluateAll((l: Element[]) => l.map((a) => a.getAttribute("href")))).toEqual(["/factories/horta"]);
  await expect(abas(page).nth(4)).toHaveText("Execuções 0");
});

test("CM-5: cabe na janela do dono e na menor, nos dois temas; no celular é uma linha com o passo de cima e o botão que abre o caminho todo", async ({ browser, start }) => {
  const app = await start();
  const tudo = { passos: [FACTORY, TAREFA, EXECUCAO, TRACE], abas: ABAS };
  for (const [largura, altura, tema] of [[1248, 790, "dark"], [984, 662, "light"]] as const) {
    const { page } = await abre(browser, app, "/traces/3", tudo, { largura, altura, tema });
    await expect(faixa(page).getByRole("listitem")).toHaveCount(4);
    expect(await semRolagem(page), `${largura}`).toBe(true);
    const medida = await page.evaluate(() => {
      const caminho = document.querySelector('nav[aria-label="Caminho"] ol')!.getBoundingClientRect();
      const faixa = document.querySelector('[data-testid="faixa"]')!.getBoundingClientRect();
      return { fim: caminho.right, janela: innerWidth, altura: faixa.height };
    });
    expect(medida.fim).toBeLessThanOrEqual(medida.janela);
    expect(medida.altura).toBeGreaterThanOrEqual(40);
    expect(medida.altura).toBeLessThanOrEqual(largura === 984 ? 45.5 : 40.5);
    const { violations } = await new AxeBuilder({ page }).include('nav[aria-label="Caminho"]').include("header.top").analyze();
    expect(violations.map((v) => v.id), tema).toEqual([]);
  }
  for (const largura of [390, 360]) {
    const { page } = await abre(browser, app, "/tarefas/10", tudo, { largura, altura: 800 });
    // o passo de cima sai da linha do celular: o "Voltar" da faixa leva a ele (NL-14 do numero-na-lista)
    const acima = page.getByRole("button", { name: "Voltar", exact: true });
    await expect(acima).toBeVisible();
    const botao = faixa(page).getByRole("button", { name: "Caminho" });
    await expect(botao).toHaveAttribute("aria-expanded", "false");
    await expect(faixa(page).getByRole("listitem")).toHaveCount(0);
    for (const alvo of [acima, botao]) expect((await alvo.boundingBox())!.height, `${largura}`).toBeGreaterThanOrEqual(44);
    expect((await faixa(page).boundingBox())!.height, `${largura}`).toBeLessThanOrEqual(46);
    expect(await semRolagem(page), `${largura}`).toBe(true);
    await botao.click();
    await expect(botao).toHaveAttribute("aria-expanded", "true");
    await expect(faixa(page).getByRole("listitem")).toHaveCount(4);
    for (const passo of await faixa(page).getByRole("listitem").all()) expect((await passo.boundingBox())!.height, `${largura}`).toBeGreaterThanOrEqual(44);
    expect(await semRolagem(page), `${largura} aberto`).toBe(true);
    const abasM = await page.evaluate(() => { const l = [...document.querySelectorAll<HTMLElement>("header.top nav a")]; return { linhas: new Set(l.map((a) => a.offsetTop)).size, cortada: l.some((a) => a.scrollWidth > a.clientWidth) }; });
    expect(abasM, `${largura}`).toEqual({ linhas: 2, cortada: false });
  }
});

test("CM-6: com o servidor de verdade, a execução aberta mostra o caminho dela, e o número de cada aba é o da lista", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("sup-main");
  await page.goto(app.url(`/?run=${id}`));
  await expect(faixa(page).getByRole("listitem")).toHaveText(["Sem factory", "Sem tarefa registrada", /^Execução \d+ (das|de) \d/]);
  await expect(faixa(page).getByRole("link", { name: "Sem factory" })).toHaveAttribute("href", "/factories/sem-factory");
  const [, , , tarefas, execucoes, traces] = await abas(page).all();
  const numero = async (aba: any) => Number((await aba.locator(".aba-n").textContent()).replace(/\D/g, ""));
  const q = async (aba: any) => (await aba.getAttribute("href")).split("?")[1];
  expect(await numero(tarefas)).toBe((await app.json(`/api/tarefas?${await q(tarefas)}`)).tarefas.length);
  // A lista em /execucoes abre em Semana quando o link não declara período.
  const queryExecucoes = new URLSearchParams(await q(execucoes));
  if (!queryExecucoes.has("periodo")) queryExecucoes.set("periodo", "semana");
  expect(await numero(execucoes)).toBe((await app.json(`/api/runs?limit=1&${queryExecucoes}`)).count);
  expect(await numero(traces)).toBe((await app.json(`/api/traces?limit=1&${await q(traces)}`)).count);
  expect(await q(traces)).toBe(`run=${id}`);
});

test("CM-7: alvo que o banco não conhece não mostra caminho nem aviso de dado velho", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/tarefas/99999"));
  await expect(page.getByText("Tarefa não encontrada")).toBeVisible();
  await expect(faixa(page)).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(abas(page)).toHaveText(["Dashboard", "Factories", "Agile", "Tarefas", "Execuções", "Traces", "FinOps", "Tokenomics"]);
});
