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

/** m1 roda dois comandos (o primeiro falha); m2 lê os dois resultados e chama um agente; m3 lê o que o agente escreveu. */
const COMANDOS = {
  recebeu: msg("user", "Monte a vitrine."), entregou: msg("assistant", "Vitrine montada."), contexto: [], total: 6, ferramentas: 3, erros: 1,
  passos: [
    modelo("m1", 1_000, 3_000, [ferramenta("f1", 1_100, { tipo: "rodou", texto: "npm run typecheck" }, true, "Bash"), ferramenta("f2", 1_200, { tipo: "leu", arquivo: "item.ts", pasta: "src/vitrine" })], "Vou conferir os tipos"),
    modelo("m2", 9_000, 3_000, [ferramenta("f3", 9_100, { tipo: "chamou", texto: "Revisar a vitrine" }, false, "Agent")], "Vou chamar quem revisa"),
    modelo("m3", 20_000, 3_000, [], "Pronto"),
  ],
};
const SAIDA = "Exit code 2\n> loja-aurora@1.0.0 typecheck\n> tsc --noEmit\nsrc/vitrine/item.ts(11,83): error TS2353: 'preco' does not exist in type 'Item'.";
const ESCRITO = "Revisei a vitrine e **falta uma foto** no produto 3.";
const ioDosComandos = (id: string) => ({
  kind: id.startsWith("f") ? "ferramenta" : "modelo",
  input: ({
    f1: [msg("tool_call", JSON.stringify({ command: "npm run typecheck" }), { name: "Bash" })], f2: [msg("tool_call", '{"file_path":"src/vitrine/item.ts"}', { name: "Read" })],
    f3: [msg("tool_call", '{"prompt":"Revise a vitrine"}', { name: "Agent" })], m2: [msg("tool", SAIDA), msg("tool", "1\texport const item = 3;")], m3: [msg("tool", ESCRITO)],
  } as Record<string, object[]>)[id] ?? [msg("user", "Monte a vitrine.")],
  output: ({
    f1: [msg("tool", SAIDA)], f2: [msg("tool", "1\texport const item = 3;")], f3: [msg("tool", ESCRITO)],
    m2: [msg("assistant", "Vou chamar quem revisa."), msg("tool_call", '{"prompt":"Revise a vitrine"}', { name: "Agent" })],
  } as Record<string, object[]>)[id] ?? [msg("assistant", "Pronto.")],
});
const bloco = (page: Page, nome: string) => page.locator(`[data-bloco="${nome}"]`);

test("TAC-8: no passo que falhou, a resposta diz '✕ FALHOU' em vermelho com a faixa de 3 px, e a saída sai em letra de código; nos outros, 'VOLTOU' sem faixa; nenhum nome técnico no alto do bloco", async ({ browser, start }) => {
  const app = await start();
  for (const tema of ["light", "dark"] as const) {
    const { contexto, page } = await tela(browser, tema);
    await abre(page, app, { passos: COMANDOS, io: ioDosComandos });
    await linha(page, "f1").click();
    const caiu = bloco(page, "voltou");
    await expect(caiu.getByTestId("bloco-rotulo")).toHaveText("✕ Falhou");
    expect(await css(caiu.getByTestId("bloco-rotulo"), "color", "text-transform"), tema).toEqual([await cor(page, "color-mix(in srgb, var(--erro-t) 80%, var(--color-ink))"), "uppercase"]);
    expect((await css(caiu, "box-shadow"))[0], tema).toBe(`${await cor(page, "var(--erro)")} 3px 0px 0px 0px inset`);
    const codigo = caiu.locator("pre code");
    expect(await codigo.evaluate((e) => e.textContent)).toBe(SAIDA);
    expect(await css(codigo, "font-size", "line-height"), tema).toEqual(["12.5px", "20px"]);
    expect((await css(codigo, "font-family"))[0]).toMatch(/mono/i);
    await expect(page.getByTestId("painel").getByTestId("bloco-papel")).toHaveCount(0);
    await expect(page.getByTestId("painel")).not.toContainText(/tool/);
    await semGraves(page, tema);
    await linha(page, "f2").click();
    await expect(bloco(page, "voltou").getByTestId("bloco-rotulo")).toHaveText("Voltou");
    expect((await css(bloco(page, "voltou"), "box-shadow"))[0], tema).toBe("none");
    await expect(bloco(page, "voltou").locator("pre code")).toContainText("export const item = 3;");
    await contexto.close();
  }
});

test("TAC-9: o modelo recebe a saída do comando em letra de código e o que outro agente escreveu em letra comum; com mais de uma mensagem, cada uma diz de quem é, em palavras", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await abre(page, app, { passos: COMANDOS, io: ioDosComandos });
  await linha(page, "m2").click();
  await expect(bloco(page, "recebeu").getByTestId("bloco-papel")).toHaveText(["Resultado", "Resultado"]);
  await expect(bloco(page, "recebeu").locator("pre code")).toHaveText([SAIDA, /export const item = 3;/]);
  await expect(bloco(page, "respondeu").getByTestId("bloco-papel")).toHaveText(["Mensagem", "Agent"]);
  for (const id of ["f3", "m3"]) {
    await linha(page, id).click();
    const escrito = bloco(page, id === "f3" ? "voltou" : "recebeu");
    await expect(escrito.locator("strong"), id).toHaveText("falta uma foto");
    await expect(escrito.locator("pre"), id).toHaveCount(0);
  }
  for (const [idioma, falhou, resultado] of [["es", "✕ Falló", "Resultado"], ["en", "✕ Failed", "Result"]] as const) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    await page.goto(`${pagina(app)}?span=f1`);
    await expect(bloco(page, "voltou").getByTestId("bloco-rotulo")).toHaveText(falhou);
    await linha(page, "m2").click();
    await expect(bloco(page, "recebeu").getByTestId("bloco-papel")).toHaveText([resultado, resultado]);
  }
});

test("TAC-10: 'Ver tudo' e 'Copiar' têm 24 px de alto e 8 px entre eles a 1272 e a 984, sem mudar o alto do bloco; no celular, 44 px", async ({ page, start }) => {
  const app = await start();
  const longo = Array.from({ length: 60 }, (_, i) => `Linha ${i + 1} da Loja Aurora`).join("\n");
  for (const [width, height, alto] of [[1272, 649, 24], [984, 662, 24], [390, 844, 44]] as const) {
    await page.setViewportSize({ width, height });
    await abre(page, app, { passos: { ...passos(), recebeu: msg("user", longo) } });
    if (width === 390) await page.getByTestId("passo-todo").click();
    const b = bloco(page, "recebeu-tarefa");
    const [ver, copiar] = [b.getByRole("button", { name: /^Ver tudo/ }), b.getByRole("button", { name: "Copiar" })];
    const [v, c] = [await caixaDe(ver), await caixaDe(copiar)];
    for (const [nome, x] of [["Ver tudo", v], ["Copiar", c]] as const) {
      expect(x.height, `${width} ${nome} alto`).toBe(alto);
      expect(x.width, `${width} ${nome} largo`).toBeGreaterThanOrEqual(24);
      // nada por cima da borda de cima nem da de baixo: a área inteira recebe o clique
      const dono = await page.evaluate(([px, y1, y2]) => [y1, y2].map((y) => document.elementFromPoint(px!, y!)?.closest("button")?.textContent ?? null), [x.x + x.width / 2, x.y + 1, x.y + x.height - 1]);
      expect(dono.every((t) => t !== null && t.startsWith(nome)), `${width} ${nome} clicável de ponta a ponta: ${dono}`).toBe(true);
    }
    expect(Math.round(c.x - v.x - v.width), `${width} vão`).toBe(8);
    if (width !== 390) expect((await caixaDe(b.getByTestId("bloco-rotulo").locator(".."))).height, `${width} alto do bloco`).toBe(20);
  }
});

test("TAC-11: no celular a barra dos passos tem duas linhas cheias (título, seta e lupa; depois o filtro em metades) e os botões do alto dividem a linha; acima de 600 px tudo volta a uma linha", async ({ page, start }) => {
  const app = await start();
  const barra = page.getByTestId("barra-passos");
  const filtro = page.getByTestId("trilho-erro");
  const seta = page.getByRole("button", { name: "Ir ao próximo erro" });
  const lupa = page.getByRole("button", { name: "Buscar nos passos" });
  const meio = (c: { y: number; height: number }) => c.y + c.height / 2;
  for (const [width, height] of [[390, 844], [360, 780]] as const) {
    await page.setViewportSize({ width, height });
    await abre(page, app);
    const q = await caixaDe(barra);
    const [esq, dir] = [q.x + 12, q.x + q.width - 12];
    const confere = async (onde: string, primeiro: Locator) => {
      const [p, s, l, f] = [await caixaDe(primeiro), await caixaDe(seta), await caixaDe(lupa), await caixaDe(filtro)];
      expect(p.x, `${onde}: começa na esquerda`).toBeCloseTo(esq, 0);
      expect([s.width, s.height, l.width, l.height], onde).toEqual([44, 44, 44, 44]);
      expect(Math.abs(meio(p) - meio(l)) + Math.abs(meio(s) - meio(l)), `${onde}: uma linha só`).toBeLessThanOrEqual(2);
      expect(l.x - s.x - s.width, `${onde}: vão`).toBeCloseTo(8, 0);
      expect(l.x + l.width, `${onde}: vai até a direita`).toBeCloseTo(dir, 0);
      expect(f.y, `${onde}: o filtro embaixo`).toBeGreaterThanOrEqual(l.y + l.height);
      expect([f.x, f.x + f.width].map(Math.round), `${onde}: o filtro ocupa a linha`).toEqual([esq, dir].map(Math.round));
    };
    await confere(`${width}`, barra.getByText("Passos (9)", { exact: true }));
    const metades = await Promise.all((await filtro.getByRole("button").all()).map(caixaDe));
    expect(metades[0]!.width).toBeCloseTo(metades[1]!.width, 0);
    for (const m of metades) expect(m.height).toBe(44);
    const altura = q.height;
    await lupa.click();
    await confere(`${width} buscando`, page.getByRole("searchbox", { name: "Buscar nos passos" }));
    expect((await caixaDe(barra)).height, `${width}: a barra não muda de altura`).toBe(altura);
    const [mais, baixar] = [await caixaDe(page.getByRole("button", { name: "Mais detalhes" })), await caixaDe(page.getByRole("link", { name: "Baixar JSON" }).first())];
    expect(mais.y).toBe(baixar.y);
    expect([mais.height, baixar.height]).toEqual([44, 44]);
    expect(mais.width, `${width}: metades`).toBeCloseTo(baixar.width, 0);
    expect([mais.x, baixar.x + baixar.width].map(Math.round)).toEqual([q.x - 1, q.x + q.width + 1].map(Math.round));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`).toBe(true);
  }
  await page.setViewportSize({ width: 700, height: 800 });
  await abre(page, app);
  const linhas = [barra.getByText("Passos (9)", { exact: true }), filtro, seta, lupa];
  const meios = await Promise.all(linhas.map(async (l) => meio(await caixaDe(l))));
  expect(Math.max(...meios) - Math.min(...meios), "700: uma linha").toBeLessThanOrEqual(2);
  // sem erro não há filtro nem seta: a lupa fica na linha do título, à direita
  await page.setViewportSize({ width: 390, height: 844 });
  await abre(page, app, { passos: passos(false) });
  await expect(filtro).toHaveCount(0);
  const [titulo, l, q] = [await caixaDe(barra.getByText("Passos (9)", { exact: true })), await caixaDe(lupa), await caixaDe(barra)];
  expect(Math.abs(meio(titulo) - meio(l))).toBeLessThanOrEqual(2);
  expect(l.x + l.width).toBeCloseTo(q.x + q.width - 12, 0);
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

test("TAC-13: com o bloco fechado, linha em branco não ocupa lugar; em 'Ver tudo' o texto sai como foi escrito; o código no meio da frase tem fundo próprio e não muda o alto da linha", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  const escrito = `Papel: worker Davi.\n\nMonte a vitrine com \`npm run vitrine\`.\n \n\nUma foto por produto.\n${Array.from({ length: 40 }, (_, i) => `\nProduto ${i + 1} da Loja Aurora`).join("\n")}`;
  await abre(page, app, { passos: { ...passos(), recebeu: msg("user", escrito) } });
  const b = bloco(page, "recebeu-tarefa");
  const corpo = b.getByTestId("bloco-texto");
  const lido = () => corpo.evaluate((e) => e.firstElementChild!.textContent!);
  expect(await lido()).toBe(escrito.replace(/\n\s*\n/g, "\n").replaceAll("`", ""));
  const codigo = corpo.locator("code");
  await expect(codigo).toHaveText("npm run vitrine");
  expect(await css(codigo, "padding", "border-radius", "font-size", "background-color")).toEqual(["1px 4px", "4px", "12.5px", await cor(page, "color-mix(in srgb, var(--color-ink) 9%, transparent)")]);
  // três frases em três linhas de 22 px, a do meio com o código
  const topo = (t: string) => corpo.evaluate((e, frase) => {
    const no = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); const r = document.createRange();
    while (no.nextNode()) { const i = no.currentNode.textContent!.indexOf(frase); if (i >= 0) { r.setStart(no.currentNode, i); r.setEnd(no.currentNode, i + 1); return r.getBoundingClientRect().top; } }
    return NaN;
  }, t);
  const [um, dois, tres] = [await topo("Papel"), await topo("Monte"), await topo("Uma foto")];
  expect([dois - um, tres - dois].map(Math.round)).toEqual([22, 22]);
  await b.getByRole("button", { name: /^Ver tudo/ }).click();
  expect(await lido()).toBe(escrito.replaceAll("`", ""));
  await b.getByRole("button", { name: "Mostrar menos" }).click();
  expect(await lido()).not.toMatch(/\n\s*\n/);
});

test("TAC-14: a linha escolhida abre em até duas linhas, a 1272 e a 984; as outras continuam com 34 px, e a seta do teclado deixa a escolhida inteira à vista", async ({ page, start }) => {
  const app = await start();
  for (const [width, height] of [[1272, 649], [984, 662]] as const) {
    await page.setViewportSize({ width, height });
    await abre(page, app);
    const altos = () => page.getByTestId("passo").evaluateAll((es) => es.map((e) => e.getBoundingClientRect().height));
    expect(new Set(await altos()), `${width}`).toEqual(new Set([34]));
    // duas linhas de 20 px e o respiro de 5 em cima e embaixo
    await linha(page, "m1").click();
    await expect.poll(altos, { message: `${width}` }).toEqual([50, ...Array(8).fill(34)]);
    expect((await caixaDe(linha(page, "m1").locator(".tno-frase"))).height, `${width}`).toBe(40);
    // a frase curta continua numa linha, e a que fechou volta a 34
    await linha(page, "f1").click();
    await expect.poll(altos, { message: `${width}` }).toEqual(Array(9).fill(34));
    await page.keyboard.press("ArrowUp");
    await expect(linha(page, "m1")).toHaveAttribute("aria-selected", "true");
    const [l, lista] = [await caixaDe(linha(page, "m1")), await caixaDe(page.getByRole("listbox"))];
    expect(l.height, `${width}`).toBe(50);
    expect(l.y, `${width}`).toBeGreaterThanOrEqual(lista.y);
    expect(l.y + l.height, `${width}`).toBeLessThanOrEqual(lista.y + lista.height);
  }
});
