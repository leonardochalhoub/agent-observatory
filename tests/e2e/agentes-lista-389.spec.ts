import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, REPO, test } from "./app";
import { ARI, BIA, DAVI, ELISA, agentesInventados } from "../fixtures/agentes-acabamento";

const linhas = [
  { sessaoId: "fixture-worker", nome: "Ari da Loja Aurora", papel: "worker", especialidade: "agentspec:test:test-generator", modelos: ["gpt-fixture-6-mini", "gpt-fixture-6-nano"], esforcos: ["high", "xhigh"], nanoUsd: null, tarefas: [{ numero: 701, titulo: "Vitrine Aurora" }] },
  { sessaoId: "fixture-loop", nome: "Bia da Loja Aurora", papel: "executor", especialidade: "agentspec:test:test-generator", modelos: ["modelo-fixture-integral"], esforcos: ["medium"], nanoUsd: 0, tarefas: [{ numero: 702, titulo: "Estoque Aurora" }] },
];
const CABECALHOS = ["Agente", "Papel", "Especialidade", "Modelo", "Esforço"];
const CRITERIO = "A contagem considera sessões com chamada no período. 2 registros da Factory sem sessão própria ficaram fora da contagem.";

for (const tema of ["claro", "escuro"] as const) {
  test(`R-18/A-2 agentes 389: identidade e ficha responsiva ${tema}`, async ({ browser, start }) => {
    const app = await start();
    const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 }, colorScheme: tema === "escuro" ? "dark" : "light" });
    const page = await ctx.newPage();
    await page.route("**/api/agentes**", (r) => r.fulfill({ json: { rows: linhas, catalogoLido: true, registrosFactoryExcluidos: 2 } }));
    await page.goto(app.url("/agentes"));
    await expect(page.getByRole("heading", { name: "Agentes" })).toBeVisible();
    const criterio = page.locator(".agentes-criterio");
    await expect(criterio).toBeVisible();
    await expect(criterio).toHaveText(CRITERIO);
    const tabela = page.getByRole("table").first();
    await expect(tabela.getByRole("columnheader")).toHaveText(CABECALHOS);
    const larguras = await tabela.getByRole("columnheader").evaluateAll((ths) => {
      const total = ths.reduce((s, th) => s + th.getBoundingClientRect().width, 0);
      return ths.map((th) => Math.round(th.getBoundingClientRect().width / total * 100));
    });
    expect(larguras).toEqual([26, 16, 24, 20, 14]);
    const ari = tabela.getByRole("row", { name: /Ari da Loja Aurora/ });
    await expect(ari).toContainText("WORKER");
    await expect(ari).toContainText("agentspec:test:test-generator");
    await expect(ari).toContainText("gpt-fixture-6-mini");
    await expect(ari).toContainText("gpt-fixture-6-nano");
    await expect(ari).toContainText("xhigh");
    await expect(ari.locator("td").nth(3)).toHaveText(/gpt-fixture-6-mini.*gpt-fixture-6-nano/s);
    await expect(ari.locator("td").nth(4)).toHaveText(/high.*xhigh/s);
    const tarefa = ari.getByRole("link", { name: "Vitrine Aurora" });
    await expect(tarefa).toBeVisible();
    const nome = ari.getByText("Ari da Loja Aurora", { exact: true });
    const [nomeBox, tarefaBox] = await Promise.all([nome.boundingBox(), tarefa.boundingBox()]);
    expect(nomeBox).not.toBeNull();
    expect(tarefaBox).not.toBeNull();
    expect(tarefaBox!.y).toBeGreaterThanOrEqual(nomeBox!.y + nomeBox!.height);
    expect(tarefaBox!.x).toBeGreaterThanOrEqual(nomeBox!.x);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(criterio).toBeVisible();
    await expect(criterio).toHaveText(CRITERIO);
    const ficha = page.locator(".cartao-agente").filter({ hasText: "Ari da Loja Aurora" }).first();
    await expect(ficha).toBeVisible();
    const padding = await ficha.evaluate((el) => getComputedStyle(el).paddingLeft);
    expect(padding).toBe("12px");
    await expect(ficha).toContainText("Vitrine Aurora");
    await expect(ficha).toContainText("não registrado");
    await expect(ficha).toContainText("gpt-fixture-6-mini");
    for (const rotulo of ["Agente", "Papel", "Especialidade", "Modelo", "Esforço", "Tarefa"]) {
      await expect(ficha).toContainText(rotulo);
    }
    await expect(page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).resolves.toBe(true);
    await ctx.close();
  });
}

// ACAB: acabamento da lista de Agentes (tarefa 389), um caso por item. Dados inventados de tests/fixtures/agentes-acabamento.ts; os textos em es e en vêm das tabelas de src/i18n.
const TABELA_AGENTES = JSON.parse(readFileSync(join(REPO, "src/i18n/agentes.json"), "utf8")) as Record<string, string[]>;
const TABELA_LISTAS = JSON.parse(readFileSync(join(REPO, "src/i18n/listas.json"), "utf8")) as Record<string, string[]>;
const IDENTIFICADOR = "agentspec:architect:genai-architect";
/** os registros da lista nos dois tamanhos: linhas da tabela (1272) ou cartões (390) */
const REGISTROS = (page: Page) => page.locator(".cartao-agente, tbody tr");

test("ACAB-1 390 px: 20 agentes por página com \"1–20 de 650\", Anterior e Próxima com 44 px, busca na lista inteira e volta do detalhe na mesma página e altura", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.route("**/api/agentes**", (r) => r.fulfill({ json: { rows: agentesInventados(650), catalogoLido: true } }));
  await page.goto(app.url("/agentes"));
  const paginas = page.getByRole("navigation", { name: "Páginas de agentes" });
  const status = paginas.getByRole("status");
  const anterior = paginas.getByRole("button", { name: "Anterior" });
  const proxima = paginas.getByRole("button", { name: "Próxima" });
  await expect(status).toHaveText("1–20 de 650");
  await expect(page.locator(".cartao-agente")).toHaveCount(20);
  await expect(anterior).toHaveAttribute("aria-disabled", "true");
  for (const botao of [anterior, proxima]) {
    const caixa = await botao.boundingBox();
    expect(caixa?.width).toBeGreaterThanOrEqual(44);
    expect(caixa?.height).toBeGreaterThanOrEqual(44);
  }
  await proxima.click();
  await expect(status).toHaveText("21–40 de 650");
  await expect(page.locator(".cartao-agente .agente-nome").first()).toHaveText("Agente 021 da Loja Aurora");
  // a busca olha a lista inteira: "Agente 633" está na página 32 e é a única que aparece
  const busca = page.getByRole("searchbox", { name: "Buscar" });
  await busca.fill("Agente 633");
  await expect(page.locator(".cartao-agente")).toHaveCount(1);
  await expect(page.locator(".cartao-agente .agente-nome")).toHaveText("Agente 633 da Loja Aurora");
  await expect(status).toHaveText("1–1 de 1");
  await busca.fill("");
  await expect(status).toHaveText("1–20 de 650");
  // o detalhe abre por cima da lista: fechar devolve a mesma página e a mesma altura
  await proxima.click();
  await expect(status).toHaveText("21–40 de 650");
  const nome = page.locator(".cartao-agente").nth(2).locator(".agente-nome");
  await nome.scrollIntoViewIfNeeded();
  const antes = await page.evaluate(() => ({ y: window.scrollY, altura: document.documentElement.scrollHeight }));
  await nome.click();
  const detalhe = page.getByRole("dialog");
  await expect(detalhe).toBeVisible();
  await detalhe.getByRole("button", { name: "Fechar" }).click();
  await expect(detalhe).toBeHidden();
  await expect(status).toHaveText("21–40 de 650");
  expect(await page.evaluate(() => ({ y: window.scrollY, altura: document.documentElement.scrollHeight }))).toEqual(antes);
  await ctx.close();
});

test("ACAB-6 390 px com teclado: Próxima e Anterior levam o foco ao primeiro agente da página, com contorno de 2 px e sem tirar a leitura do lugar; o Tab seguinte fica no mesmo cartão", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.route("**/api/agentes**", (r) => r.fulfill({ json: { rows: agentesInventados(650), catalogoLido: true } }));
  await page.goto(app.url("/agentes"));
  const paginas = page.getByRole("navigation", { name: "Páginas de agentes" });
  const status = paginas.getByRole("status");
  const anterior = paginas.getByRole("button", { name: "Anterior" });
  const proxima = paginas.getByRole("button", { name: "Próxima" });
  const primeiro = page.locator(".cartao-agente").first();
  const nome = primeiro.locator(".agente-nome");
  const tarefa = primeiro.locator("a.sessao-tarefa");
  // Próxima com Enter: o foco vai para o nome do primeiro agente da página 2, e o Tab seguinte é o link da tarefa dele
  await proxima.focus();
  await page.keyboard.press("Enter");
  await expect(status).toHaveText("21–40 de 650");
  await expect(nome).toHaveText("Agente 021 da Loja Aurora");
  await expect(nome).toBeFocused();
  await expect(nome).toHaveCSS("outline-style", "solid");
  await expect(nome).toHaveCSS("outline-width", "2px");
  await expect(nome).toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(tarefa).toBeFocused();
  // Anterior com Enter: volta ao primeiro agente da página 1, com o mesmo foco e o mesmo contorno
  await anterior.focus();
  await page.keyboard.press("Enter");
  await expect(status).toHaveText("1–20 de 650");
  await expect(nome).toHaveText("Agente 001 da Loja Aurora");
  await expect(nome).toBeFocused();
  await expect(nome).toHaveCSS("outline-style", "solid");
  await expect(nome).toHaveCSS("outline-width", "2px");
  await expect(nome).toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(tarefa).toBeFocused();
  await ctx.close();
});

test("ACAB-2 especialidade curta: \"genai-architect\" não quebra em 1272 nem em 390; o identificador inteiro aparece com mouse, toque ou foco; pesquisa e copia", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, altura, toque] of [[1272, 649, false], [390, 844, true]] as const) {
    const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, hasTouch: toque });
    const page = await ctx.newPage();
    await page.route("**/api/agentes**", (r) => r.fulfill({ json: { rows: [ARI, BIA], catalogoLido: true } }));
    await page.goto(app.url("/agentes"));
    const registro = REGISTROS(page).filter({ hasText: "Ari da Loja Aurora" });
    const esp = registro.locator(".esp");
    const curto = registro.locator(".esp-curto");
    const inteiro = registro.locator(".esp-inteiro");
    await expect(curto).toHaveText("genai-architect");
    await expect(curto).toHaveCSS("white-space", "nowrap");
    // uma caixa de linha só: o nome curto não quebra no meio
    expect(await curto.evaluate((el) => el.getClientRects().length)).toBe(1);
    await expect(inteiro).toBeHidden();
    if (toque) {
      // toque: o item recebe o foco e o identificador abre; recarregar tira o toque da vez
      await esp.tap();
      await expect(inteiro).toBeVisible();
      await expect(inteiro).toHaveText(IDENTIFICADOR);
      await page.reload();
      await expect(registro.locator(".esp-curto")).toHaveText("genai-architect");
      await expect(inteiro).toBeHidden();
      await esp.focus();
      await expect(inteiro).toBeVisible();
    } else {
      // mouse: passar por cima mostra o identificador; tirar o mouse e o foco esconde
      await esp.hover();
      await expect(inteiro).toBeVisible();
      await expect(inteiro).toHaveText(IDENTIFICADOR);
      await page.mouse.move(0, 0);
      await expect(inteiro).toBeHidden();
      await esp.focus();
      await expect(inteiro).toBeVisible();
      await esp.evaluate((el) => (el as HTMLElement).blur());
      await expect(inteiro).toBeHidden();
    }
    // o identificador inteiro pode ser selecionado (copiado)
    await esp.focus();
    await expect(inteiro).toHaveCSS("user-select", "text");
    // pesquisa pelo identificador inteiro e pelo nome curto
    const busca = page.getByRole("searchbox", { name: "Buscar" });
    await busca.fill("architect:genai");
    await expect(REGISTROS(page)).toHaveCount(1);
    await busca.fill("genai-architect");
    await expect(REGISTROS(page)).toHaveCount(1);
    await ctx.close();
  }
});

test("ACAB-3 1272×649: nome, papel, especialidade, modelo e esforço na mesma linha de base (até 1 px), e a página não rola: só as linhas", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  await page.route("**/api/agentes**", (r) => r.fulfill({ json: { rows: agentesInventados(650), catalogoLido: true } }));
  await page.goto(app.url("/agentes"));
  const caixa = page.getByRole("region", { name: "Lista de agentes" });
  const primeira = caixa.getByRole("table").getByRole("row").nth(1); // a linha 0 é o cabeçalho
  await expect(primeira).toContainText("Agente 001 da Loja Aurora");
  // a linha de base de cada campo: uma sonda de altura zero no começo do texto, alinhada à base; o fundo dela é a linha de base
  const bases = await primeira.evaluate((tr) => {
    const celulas = Array.from(tr.children) as HTMLElement[];
    const alvos: HTMLElement[] = [
      tr.querySelector<HTMLElement>(".agente-nome")!,
      celulas[1]!,
      tr.querySelector<HTMLElement>(".esp-curto")!,
      tr.querySelector<HTMLElement>("strong")!,
      celulas[4]!,
    ];
    return alvos.map((el) => {
      const sonda = document.createElement("span");
      sonda.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      el.prepend(sonda);
      const base = sonda.getBoundingClientRect().bottom;
      sonda.remove();
      return base;
    });
  });
  expect(bases).toHaveLength(5);
  expect(Math.max(...bases) - Math.min(...bases)).toBeLessThanOrEqual(1);
  // o documento cabe na tela; quem rola é a caixa da lista, com mais linhas do que cabem nela
  const medidas = await page.evaluate(() => ({ altura: document.documentElement.scrollHeight, tela: innerHeight }));
  expect(medidas.altura).toBeLessThanOrEqual(medidas.tela);
  expect(await caixa.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await ctx.close();
});

test("ACAB-7 1272×649: com um agente sem dado de custo, a página cabe em 649 px e o vão do total ao rodapé sai 5 px menor; a 390 a margem do rodapé não muda", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  // o agente sem dado de custo faz aparecer a linha "sem dado de custo" embaixo do total: a página passa de 649 px (654 na base)
  const linhas = agentesInventados(650).map((l, i) => (i === 0 ? { ...l, nanoUsd: null } : l));
  await page.route("**/api/agentes**", (r) => r.fulfill({ json: { rows: linhas, catalogoLido: true } }));
  await page.goto(app.url("/agentes"));
  await expect(page.locator(".agentes-total .pequeno")).toBeVisible();
  const medir = () => page.evaluate(() => ({
    altura: document.documentElement.scrollHeight,
    vao: document.querySelector("footer.rodape")!.getBoundingClientRect().top - document.querySelector(".agentes-total")!.getBoundingClientRect().bottom,
    margem: getComputedStyle(document.querySelector(".shell")!).marginBottom,
  }));
  const a = await medir();
  expect(a.altura, "altura da página a 1272 × 649").toBeLessThanOrEqual(649);
  // 16 px na caixa na base (mais a folga do texto, 20 px visuais); 11 px depois: 5 px a menos
  expect(Math.abs(a.vao - 11), "vão do total ao rodapé, na caixa").toBeLessThanOrEqual(0.5);
  await page.setViewportSize({ width: 390, height: 844 });
  expect((await medir()).margem, "a 390 a margem do rodapé não muda").toBe("16px");
  await ctx.close();
});

test("ACAB-4 tema escuro: o placeholder da busca é #A1A1AA sobre o campo #18181B", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.route("**/api/agentes**", (r) => r.fulfill({ json: { rows: [ARI, BIA], catalogoLido: true } }));
  await page.goto(app.url("/agentes"));
  await expect(page.getByRole("searchbox", { name: "Buscar" })).toHaveAttribute("placeholder", "nome, modelo, tarefa…");
  // o campo é trocado logo depois da primeira pintura: cada leitura pega o campo que está na tela, não um identificador velho
  const fundo = () => page.evaluate(() => { const el = document.querySelector<HTMLInputElement>('.agentes-busca input[type="search"]'); return el ? getComputedStyle(el).backgroundColor : "sem campo"; });
  const placeholder = () => page.evaluate(() => { const el = document.querySelector<HTMLInputElement>('.agentes-busca input[type="search"]'); return el ? getComputedStyle(el, "::placeholder").color : "sem campo"; });
  const opacidade = () => page.evaluate(() => { const el = document.querySelector<HTMLInputElement>('.agentes-busca input[type="search"]'); return el ? getComputedStyle(el, "::placeholder").opacity : "sem campo"; });
  // #A1A1AA é rgb(161, 161, 170); #18181B é rgb(24, 24, 27)
  await expect.poll(fundo).toBe("rgb(24, 24, 27)");
  await expect.poll(placeholder).toBe("rgb(161, 161, 170)");
  await expect.poll(opacidade).toBe("1");
  await ctx.close();
});

test("ACAB-5 papel no gênero do nome: SUPERVISORA Elisa e SUPERVISOR Davi em pt e es; em en não muda", async ({ browser, start }) => {
  const app = await start();
  const casos = [
    { idioma: "pt", elisa: "SUPERVISORA", davi: "SUPERVISOR" },
    { idioma: "es", elisa: TABELA_AGENTES["SUPERVISORA"]![0]!, davi: TABELA_LISTAS["SUPERVISOR"]![0]! },
    { idioma: "en", elisa: TABELA_AGENTES["SUPERVISORA"]![1]!, davi: TABELA_LISTAS["SUPERVISOR"]![1]! },
  ];
  for (const caso of casos) {
    const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
    await ctx.addCookies([{ name: "obs-idioma-escolhido", value: caso.idioma, url: app.url("/") }]);
    const page = await ctx.newPage();
    await page.route("**/api/agentes**", (r) => r.fulfill({ json: { rows: [ELISA, DAVI, ARI], catalogoLido: true } }));
    await page.goto(app.url("/agentes"));
    const tabela = page.getByRole("table").first();
    await expect(tabela.getByRole("row", { name: /Elisa da Loja Aurora/ }).locator("td").nth(1)).toHaveText(caso.elisa);
    await expect(tabela.getByRole("row", { name: /Davi da Loja Aurora/ }).locator("td").nth(1)).toHaveText(caso.davi);
    // WORKER segue igual, qualquer que seja o gênero ou o idioma
    await expect(tabela.getByRole("row", { name: /Ari da Loja Aurora/ }).locator("td").nth(1)).toHaveText("WORKER");
    await ctx.close();
  }
});
