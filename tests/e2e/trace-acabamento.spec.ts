// F65 trace-acabamento: o desenho aprovado da página /traces/<id>, peça por peça (R-26, R-27, anexo I).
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

test("TAC-2: o alto da lista fica dentro da caixa (42 px), com título, trilho, seta e lupa; a lupa abre a busca no lugar e Esc fecha", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await abre(page, app);
  const barra = page.getByTestId("barra-passos");
  expect((await caixaDe(barra)).height).toBe(42);
  expect(await css(barra, "border-bottom-width", "border-bottom-style")).toEqual(["1px", "solid"]);
  const caixa = barra.locator("..");
  await expect(caixa.getByTestId("lista-passos")).toHaveCount(1);
  expect(await css(caixa, "border-top-width", "border-top-left-radius")).toEqual(["1px", "10px"]);
  const titulo = barra.getByText("Passos (9)", { exact: true });
  expect(await css(titulo, "font-size", "font-weight")).toEqual(["14px", "600"]);
  const trilho = page.getByTestId("trilho-erro");
  await expect(trilho.getByRole("button")).toHaveText(["Todos", /^Com erro/]);
  expect(parseFloat((await css(trilho, "border-top-left-radius"))[0]!)).toBeGreaterThanOrEqual(12);
  const prox = page.getByRole("button", { name: "Ir ao próximo erro" });
  const lupa = page.getByRole("button", { name: "Buscar nos passos" });
  for (const b of [prox, lupa]) {
    const c = await caixaDe(b);
    expect([c.width, c.height]).toEqual([30, 30]);
    await expect(b).toHaveText("");
    await expect(b.locator("svg")).toHaveCount(1);
  }
  await expect(lupa).toHaveAttribute("aria-expanded", "false");
  const campo = page.getByRole("searchbox", { name: "Buscar nos passos" });
  await expect(campo).toHaveCount(0);
  await lupa.click();
  await expect(campo).toBeFocused();
  await expect(lupa).toHaveAttribute("aria-expanded", "true");
  expect((await caixaDe(barra)).height).toBe(42);
  await campo.fill("preco");
  await expect(page.getByTestId("passo")).toHaveCount(1);
  await campo.press("Escape");
  await expect(campo).toHaveCount(0);
  await expect(lupa).toBeFocused();
  await expect(page.getByTestId("passo")).toHaveCount(9);
  await page.unroute(`**/api/traces/${TRACE_ID}/passos`);
  await page.route(`**/api/traces/${TRACE_ID}/passos`, (r) => r.fulfill({ json: passos(false) }));
  await page.reload();
  await expect(lupa).toBeVisible();
  await expect(trilho).toHaveCount(0);
  await expect(prox).toHaveCount(0);
  await expect(page.getByTestId("cab-l3")).toContainText("nenhum erro");
});

test("TAC-3: linhas da lista: colunas, 13 px, ícone por tipo, 'O trabalho inteiro' com hora e duração, escolhido a 9% nos dois temas e durações com uma casa", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await abre(page, app);
  const colunas = async (l: Locator) => (await css(l, "grid-template-columns"))[0]!.split(" ");
  expect(await css(linha(page, "m1"), "display", "font-size", "column-gap", "padding-top", "padding-left")).toEqual(["grid", "13px", "9px", "5px", "12px"]);
  const pai = await colunas(linha(page, "m1"));
  expect([pai.length, pai[0], pai[1]]).toEqual([5, "40px", "16px"]);
  const filha = await colunas(linha(page, "f1"));
  expect([filha.length, filha[0], filha[1], filha[2]]).toEqual([6, "40px", "1px", "14px"]);
  expect((await css(linha(page, "f1").getByText("Leu item.ts", { exact: true }), "color"))[0]).toBe(await cor(page, "var(--color-muted)"));
  for (const [id, icone] of [["m1", "resposta"], ["f1", "leu"], ["f2", "editou"], ["f3", "criou"], ["f4", "rodou"], ["f5", "buscou"], ["f6", "falhou"], ["f7", "outro"]]) {
    const i = linha(page, id!).getByTestId("passo-icone");
    await expect(i, id).toHaveAttribute("data-icone", icone!);
    await expect(i.locator("svg"), id).toHaveCount(1);
  }
  expect((await css(linha(page, "f6").getByTestId("passo-icone"), "color"))[0]).toBe(await cor(page, "var(--erro-t)"));
  expect((await css(linha(page, "f6").getByText("Falhou: npm test", { exact: true }), "color"))[0]).toBe(await cor(page, "var(--color-ink)"));
  const todo = page.getByTestId("passo-todo");
  await expect(todo).toContainText("00:00");
  await expect(todo).toContainText("1 min 47 s");
  await expect(todo.locator('[data-icone="tudo"] svg')).toHaveCount(1);
  await expect(linha(page, "f1").getByTestId("passo-duracao")).toHaveText("0,1 s");
  await expect(linha(page, "f2").getByTestId("passo-duracao")).toHaveText("1,3 s");
  await expect(linha(page, "f3").getByTestId("passo-duracao")).toHaveText("12 s");
  for (const tema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    await expect.poll(async () => (await css(todo, "background-color"))[0], { message: tema }).toBe(await cor(page, "color-mix(in srgb, var(--color-ink) 9%, var(--color-subtle))"));
  }
});

test("TAC-4: alto do painel de 42 px com nome e resumo; blocos sem borda, a 6%, rótulo em maiúsculas e ações sublinhadas", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await abre(page, app);
  const alto = page.getByTestId("painel-cab");
  expect((await caixaDe(alto)).height).toBe(42);
  expect(await css(alto, "border-bottom-width", "border-bottom-style")).toEqual(["1px", "solid"]);
  expect(await css(page.getByTestId("painel-titulo"), "font-size", "font-weight")).toEqual(["14px", "600"]);
  const meta = page.getByTestId("painel-meta");
  await expect(meta).toHaveText("9 passos · 1 min 47 s");
  expect(await css(meta, "font-size", "color")).toEqual(["12px", await cor(page, "var(--color-muted)")]);
  const bloco = page.locator('[data-bloco="recebeu-tarefa"]');
  expect(await css(bloco, "border-top-width", "border-top-left-radius", "padding-top", "padding-left", "padding-bottom", "row-gap")).toEqual(["0px", "10px", "8px", "14px", "9px", "3px"]);
  expect((await css(bloco, "background-color"))[0]).toBe(await cor(page, "color-mix(in srgb, var(--color-ink) 6%, var(--color-subtle))"));
  const rotulo = bloco.getByTestId("bloco-rotulo");
  expect(await css(rotulo, "font-size", "font-weight", "text-transform", "letter-spacing")).toEqual(["12px", "600", "uppercase", "0.48px"]);
  expect((await caixaDe(rotulo.locator(".."))).height).toBe(20);
  const copiar = bloco.getByRole("button", { name: "Copiar" });
  expect(await css(copiar, "font-size", "border-top-width", "text-decoration-line")).toEqual(["12px", "0px", "underline"]);
  await linha(page, "m1").click();
  await expect(meta).toHaveText("passo 1 de 9 · 3,0 s");
  await expect(page.getByTestId("painel")).not.toContainText("claude-");
  await linha(page, "f1").click();
  // o servidor não manda tokens nem custo por passo: o resumo não inventa
  await expect(meta).toHaveText("passo 2 de 9 · 0,1 s");
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "es", url: app.url("/") }]);
  await page.reload();
  await expect(meta).toHaveText("paso 2 de 9 · 0,1 s");
  await expect(page.getByTestId("cab-l2")).toContainText("esfuerzo medio");
});

test("TAC-5: texto em JSON no bloco (o caso do JUIZ): sem fundo nem respiro próprios, mono 12,5/20 e 5 linhas inteiras em cada bloco", async ({ browser, start }) => {
  const app = await start();
  const json = JSON.stringify({ itens: Array.from({ length: 30 }, (_, i) => `produto ${i + 1} da Loja Aurora`) });
  for (const tema of ["light", "dark"] as const) {
    const { contexto, page } = await tela(browser, tema);
    await abre(page, app, { trace: { ...DO_TRACE, papel: "juiz" }, passos: { ...passos(), recebeu: msg("user", json), entregou: msg("assistant", json) } });
    for (const nome of ["recebeu-tarefa", "entregou"]) {
      const caixa = page.locator(`[data-bloco="${nome}"] [data-testid="bloco-texto"]`);
      const pre = caixa.locator('pre[data-formato="json"]');
      expect(await css(pre, "padding-top", "padding-left", "margin-top", "background-color"), nome).toEqual(["0px", "0px", "0px", "rgba(0, 0, 0, 0)"]);
      expect(await css(pre.locator("code"), "font-size", "line-height"), nome).toEqual(["12.5px", "20px"]);
      const [c, p] = [await caixaDe(caixa), await caixaDe(pre)];
      expect(Math.abs(p.y - c.y), `${tema} ${nome} começa no alto da caixa`).toBeLessThan(0.5);
      expect(c.height, `${tema} ${nome} 5 linhas`).toBeCloseTo(100, 0);
    }
    await contexto.close();
  }
});

test("TAC-6: a 984 × 662, só 'Quem pediu' cede no cabeçalho e a página não rola", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 984, height: 662 });
  await cena(page, { trace: DO_TRACE, passos: passos() });
  const nome = "Supervisor da Loja Aurora que cuida da vitrine, do estoque, das promoções de fim de ano e de tudo o que chega para a loja nova";
  await page.route(`**/api/traces/${TRACE_ID}`, (r) => r.fulfill({ json: { trace: DO_TRACE, pai: { id: 9790, name: nome, papel: "supervisor" }, filhos: [] } }));
  await page.goto(pagina(app));
  await expect(page.getByTestId("passo").first()).toBeVisible();
  expect(await cortados(page, '[data-testid="cab-l2"] > [data-dado], [data-testid="cab-l3"] > [data-dado]')).toEqual(["quem"]);
  expect((await caixaDe(page.getByTestId("cabecalho"))).height).toBeLessThanOrEqual(82);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("TAC-7: a 390 × 844, frase em duas linhas com hora e duração embaixo, e a tela do passo começa em '← Passos', sem o cabeçalho; axe nos dois temas", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const tema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    const p = passos();
    await abre(page, app, { passos: p, io: (id) => io(id) });
    const m1 = linha(page, "m1");
    const [frase, hora, dur] = [await caixaDe(m1.getByText(LONGA, { exact: true }).locator("..")), await caixaDe(m1.getByTestId("passo-hora")), await caixaDe(m1.getByTestId("passo-duracao"))];
    expect(frase.height, tema).toBeCloseTo(40, 0);
    expect(hora.y).toBeGreaterThanOrEqual(frase.y + frase.height - 1);
    expect(Math.abs(hora.y - dur.y)).toBeLessThanOrEqual(2);
    expect(dur.x).toBeGreaterThan(hora.x + hora.width);
    for (const id of ["m1", "f1"]) expect((await caixaDe(linha(page, id))).height, id).toBeGreaterThanOrEqual(56);
    await expect(page.locator('[data-testid="passo-barra"]:visible, [data-testid="passo-filete"]:visible')).toHaveCount(0);
    expect((await caixaDe(page.getByRole("button", { name: "Buscar nos passos" }))).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tema).toBe(true);
    await semGraves(page, `${tema} lista`);
    await m1.click();
    await expect(page.getByTestId("cabecalho")).toBeHidden();
    const alto = page.getByTestId("painel-cab");
    await expect(alto.getByRole("button", { name: "← Passos" })).toBeVisible();
    await expect(alto.getByTestId("painel-titulo")).toBeVisible();
    await semGraves(page, `${tema} passo`);
    await alto.getByRole("button", { name: "← Passos" }).click();
    await expect(page.getByTestId("cabecalho")).toBeVisible();
  }
});
