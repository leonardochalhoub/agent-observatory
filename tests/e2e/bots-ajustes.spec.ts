// T345 bots-ajustes (eval_2): células curtas, resumo e cartões a 390 px e ordem pelo cabeçalho. Resposta de /api/bots inventada.
// Contas: tokens 3.950.000.000 = "3,95 bi"; custo total 12.350.670.000.000 nano = US$ 12.350,67; Balcão 12.345.670.000.000 = US$ 12.345,67.
// Balcão: 5 ferramentas, aparecem 3 e sobram 2; 4 projetos, aparecem 2 e sobram 2; 4 modelos, aparecem 2 e sobram 2.
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";

test.use({ viewport: { width: 1248, height: 790 } });
test.describe.configure({ timeout: 60_000 });
expect.configure({ timeout: 15_000 });

const tokens = (input: number) => ({ input, output: 0, cacheRead: 0, cacheWriteShort: 0, cacheWriteLong: 0 });
const gasto = (sessoes: number, nanoUsd: number | null, semPreco = 0, entrada = 1_000) => ({ sessoes, chamadasModelo: sessoes, tokens: sessoes ? tokens(entrada) : null, nanoUsd, semPreco });
const chamou = { sessoes: 0, chamadasModelo: 0, tokens: null, nanoUsd: null, semPreco: 0, inferidas: 0 };
const onde = (projeto: string, inferidos: number) => ({ projeto, agentes: 2, provados: 2 - inferidos, inferidos });
const linha = (nome: string, proprio: ReturnType<typeof gasto>, ultimaVez: string | null, mais: Record<string, unknown> = {}) => ({ nome, proprio, chamou, modelos: [], ultimaVez, onde: [], ferramentas: [], tarefas: [], ...mais });
const LINHAS = [
  linha("Balcão Aurora", gasto(3, 12_345_670_000_000, 8), "2026-12-19T12:00:00.000Z", {
    onde: [onde("Loja Aurora", 1), onde("Padaria Sol", 0), onde("Oficina Mar", 1), onde("Horta Norte", 0)],
    ferramentas: [["Bash", 40], ["Read", 30], ["mcp__claude_ai_Supabase-loja-aurora__execute_sql", 20], ["Write", 5], ["Grep", 4]].map(([nome, chamadas]) => ({ nome, chamadas })),
    modelos: ["claude-opus-5-6", "claude-haiku-5-5", "claude-sonnet-5-6", "claude-opus-5-5"].map((modelo) => ({ modelo, chamadas: 1, tokens: tokens(1), nanoUsd: null, semPreco: 0 })),
  }),
  linha("Estoque Sol", gasto(20, 5_000_000_000), "2026-12-20T12:00:00.000Z"),
  linha("Forno Lua", gasto(8, null), "2026-12-18T12:00:00.000Z"),
  linha("Vitrine Parada", gasto(0, null), null),
];
const RESPOSTA = { linhas: LINHAS, total: { proprio: gasto(31, 12_350_670_000_000, 8, 3_950_000_000), chamou }, orcaLido: true };

async function abre(page: Page, url: string) {
  await page.route("**/api/bots?*", (r) => r.fulfill({ json: RESPOSTA }));
  await page.goto(url);
  await expect(page.locator(".bots-lista tbody tr[data-bot]")).toHaveCount(4);
}
const ordem = (page: Page) => page.locator(".bots-lista tbody tr[data-bot]").evaluateAll((es) => es.map((e) => e.getAttribute("data-bot")!.split(" ")[0]));
const celula = (page: Page, col: string) => page.locator(`.bots-lista tr[data-bot="Balcão Aurora"] td[data-col="${col}"]`);
const numero = (page: Page, nome: string) => page.locator(`.bots-resumo [data-numero="${nome}"]`);
/** Quantas linhas de texto o elemento desenha: os topos diferentes (mais de 6 px) de cada pedaço de texto à vista. */
const linhasDeTexto = (el: Locator) =>
  el.evaluate((raiz) => {
    const topos: number[] = [];
    const anda = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let n = anda.nextNode(); n; n = anda.nextNode()) {
      const faixa = document.createRange();
      faixa.selectNodeContents(n);
      for (const r of faixa.getClientRects()) if (r.width > 1 && !topos.some((t) => Math.abs(t - r.top) <= 6)) topos.push(r.top);
    }
    return topos.length;
  });

test("BA-1: onde, como e modelos curtos, deduzidos com a legenda, e nenhuma célula passa de 3 linhas", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, altura] of [[1248, 790], [984, 662]] as const) {
    const contexto = await browser.newContext({ viewport: { width: largura, height: altura } });
    const page = await contexto.newPage();
    await abre(page, app.url("/bots"));
    await expect(celula(page, "onde")).toHaveText("Loja Aurora (1 deduzido), Padaria Sol e mais 2");
    await expect(celula(page, "como")).toHaveText("Bash, Leitura, Supabase: executar SQL e mais 2");
    await expect(celula(page, "modelos").locator("b")).toHaveText(["Opus 5.6", "Haiku 5.5"]);
    await expect(celula(page, "modelos")).toContainText("e mais 2");
    await expect(page.locator(".bots-legenda")).toContainText("o nome do projeto vem da pasta");
    for (const td of await page.locator(".bots-lista tbody td").all()) expect(await linhasDeTexto(td), `${largura}: ${await td.textContent()}`).toBeLessThanOrEqual(3);
    await contexto.close();
  }
});

test("BA-2: a 390 px os tokens do resumo saem curtos, o inteiro fica no aria-label e o custo não quebra", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, texto] of [[390, "3,95 bi"], [1248, "3.950.000.000"]] as const) {
    const contexto = await browser.newContext({ viewport: { width: largura, height: 800 } });
    const page = await contexto.newPage();
    await abre(page, app.url("/bots"));
    const dd = numero(page, "tokens").locator("dd");
    await expect(dd).toHaveAttribute("aria-label", "3.950.000.000");
    expect(await dd.innerText()).toBe(texto);
    for (const valor of [numero(page, "custo").locator(".bots-valor"), celula(page, "custo").locator(".bots-valor")]) {
      await expect(valor).toHaveText(/≈ US\$ 12\.3[45]\d,67/);
      expect(await linhasDeTexto(valor), `${largura}: custo numa linha`).toBe(1);
      expect(await valor.evaluate((e) => e.getBoundingClientRect().right <= e.closest("[data-numero], tr")!.getBoundingClientRect().right), `${largura}: custo dentro do cartão`).toBe(true);
    }
    await expect(numero(page, "custo").locator(".bots-parcial")).toHaveText("parcial (8 sem dado)");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await contexto.close();
  }
});

test("BA-3: a 390 px o cartão tem uma borda só, nome e custo no topo, rótulo à esquerda e valor à direita com filete", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: 800 });
  await abre(page, app.url("/bots"));
  const bordas = await page.locator(".bots-lista").evaluate((lista) => {
    const tr = lista.querySelector('tr[data-bot="Balcão Aurora"]')!;
    const largura = (e: Element) => getComputedStyle(e).borderTopWidth;
    const td = tr.querySelector('td[data-col="onde"]')!;
    const nome = tr.querySelector("th")!.getBoundingClientRect();
    const custo = tr.querySelector('td[data-col="custo"]')!.getBoundingClientRect();
    return {
      fora: [lista, lista.querySelector("table")!, lista.querySelector("tbody")!].map(largura),
      cartao: largura(tr),
      filete: [largura(td), getComputedStyle(td).borderLeftWidth, getComputedStyle(td).borderRightWidth],
      direita: getComputedStyle(td.querySelector(":scope > div")!).textAlign,
      sobraDireita: Math.abs(td.getBoundingClientRect().right - td.querySelector(":scope > div")!.getBoundingClientRect().right),
      topo: Math.abs(nome.top - custo.top),
      custoADireita: custo.left >= nome.right - 1,
    };
  });
  expect(bordas.fora).toEqual(["0px", "0px", "0px"]);
  expect(bordas.cartao).toBe("1px");
  expect(bordas.filete).toEqual(["1px", "0px", "0px"]);
  expect(bordas.direita).toBe("right");
  expect(bordas.sobraDireita).toBeLessThanOrEqual(1);
  expect(bordas.topo).toBeLessThanOrEqual(8);
  expect(bordas.custoADireita).toBe(true);
});

test("BA-4: o cabeçalho ordena por custo, sessões e última vez, com aria-sort e seta, na tabela e nos cartões", async ({ browser, start }) => {
  const app = await start();
  for (const largura of [1248, 390]) {
    const contexto = await browser.newContext({ viewport: { width: largura, height: 800 } });
    const page = await contexto.newPage();
    await abre(page, app.url("/bots"));
    const th = (col: string) => page.locator(`.bots-lista thead th[data-col="${col}"]`);
    await expect(th("custo")).toHaveAttribute("aria-sort", "descending");
    await expect(th("custo").locator("button .bots-seta")).toBeVisible();
    expect(await ordem(page)).toEqual(["Balcão", "Estoque", "Forno", "Vitrine"]);
    await th("custo").getByRole("button").click();
    await expect(th("custo")).toHaveAttribute("aria-sort", "ascending");
    expect(await ordem(page)).toEqual(["Estoque", "Balcão", "Forno", "Vitrine"]);
    await th("sessoes").getByRole("button").click();
    await expect(th("sessoes")).toHaveAttribute("aria-sort", "descending");
    await expect(th("custo")).not.toHaveAttribute("aria-sort");
    expect(await ordem(page)).toEqual(["Estoque", "Forno", "Balcão", "Vitrine"]);
    await th("ultima").getByRole("button").click();
    expect(await ordem(page)).toEqual(["Estoque", "Balcão", "Forno", "Vitrine"]);
    await th("ultima").getByRole("button").click();
    expect(await ordem(page)).toEqual(["Forno", "Balcão", "Estoque", "Vitrine"]);
    await contexto.close();
  }
});
