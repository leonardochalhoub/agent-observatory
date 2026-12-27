// F65 trace-acabamento: o cabeçalho da página /traces/<id>. Os passos mudaram de desenho na tarefa 328 (traces-legiveis.spec.ts).
// Dados inventados ("Loja Aurora") pelas rotas mockadas de trace-na-ordem-cena.ts.
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { cena, ferramenta, io, msg, TRACE_ID, trace } from "./trace-na-ordem-cena";
import { expect, test } from "./app";

const pagina = (app: { url: (p: string) => string }) => app.url(`/traces/${TRACE_ID}`);
const DO_TRACE = { ...trace, model: "claude-haiku-5-5", effort: "medium", tokens: 823_893, nanoUsd: 30_000_000, durationMs: 107_000 };

const modelo = (id: string, inicioMs: number, duracaoMs: number, filhos: object[], texto: string) => ({
  id, kind: "modelo", inicioMs, duracaoMs, erro: false, frase: { tipo: "texto", texto }, filhos,
});
const LONGA = "Vou montar a vitrine da Loja Aurora com os produtos novos, as fotos, os preços e a ordem pedida por quem cuida da loja";
/** 9 passos: um de cada tipo de ícone, um erro, durações de 34 ms, 1,3 s e 12 s. */
function passos(erro = true) {
  const filhos = [
    { ...ferramenta("f1", 1_100, { tipo: "leu", arquivo: "item.ts", pasta: "src/vitrine" }), duracaoMs: 34 },
    { ...ferramenta("f2", 1_200, { tipo: "editou", arquivo: "item.ts", pasta: "src/vitrine" }, false, "Edit"), duracaoMs: 1_300 },
    { ...ferramenta("f3", 1_300, { tipo: "criou", arquivo: "preco.ts", pasta: "src/vitrine" }, false, "Write"), duracaoMs: 12_000 },
    ferramenta("f4", 1_400, { tipo: "rodou", texto: "List files" }, false, "Bash"),
    ferramenta("f5", 1_500, { tipo: "buscou", texto: "preço", pasta: "src" }, false, "Grep"),
    ferramenta("f6", 1_600, { tipo: "rodou", texto: "npm test" }, erro, "Bash"),
    ferramenta("f7", 1_700, { tipo: "usou", texto: "acao (servidor)" }, false, "mcp__servidor__acao"),
  ];
  // quatro e três ferramentas: nenhuma resposta passa do corte de cinco. O contexto põe a fileira de botões no painel
  return { recebeu: msg("user", "Monte a vitrine."), entregou: msg("assistant", "Vitrine montada."), contexto: [{ id: "e1", nome: "context", caracteres: 30 }], passos: [modelo("m1", 1_000, 3_000, filhos.slice(0, 4), LONGA), modelo("m2", 9_000, 12_000, filhos.slice(4), "Pronto")], total: 9, ferramentas: 7, erros: erro ? 1 : 0 };
}
async function abre(page: Page, app: { url: (p: string) => string }, opts: { trace?: object; passos?: object; io?: (p: string) => object | "falha" } = {}) {
  await cena(page, { trace: opts.trace ?? DO_TRACE, passos: opts.passos ?? passos(), io: opts.io });
  await page.goto(pagina(app));
  await expect(page.getByTestId("passo").first()).toBeVisible();
}
const linha = (page: Page, id: string) => page.locator(`[data-testid="passo"][data-id="${id}"]`);
const css = (l: Locator, ...props: string[]) => l.evaluate((el, ps) => { const c = getComputedStyle(el); return ps.map((p) => c.getPropertyValue(p)); }, props);
/** A cor, já calculada pelo navegador, de uma expressão CSS com os tokens do tema. */
const cor = (page: Page, expr: string) => page.getByTestId("trace-na-ordem").evaluate((raiz, e) => {
  const s = document.createElement("span"); s.style.color = e; raiz.appendChild(s); const c = getComputedStyle(s).color; s.remove(); return c;
}, expr);
const cortados = (page: Page, sel: string) => page.locator(sel).evaluateAll((es) => es.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.getAttribute("data-dado")));
const caixaDe = async (l: Locator) => (await l.boundingBox())!;
const semGraves = async (page: Page, onde: string) => {
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id), onde).toEqual([]);
};
async function tela(browser: import("@playwright/test").Browser, tema: "light" | "dark") {
  const contexto = await browser.newContext({ colorScheme: tema, viewport: { width: 1272, height: 649 }, deviceScaleFactor: 1.5 });
  return { contexto, page: await contexto.newPage() };
}

test("TAC-1: cabeçalho a 1272 × 649 nos dois temas: estado, papel em maiúsculas, especialista curto, modelo curto em negrito, temperatura curta, valores em negrito e botões", async ({ browser, start }) => {
  const app = await start();
  for (const tema of ["light", "dark"] as const) {
    const { contexto, page } = await tela(browser, tema);
    await abre(page, app);
    const cab = page.getByTestId("cabecalho");
    const estado = page.getByTestId("pilula-estado");
    await expect(estado).toHaveText("✓ Concluído");
    expect((await css(estado, "color"))[0], tema).toBe(await cor(page, "var(--ok-t)"));
    const dado = (n: string) => cab.locator(`[data-dado="${n}"]`);
    await expect(dado("papel")).toHaveText("WORKER", { useInnerText: true });
    await expect(dado("especialista")).toHaveText("python-developer");
    await expect(dado("especialista")).toHaveAttribute("title", /agentspec:python:python-developer/);
    await expect(dado("modelo")).toHaveText("Haiku 5.5 · esforço médio");
    await expect(dado("modelo")).toHaveAttribute("title", /claude-haiku-5-5.*medium/);
    await expect(dado("modelo").locator("b")).toHaveText("Haiku 5.5");
    expect((await css(dado("modelo").locator("b"), "font-weight"))[0]).toBe("600");
    await expect(dado("temperatura")).toHaveText("temperatura 1,0");
    await expect(dado("temperatura")).toHaveAttribute("title", /padrão fixo da API/);
    for (const id of ["cab-l2", "cab-l3"]) expect(await css(page.getByTestId(id), "font-size", "line-height", "column-gap"), id).toEqual(["13px", "20px", "14px"]);
    expect(await cortados(page, '[data-testid="cab-l2"] > [data-dado]'), tema).toEqual([]);
    const valores = page.getByTestId("cab-l3").locator("b");
    await expect(valores).toHaveText(["1 min 47 s", "≈ US$ 0,03", "823.893", "9"]);
    expect(await css(valores.first(), "font-weight", "color")).toEqual(["600", await cor(page, "var(--color-ink)")]);
    await expect(dado("passos")).toHaveText("9 passos (7 ferramentas)");
    expect((await caixaDe(cab)).height).toBeLessThanOrEqual(82);
    const mais = page.getByRole("button", { name: "Mais detalhes" });
    const baixar = page.getByRole("link", { name: "Baixar JSON" }).first();
    expect((await caixaDe(mais)).x).toBeLessThan((await caixaDe(baixar)).x);
    for (const b of [mais, baixar]) expect((await css(b, "border-top-color"))[0], tema).toBe(await cor(page, "var(--color-border)"));
    await semGraves(page, tema);
    await mais.click();
    await expect(page.getByRole("region", { name: "Mais detalhes" })).toContainText("1,0 · padrão fixo da API");
    await expect(page.getByRole("region", { name: "Mais detalhes" })).toContainText("agentspec:python:python-developer");
    await contexto.close();
  }
});

test("TAC-6: a 984 × 662, só 'Quem pediu' cede e é possível rolar até o fim do trace", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 984, height: 662 });
  await cena(page, { trace: DO_TRACE, passos: passos() });
  const nome = "Supervisor da Loja Aurora que cuida da vitrine, do estoque, das promoções de fim de ano e de tudo o que chega para a loja nova";
  await page.route(`**/api/traces/${TRACE_ID}`, (r) => r.fulfill({ json: { trace: DO_TRACE, pai: { id: 9790, name: nome, papel: "supervisor" }, filhos: [] } }));
  await page.goto(pagina(app));
  await expect(page.getByTestId("passo").first()).toBeVisible();
  expect(await cortados(page, '[data-testid="cab-l2"] > [data-dado], [data-testid="cab-l3"] > [data-dado]')).toEqual(["quem"]);
  expect((await caixaDe(page.getByTestId("cabecalho"))).height).toBeLessThanOrEqual(82);
  // r1-traces-d B-7: o trabalho inteiro fica preso no alto enquanto a página rola.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const ultimo = page.getByTestId("passo").last();
  await ultimo.scrollIntoViewIfNeeded();
  await expect(ultimo).toBeInViewport();
  const rodape = page.getByTestId("rodape");
  await rodape.scrollIntoViewIfNeeded();
  await expect(rodape).toBeInViewport();
});

test("TAC-12: 'Mais detalhes' abre um cartão logo abaixo do botão, por cima das colunas e numa coluna só, e nada sai do lugar; o valor longo quebra à direita; o Esc fecha; no celular ele abre acima da lista, inteiro, sem cobrir nada", async ({ browser, start }) => {
  const app = await start();
  const longo = { ...DO_TRACE, tarefa: "As fotos novas da vitrine da Loja Aurora entram sozinhas toda semana" };
  for (const [tema, width, height] of [["dark", 1272, 649], ["light", 984, 662]] as const) {
    const contexto = await browser.newContext({ colorScheme: tema, viewport: { width, height } });
    const page = await contexto.newPage();
    await abre(page, app, { trace: longo });
    const colunas = page.getByTestId("colunas");
    const antes = await caixaDe(colunas);
    const botao = page.getByRole("button", { name: "Mais detalhes" });
    await botao.click();
    const cartao = page.getByRole("region", { name: "Mais detalhes" });
    const [c, b, raiz] = [await caixaDe(cartao), await caixaDe(botao), await caixaDe(page.getByTestId("trace-na-ordem"))];
    expect(await caixaDe(colunas), `${width}: nada sai do lugar`).toEqual(antes);
    expect(c.width, `${width}`).toBe(420);
    expect(c.x + c.width, `${width}: encosta na direita`).toBeCloseTo(raiz.x + raiz.width, 0);
    expect(c.y - b.y - b.height, `${width}: logo abaixo do botão`).toBeGreaterThanOrEqual(0);
    expect(c.y - b.y - b.height, `${width}: logo abaixo do botão`).toBeLessThanOrEqual(8);
    expect(c.y + c.height, `${width}: não passa das colunas`).toBeLessThanOrEqual(raiz.y + raiz.height);
    // um dado por linha: nome à esquerda, valor à direita, os dois na mesma altura
    const pares = await cartao.getByTestId("trace-par").evaluateAll((es) => es.map((e) => {
      const [nome, valor] = [...e.children].map((x) => x.getBoundingClientRect());
      return { lados: [nome!.left, valor!.right].map(Math.round).join(), desnivel: Math.abs(nome!.top - valor!.top), alto: valor!.height };
    }));
    expect(pares.length, `${width}`).toBe(14);
    expect(new Set(pares.map((p) => p.lados)).size, `${width}: uma coluna só`).toBe(1);
    expect(Math.max(...pares.map((p) => p.desnivel)), `${width}: nome e valor na mesma altura`).toBeLessThanOrEqual(2);
    expect(Math.max(...pares.map((p) => p.alto)), `${width}: o valor longo tem duas linhas`).toBeGreaterThan(40);
    expect(await cartao.evaluate((e) => e.scrollHeight <= e.clientHeight), `${width}: cabe sem rolar`).toBe(true);
    const porCima = await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest('section[aria-label="Mais detalhes"]') !== null, [c.x + 40, c.y + c.height - 20]);
    expect(porCima, `${width}: por cima das colunas`).toBe(true);
    expect((await css(cartao, "box-shadow"))[0], `${width}`).not.toBe("none");
    await semGraves(page, `${tema} detalhes`);
    await page.keyboard.press("Escape");
    await expect(cartao).toHaveCount(0);
    await contexto.close();
  }
  const contexto = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await contexto.newPage();
  await abre(page, app, { trace: longo });
  await page.getByRole("button", { name: "Mais detalhes" }).click();
  const cartao = page.getByRole("region", { name: "Mais detalhes" });
  const c = await caixaDe(cartao);
  expect((await caixaDe(page.getByTestId("colunas"))).y).toBeGreaterThanOrEqual(c.y + c.height);
  expect(await cartao.evaluate((e) => e.scrollHeight <= e.clientHeight), "390: só a página rola").toBe(true);
  await contexto.close();
});

