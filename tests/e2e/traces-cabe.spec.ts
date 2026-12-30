// F15b traces-cabe: a tabela de Traces cabe na janela do dono sem cortar nada; ordem por seletor com botão de sentido; "Só com erro" com alvo de 44 px. Dados sintéticos pela rota mockada, com os textos mais longos que aparecem no dado real.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { token } from "./telas";

const NOMES = ["Página da tarefa: arquitetura primeiro e nenhum sem dado sem motivo", "Bot Professor de Factory Engineering", "Escola: mural por Lição, com as fotos de quem participou de cada aula", "executor-de-nome-sem-espaco-que-nao-quebra-em-lugar-nenhum · c1"];
const TAREFAS = ["Página da tarefa: arquitetura primeiro e nenhum sem dado sem motivo", null, "Marca da barra de XP passa por cima da bolinha", null];
const linha = (i: number) => ({
  id: 9400 + i, name: NOMES[i % 4], papel: ["sub-worker", "supervisor", "juiz", "worker"][i % 4], especialista: ["agentspec:dev:shell-script-specialist", null, "claude-best-practices-specialist", "especialista-telas"][i % 4],
  project: ["agent-observatory", "bot professor-de-factory-engineering", "escola-sem-diploma", "tarefa não identificada"][i % 4], tarefa: TAREFAS[i % 4], semProva: i % 4 === 3 ? "pasta temporária sem folha registrada" : null,
  model: ["claude-sonnet-5-5", "gpt-5.6-luna", "claude-haiku-5-5", null][i % 4], effort: ["medium", "xhigh", "high", null][i % 4], temperature: ["1,0 · padrão fixo da API", "padrão do provedor · não ajustável no Codex", "1,0 · padrão fixo da API", "não registrado"][i % 4],
  startedAt: new Date(Date.UTC(2026, 11, 13, 12) - i * 3_600_000).toISOString(), endedAt: null, durationMs: [105_900_000, 38_000, 963_000, 3_599_000][i % 4],
  tokens: [1_234_567_890, 12, 5_729_382, null][i % 4], nanoUsd: [3_120_410_000_000, 20_000, 700_000_000, null][i % 4], spans: [12_345, 1, 150, 2][i % 4], tools: [3_210, 1, 46, 0][i % 4], errors: [1_003, 1, 0, 0][i % 4],
  status: ["done", "running", "failed", "idle"][i % 4],
});
const OPCOES = { tarefas: ["Folha A"], projetos: ["repo-a"], modelos: ["claude-haiku-5-5", "claude-sonnet-5-5"] };
async function cena(page: Page, pedidos: URLSearchParams[] = []) {
  await page.route("**/api/traces?*", (route) => {
    pedidos.push(new URL(route.request().url()).searchParams);
    return route.fulfill({ json: { total: 3339, count: 3339, rows: Array.from({ length: 30 }, (_, i) => linha(i)), opcoes: OPCOES, stats: { traces: 3339, spans: 215_588, tokens: 11_200_000_000, nanoUsd: 3_120_410_000_000, durationMs: 14_013_480_000, tools: 70_000, errors: 9_380 } } });
  });
}
const linhas = (page: Page) => page.getByTestId("trace-linha");
const ordem = (page: Page) => page.getByLabel("Ordem", { exact: true });
const janela = { do_dono: [1248, 790], menor: [984, 662] } as const;

test("TCB-1: na janela do dono e na menor, nos dois temas, a tabela cabe sem rolar, nada é cortado e o axe não acusa nada", async ({ browser, start }) => {
  const app = await start();
  for (const [w, h] of Object.values(janela))
    for (const colorScheme of ["dark", "light"] as const) {
      const page = await (await browser.newContext({ colorScheme, viewport: { width: w, height: h } })).newPage();
      await cena(page);
      await page.goto(app.url("/traces"));
      await expect(linhas(page)).toHaveCount(30);
      const m = await page.getByTestId("traces-rolagem").evaluate((caixa) => {
        const cortado: string[] = [];
        for (const td of [...caixa.querySelectorAll<HTMLElement>("thead th, tbody tr:nth-child(-n+4) td")].filter((c) => c.checkVisibility())) {
          const c = td.getBoundingClientRect();
          const textos = document.createTreeWalker(td, NodeFilter.SHOW_TEXT);
          for (let t = textos.nextNode(); t; t = textos.nextNode()) {
            const pai = t.parentElement!;
            if (!t.textContent!.trim() || !pai.checkVisibility()) continue;
            const faixa = document.createRange(); faixa.selectNodeContents(t);
            const r = faixa.getBoundingClientRect();
            if (r.left < c.left - 0.5 || r.right > c.right + 0.5) cortado.push(`fora da célula: ${t.textContent}`);
            // só o nome e a tarefa param na 2ª linha, e o texto inteiro fica no title
            const preso = pai.closest<HTMLElement>("[title]");
            if (pai.scrollHeight > pai.clientHeight + 1 && pai.clientHeight > 0 && getComputedStyle(pai).overflow === "hidden" && !(preso?.title === pai.textContent && pai.clientHeight >= 34)) cortado.push(`cortado: ${t.textContent}`);
            if (getComputedStyle(pai).textOverflow === "ellipsis" && pai.scrollWidth > pai.clientWidth) cortado.push(`com reticências: ${t.textContent}`);
          }
        }
        return { cortado, rola: caixa.scrollWidth - caixa.clientWidth, pagina: document.documentElement.scrollWidth - innerWidth };
      });
      expect(m, `${w} ${colorScheme}`).toEqual({ cortado: [], rola: 0, pagina: 0 });
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]!.html.slice(0, 90)}`), `${w} ${colorScheme}`).toEqual([]);
      await page.context().close();
    }
});

test("TCB-2: a primeira linha aparece logo abaixo dos filtros, com o contador na linha da busca", async ({ browser, start }) => {
  const app = await start();
  for (const [[w, h], teto] of [[janela.do_dono, 262], [janela.menor, 366]] as const) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    await cena(page);
    await page.goto(app.url("/traces"));
    await expect(page.getByTestId("traces-contador")).toHaveText("30 de 3.339 traces");
    expect((await linhas(page).first().boundingBox())!.y, `${w}: primeira linha`).toBeLessThanOrEqual(teto);
    const [conta, busca] = [(await page.getByTestId("traces-contador").boundingBox())!, (await page.getByRole("searchbox").boundingBox())!];
    expect(Math.abs(conta.y + conta.height / 2 - busca.y - busca.height / 2), `${w}: contador na linha da busca`).toBeLessThanOrEqual(3);
    expect(conta.x, `${w}: contador à direita da busca`).toBeGreaterThan(busca.x + busca.width);
    expect(Math.round(conta.x + conta.width), `${w}: encostado à direita`).toBe(w - 24);
    await page.context().close();
  }
});

test("TCB-3: na janela menor, a duração desce para baixo do início e os tokens para baixo do custo, e o título diz isso", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/traces"));
  const titulos = () => page.locator("thead th").evaluateAll((l) => l.filter((e) => e.checkVisibility()).map((e) => (e as HTMLElement).innerText.replace(/\s+/g, " ").replace(/ [↓↑]/, "").trim()));
  await expect(linhas(page)).toHaveCount(30);
  expect(await titulos()).toEqual(["Agente", "Tarefa / Projeto", "Modelo · esforço", "Início", "Duração", "Tokens", "Custo", "Estado", "Atividade"]);
  const l0 = linhas(page).nth(2);
  await expect(l0.getByTestId("trace-tokens")).toBeVisible();
  await page.setViewportSize({ width: 984, height: 662 });
  expect(await titulos()).toEqual(["Agente", "Tarefa / Projeto", "Modelo · esforço", "Início · duração", "Custo · tokens", "Estado", "Atividade"]);
  await expect(l0.getByTestId("trace-tokens")).toBeHidden();
  const celulas = await l0.locator("td").evaluateAll((l) => l.filter((e) => e.checkVisibility()).map((e) => (e as HTMLElement).innerText.replace(/\s+/g, " ").trim()));
  expect(celulas[3]).toMatch(/^13\/12 07:00 16 min 03 s$/);
  expect(celulas[4]).toBe("≈ US$ 0,70 5.729.382");
});

test("TCB-4: a lista Ordem e o botão de sentido mandam na tabela, no pedido e na URL, e seguem o clique no cabeçalho", async ({ page, start }) => {
  const app = await start();
  const pedidos: URLSearchParams[] = [];
  await cena(page, pedidos);
  await page.goto(app.url("/traces"));
  await expect(linhas(page)).toHaveCount(30);
  const ultima = () => [pedidos.at(-1)?.get("sort"), pedidos.at(-1)?.get("dir")].join(":");
  const COSTUME = ["Mais recentes", "Mais demorados", "Mais tokens", "Mais caros", "Mais spans", "Mais ferramentas", "Mais erros", "Nome (A–Z)"];
  const inverter = page.getByRole("button", { name: "Inverter a ordem" });
  await expect(ordem(page).locator("option")).toHaveText(COSTUME);
  await expect(inverter).toHaveText("↓");
  // erros, spans e ferramentas não têm mais coluna própria: a ordem por eles é a daqui
  await ordem(page).selectOption("Mais erros");
  await expect.poll(ultima).toBe("erros:desc");
  await expect(page).toHaveURL(/\/traces\?sort=erros&dir=desc$/);
  await inverter.click();
  await expect.poll(ultima).toBe("erros:asc");
  await expect(inverter).toHaveText("↑");
  await expect(ordem(page).locator("option:checked")).toHaveText("Menos erros");
  await expect(ordem(page).locator("option")).toHaveCount(COSTUME.length + 1);
  // o clique no cabeçalho aparece no seletor
  const custo = page.getByRole("columnheader", { name: "Custo" });
  await custo.getByRole("button").click();
  await expect(ordem(page).locator("option:checked")).toHaveText("Mais caros");
  await custo.getByRole("button").click();
  await expect(custo).toHaveAttribute("aria-sort", "ascending");
  await expect(ordem(page).locator("option:checked")).toHaveText("Mais baratos");
  await ordem(page).selectOption("Mais recentes");
  await expect(page).toHaveURL(/\/traces$/);
  await expect(ordem(page).locator("option")).toHaveText(COSTUME);
  // o endereço guardado abre na mesma ordem
  await page.goto(app.url("/traces?sort=nome&dir=desc"));
  await expect(ordem(page).locator("option:checked")).toHaveText("Nome (Z–A)");
  await expect.poll(ultima).toBe("nome:desc");
});

test("TCB-5: erros embaixo do estado, com ✕ e cor só quando há erro; spans e ferramentas juntos em Atividade", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces"));
  await expect(linhas(page).nth(0).getByTestId("trace-erros")).toHaveText("✕ 1.003 erros");
  await expect(linhas(page).nth(1).getByTestId("trace-erros")).toHaveText("✕ 1 erro");
  await expect(linhas(page).nth(2).getByTestId("trace-erros")).toHaveText("0 erros");
  await expect(linhas(page).nth(0).getByTestId("trace-atividade")).toHaveText(/^12\.345 spans\s*3\.210 ferramentas$/);
  await expect(linhas(page).nth(1).getByTestId("trace-atividade")).toHaveText(/^1 span\s*1 ferramenta$/);
  const cor = (i: number) => linhas(page).nth(i).getByTestId("trace-erros").evaluate((e) => getComputedStyle(e).color);
  expect(await cor(2)).toBe(await token(page, "--color-muted", "color"));
  expect(await cor(0)).not.toBe(await cor(2));
});

test("TCB-6: Só com erro é uma caixa de 20 px com ✓, e o rótulo inteiro, de 44 px de altura, a marca", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  for (const [w, h] of [[1248, 790], [390, 800]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(app.url("/traces"));
    await expect(linhas(page)).toHaveCount(30); // o rótulo vem pronto do servidor: sem a lista, o clique chega antes de a página responder
    if (w === 390) await page.getByRole("button", { name: "Filtros", exact: true }).click();
    const rotulo = page.locator("label", { hasText: "Só com erro" });
    const caixa = rotulo.getByRole("checkbox");
    await rotulo.scrollIntoViewIfNeeded();
    const r = (await rotulo.boundingBox())!;
    expect(r.height, `${w}: alvo`).toBeGreaterThanOrEqual(44);
    const desenho = () => caixa.evaluate((e) => { const s = getComputedStyle(e, "::before"); return { w: s.width, h: s.height, marca: s.content.includes("✓"), fundo: s.backgroundColor }; });
    expect(await desenho()).toEqual({ w: "20px", h: "20px", marca: false, fundo: await token(page, "--color-subtle") });
    // na borda de baixo do rótulo, longe do desenho
    await page.mouse.click(r.x + r.width - 4, r.y + r.height - 3);
    await expect(caixa, `${w}: marca pelo rótulo`).toBeChecked();
    expect(await desenho()).toEqual({ w: "20px", h: "20px", marca: true, fundo: await token(page, "--accent") });
  }
  // a mesma caixa nas outras telas que têm o filtro
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/execucoes"));
  const outra = page.getByTestId("run-filtros").getByRole("checkbox").first();
  await expect(outra).toBeVisible();
  expect(await outra.evaluate((e) => getComputedStyle(e, "::before").width)).toBe("20px");
});

test("TCB-7: a linha sob o mouse, ou com o foco do teclado, muda inteira; o nome em foco tem sublinhado e contorno de 2 px", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/traces"));
  const alvo = linhas(page).nth(1);
  const fundos = () => alvo.locator("td").evaluateAll((l) => [...new Set(l.map((e) => getComputedStyle(e).backgroundColor))]);
  const destaque = await token(page, "--color-subtle");
  expect(await fundos()).not.toContain(destaque);
  await alvo.locator("td").last().hover();
  expect(await fundos()).toEqual([destaque]);
  await page.mouse.move(5, 5);
  expect(await fundos()).not.toContain(destaque);
  await linhas(page).nth(0).getByRole("link").focus();
  await page.keyboard.press("Tab");
  // título cortado da linha 1 é botão focável (dica no foco): o Tab para nele antes de chegar ao nome da linha 2
  const titulo = linhas(page).nth(0).locator('[data-testid="trace-tarefa"][role="button"]');
  if ((await titulo.count()) > 0 && (await titulo.evaluate((e) => e === document.activeElement))) await page.keyboard.press("Tab");
  const nome = alvo.getByRole("link");
  await expect(nome).toBeFocused();
  expect(await fundos()).toEqual([destaque]);
  expect(await nome.evaluate((e) => { const s = getComputedStyle(e); return [s.outlineStyle, s.outlineWidth, s.textDecorationLine, s.textDecorationThickness]; })).toEqual(["solid", "2px", "underline", "2px"]);
});

test("TCB-8: a grade tem só linhas horizontais, mais fracas que a borda dos controles", async ({ browser, start }) => {
  const app = await start();
  const page = await (await browser.newContext({ colorScheme: "light", viewport: { width: 1248, height: 790 } })).newPage();
  await cena(page);
  await page.goto(app.url("/traces"));
  await expect(linhas(page)).toHaveCount(30);
  const bordas = await page.locator('[data-testid="traces-rolagem"] :is(th, tbody tr:first-child td)').evaluateAll((l) => l.map((e) => { const s = getComputedStyle(e); return [s.borderLeftWidth, s.borderRightWidth, s.borderTopWidth, s.borderBottomWidth, s.borderBottomColor].join(" "); }));
  expect(new Set(bordas).size).toBe(1);
  expect(bordas[0]).toMatch(/^0px 0px 0px 1px /);
  expect(bordas[0]).not.toContain(await token(page, "--color-border"));
  await page.context().close();
});
