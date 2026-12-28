// factories-cartoes-leves (tarefa 324): o que só o navegador prova. Dados inventados.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const factory = (id: string, over: Record<string, unknown> = {}) => ({
  id, nome: `Loja ${id}`, resumo: "Vende frutas.", repos: [id], estado: "parada", agentesAgora: 0, ultimaAtividade: "2026-11-10T15:30:00Z",
  tarefas: [], concluidas: 0, execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 }, ...over,
});
const LONGO = "Cuida do estoque, das entregas, das trocas, do caixa e da vitrine da loja, e avisa quando falta fruta. ".repeat(4).trim();
const CORPO = {
  periodo: { chave: "semana", rotulo: "09/11/2026 a 15/11/2026" }, avisos: [] as string[],
  factories: [
    factory("aurora", { estado: "trabalhando", agentesAgora: 1, resumo: LONGO, tarefas: [{ numero: 7, titulo: "Etiquetar as caixas", estado: "in_progress", atualizadaEm: null, execucoes: 1, agora: true }], listas: { execucoes: 2, traces: 3 } }),
    factory("boreal", { estado: "trabalhando", agentesAgora: 2 }),
    factory("cais"),
  ],
  sem: factory("sem-factory", { nome: "Sem factory", listas: { execucoes: 1, traces: 0 } }),
};

async function abre(browser: any, app: any, { largura = 1272, tema = "dark", movimento = "no-preference" }: { largura?: number; tema?: "dark" | "light"; movimento?: "reduce" | "no-preference" } = {}) {
  const page: Page = await (await browser.newContext({ colorScheme: tema, reducedMotion: movimento, viewport: { width: largura, height: 790 } })).newPage();
  await page.route("**/api/factories*", (r) => r.fulfill({ json: CORPO }));
  await page.goto(app.url("/factories"));
  await expect(page.getByTestId("factory-cartao")).toHaveCount(3);
  return page;
}
const brilhos = (page: Page) =>
  page.locator('.fac-exec[data-estado="andamento"]').evaluateAll((els) => els.map((e) => {
    const s = getComputedStyle(e, "::after");
    return { nome: s.animationName, tempo: s.animationDuration, opacidade: s.opacity };
  }));

test("CL-5 cartão sem preenchimento nem barra: a cor fica na borda do exemplo de execução, com tempos diferentes", async ({ browser, start }) => {
  const app = await start();
  for (const tema of ["dark", "light"] as const) {
    const page = await abre(browser, app, { tema });
    const cartoes = await page.getByTestId("factory-cartao").evaluateAll((cs) => cs.map((c) => {
      const s = getComputedStyle(c);
      return { fundo: s.backgroundColor, esquerda: s.borderLeftWidth, cima: s.borderTopWidth, mesma: s.borderLeftColor === s.borderTopColor };
    }));
    // o fundo é a tinta a 3%: o alfa sai no fim da cor calculada
    for (const c of cartoes) expect(c, tema).toEqual({ fundo: expect.stringMatching(/(, |\/ )0\.03\)$/), esquerda: "1px", cima: "1px", mesma: true });
    const exec = page.locator('.fac-exec[data-estado="andamento"]').first();
    await expect(exec).not.toContainText("Em andamento");
    // borda na cor cheia do estado (--run-t: #7FD8FF no escuro, #06719C no claro)
    expect(await exec.evaluate((e) => getComputedStyle(e).borderTopColor), tema).toMatch(tema === "dark" ? /127, 216, 255\)|0\.498\d* 0\.847\d* 1\)$/ : /6, 113, 156\)|0\.023\d* 0\.443\d* 0\.611\d*\)$/);
    if (tema === "dark") expect(await exec.evaluate((e) => getComputedStyle(e, "::after").boxShadow)).toMatch(/\/ 0\.6\) 0px 0px 16px 2px$/);
    await expect(exec.getByRole("link", { name: "Etiquetar as caixas" })).toHaveAttribute("href", "/tarefas/7");
    expect(await exec.evaluate((e) => getComputedStyle(e, "::after").boxShadow), tema).not.toBe("none");
    const b = await brilhos(page);
    expect(b.map((x) => x.nome !== "none"), tema).toEqual([true, true]);
    expect(new Set(b.map((x) => x.tempo)).size, tema).toBe(2);
    await page.context().close();
  }
});

test("CL-6 com movimento reduzido ou com a pausa do painel, nada anima e o brilho fica em 0,7", async ({ browser, start }) => {
  const app = await start();
  const reduzido = await abre(browser, app, { movimento: "reduce" });
  expect((await brilhos(reduzido)).map(({ nome, opacidade }) => [nome, opacidade])).toEqual([["none", "0.7"], ["none", "0.7"]]);
  expect(await reduzido.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation && a.playState === "running").length)).toBe(0);
  const pausado = await abre(browser, app);
  // o atributo é o que a pílula "Pausar atualização" e o botão "Pausar movimento" põem na página
  await pausado.evaluate(() => document.documentElement.toggleAttribute("data-pausado", true));
  expect((await brilhos(pausado)).map(({ nome, opacidade }) => [nome, opacidade])).toEqual([["none", "0.7"], ["none", "0.7"]]);
});

test("CL-7 descrição inteira até 3 linhas, depois Mostrar tudo; o cartão não é um link inteiro", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app);
  const cartao = page.getByTestId("factory-cartao").first();
  const resumo = cartao.getByTestId("factory-resumo");
  const altura = () => resumo.evaluate((e) => ({ visivel: e.clientHeight, linha: parseFloat(getComputedStyle(e).lineHeight), corta: e.scrollHeight > e.clientHeight + 1 }));
  const antes = await altura();
  expect(antes.corta).toBe(true);
  expect(antes.visivel).toBeLessThanOrEqual(antes.linha * 3 + 1);
  const botao = cartao.getByRole("button", { name: "Mostrar tudo" });
  await expect(botao).toHaveAttribute("aria-expanded", "false");
  await botao.click();
  await expect(cartao.getByRole("button", { name: "Mostrar menos" })).toHaveAttribute("aria-expanded", "true");
  expect((await altura()).corta).toBe(false);
  await expect(page.getByTestId("factory-cartao").nth(2).getByRole("button")).toHaveCount(0);
  const caixa = (await page.getByTestId("factory-cartao").nth(2).boundingBox())!;
  await page.mouse.click(caixa.x + caixa.width - 8, caixa.y + caixa.height - 8);
  await expect(page).toHaveURL(app.url("/factories"));
});

test("CL-8 sem vazios e sem rolagem lateral; alvos de 24 px, ou 44 px abaixo de 1200", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, alvo] of [[1272, 24], [984, 44], [390, 44]] as const) {
    const page = await abre(browser, app, { largura });
    const m = await page.evaluate(() => ({
      rola: document.documentElement.scrollWidth > innerWidth,
      // o cartão parado fica da altura do que tem dentro: sem esticar até o vizinho e sem linha reservada
      esticados: [...document.querySelectorAll('[data-testid="factory-cartao"]')].filter((c) => {
        const fim = Math.max(...[...c.children].map((f) => f.getBoundingClientRect().bottom));
        return c.getBoundingClientRect().bottom - fim > 22; // padding 20 + borda 1 + folga 1
      }).length,
      baixos: [...document.querySelectorAll<HTMLElement>('[data-testid="factory-lista"] a, [data-testid="factory-fora"] a')].map((a) => a.offsetHeight),
    }));
    expect({ rola: m.rola, esticados: m.esticados }, `${largura}`).toEqual({ rola: false, esticados: 0 });
    for (const a of m.baixos) expect(a, `${largura}`).toBeGreaterThanOrEqual(alvo);
    await page.context().close();
  }
});

test("CL-9 as colunas empilham os cartões a 16 px, sem buraco sob o mais curto", async ({ browser, start }) => {
  const app = await start();
  for (const largura of [984, 390]) {
    const page = await abre(browser, app, { largura });
    const vaos = await page.getByTestId("factory-cartao").evaluateAll((cs) => {
      const caixas = cs.map((c) => c.getBoundingClientRect()).sort((a, b) => a.left - b.left || a.top - b.top);
      return caixas.slice(1).flatMap((c, i) => (Math.round(c.left) === Math.round(caixas[i]!.left) ? [Math.round(c.top - caixas[i]!.bottom)] : []));
    });
    expect(vaos.length, `${largura}`).toBeGreaterThan(0);
    for (const v of vaos) expect(v, `${largura}`).toBe(16);
    await page.context().close();
  }
});

test("CL-10 a 984 os links de 44 px não abrem a entrelinha nem afastam o nome do selo", async ({ browser, start }) => {
  const page = await abre(browser, await start(), { largura: 984 });
  const cartao = page.getByTestId("factory-cartao").first();
  const m = await cartao.evaluate((c) => {
    const nome = c.querySelector("h2")!.getBoundingClientRect();
    const exec = c.querySelector<HTMLElement>(".fac-exec")!;
    const s = getComputedStyle(exec);
    return {
      // linha do nome: 24 px; do nome ao selo, só o gap de 14 px do cartão
      nome: Math.round(nome.height) % 24,
      ateOSelo: Math.round(c.querySelector('[data-testid="factory-estado"]')!.getBoundingClientRect().top - nome.bottom),
      // caixa = linhas de 18 px + 10 + 10 de respiro
      sobra: (exec.clientHeight - 20) % 18,
      quebra: s.getPropertyValue("text-wrap"),
      alvos: [...c.querySelectorAll<HTMLElement>("h2 a, .fac-exec a")].map((a) => a.offsetHeight >= 44),
    };
  });
  expect(m).toEqual({ nome: 0, ateOSelo: 14, sobra: 0, quebra: "pretty", alvos: [true, true] });
});
