// A sigla antes do nome da tarefa no Dashboard e nas Factories (tarefa 333, folha 1). /api/siglas e as telas são
// respostas inventadas ("Loja Aurora"); só o SG-E5 lê a rota do servidor.
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { AGORA, cena, TITULO_LONGO } from "./dashboard-cena";

const CHAVES = { "7": "LAU-7", "20": "LAU-20", "21": "21", "502": "LAU-502", "511": "LAU-511", "512": "512" };
const siglas = (page: Page) => page.route("**/api/siglas*", (r) => r.fulfill({ json: { chaves: CHAVES } }));
const um = (page: Page, n: number) => page.locator(`[data-testid="quadro-cartao"][data-numero="${n}"]`);

/** A sigla é o irmão logo antes do alvo. */
const antesDe = (alvo: Locator) => alvo.locator('xpath=preceding-sibling::*[1][@data-testid="sigla"]');
/** O desenho pedido: mono 12px/500, na cor muted, inteira (sem reticências nem corte). */
const desenho = (sigla: Locator) =>
  sigla.evaluate((e) => {
    const css = getComputedStyle(e);
    const prova = document.body.appendChild(document.createElement("span"));
    prova.style.color = "var(--color-muted)";
    const muted = getComputedStyle(prova).color;
    prova.remove();
    return { mono: /mono/i.test(css.fontFamily), tamanho: css.fontSize, peso: css.fontWeight, muted: css.color === muted, reticencias: css.textOverflow === "ellipsis", cortada: e.scrollWidth > e.clientWidth + 1 };
  });
const PEDIDO = { mono: true, tamanho: "12px", peso: "500", muted: true, reticencias: false, cortada: false };
const emCima = async (sigla: Locator, titulo: Locator) => {
  const [s, t] = [(await sigla.boundingBox())!, (await titulo.boundingBox())!];
  return s.y + s.height <= t.y + 1;
};
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("SG-E1: no quadro do Dashboard a sigla vem antes do título, em linha própria; sem factory, só o número", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, altura, tema] of [[1272, 649, "dark"], [984, 662, "light"], [390, 844, "dark"]] as const) {
    const page = await (await browser.newContext({ viewport: { width: largura, height: altura }, colorScheme: tema })).newPage();
    await cena(page);
    await siglas(page);
    await page.goto(app.url("/"));
    // até 900 px o quadro mostra uma coluna por vez
    if (largura <= 900) await page.getByTestId("aba-andamento").click();
    const cartao = um(page, 511);
    const sigla = antesDe(cartao.locator(".quadro-cabeca"));
    await expect(sigla, `${largura}`).toHaveText("LAU-511");
    await expect(cartao.getByTestId("quadro-titulo"), "o título não muda").toHaveText("Corrigir o filtro de período da lista");
    expect(await desenho(sigla), `${largura} ${tema}`).toEqual(PEDIDO);
    expect(await emCima(sigla, cartao.getByTestId("quadro-titulo")), "linha própria").toBe(true);
    await expect(cartao).toHaveAccessibleName(/^LAU-511 ?Corrigir o filtro de período da lista/);
    // a 649 px de altura o 512 pode ficar atrás de "Ver todas": abre a coluna, sem mudar a janela pedida (R-8)
    const mais = page.getByTestId("coluna-andamento").getByTestId("coluna-mais");
    if ((await um(page, 512).count()) === 0) await mais.click();
    const sem = um(page, 512).getByTestId("sigla");
    await expect(sem.locator('[aria-hidden="true"]')).toHaveText("512");
    await expect(sem.locator(".sr-only")).toHaveText("tarefa 512, sem factory");
    await expect(um(page, 512)).toHaveAccessibleName(/^tarefa 512, sem factory/);
    // número que /api/siglas não conhece: nada antes do título
    await expect(um(page, 513).getByTestId("quadro-titulo")).toBeVisible();
    await expect(um(page, 513).getByTestId("sigla")).toHaveCount(0);
    expect(await semRolagem(page), `${largura}: sem rolagem lateral`).toBe(true);
    await page.context().close();
  }
});

test("SG-E2: a sigla do cartão com título longo fica inteira e o botão de tirar não passa por cima dela; em es e en o nome falado muda", async ({ browser, start }) => {
  const app = await start();
  for (const [idioma, falado] of [["es", "tarea 512, sin factory"], ["en", "task 512, no factory"]] as const) {
    // aqui não se mede altura: a janela é alta para o 502 e o 512 estarem à vista
    const contexto = await browser.newContext({ viewport: { width: 1272, height: 1000 } });
    await contexto.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    const page = await contexto.newPage();
    await cena(page);
    await siglas(page);
    await page.goto(app.url("/"));
    await expect(um(page, 512).getByTestId("sigla").locator(".sr-only")).toHaveText(falado);
    const cartao = um(page, 502);
    await expect(cartao.getByTestId("quadro-titulo")).toHaveText(TITULO_LONGO);
    await cartao.hover();
    const item = page.locator('[data-testid="quadro-item"][data-item="502"]');
    const botao = (await item.getByTestId("cartao-tirar").boundingBox())!;
    // o texto da sigla, não a caixa dela: a linha pode ir até a borda
    const texto = await cartao.getByTestId("sigla").evaluate((e) => {
      const r = document.createRange();
      r.selectNodeContents(e);
      const c = r.getBoundingClientRect();
      return { x: c.x, y: c.y, width: c.width, height: c.height };
    });
    expect(texto.x + texto.width <= botao.x || texto.y + texto.height <= botao.y || botao.y + botao.height <= texto.y).toBe(true);
    await contexto.close();
  }
});

test("SG-E3: na lista de tarefas concluídas o nome começa pela sigla", async ({ page, start }) => {
  const app = await start();
  await siglas(page);
  await page.route("**/api/lista?*", (r) =>
    r.fulfill({ json: { linhas: [{ numero: 511, titulo: "Rever a vitrine", factoryId: "aurora", fim: AGORA }, { numero: 512, titulo: "Tarefa avulsa", factoryId: "sem-factory", fim: AGORA }], total: { n: 2 } } }),
  );
  await page.goto(app.url("/lista/tarefas?periodo=semana"));
  const primeiras = page.getByTestId("lista").locator("tbody tr > td:first-child");
  await expect(primeiras).toHaveCount(2);
  await expect(primeiras.nth(0).locator(":scope > :first-child")).toHaveAttribute("data-testid", "sigla");
  await expect(primeiras.nth(0)).toHaveText(/^LAU-511\s*Rever a vitrine$/);
  await expect(primeiras.nth(1).getByTestId("sigla").locator(".sr-only")).toHaveText("tarefa 512, sem factory");
  await expect(primeiras.nth(1)).toContainText("Tarefa avulsa");
});

test("SG-E4: nas Factories a sigla vem na frase do agora, na lista de tarefas e no fluxo; lição não ganha sigla", async ({ page, start }) => {
  const app = await start();
  const marcos = { pedida: null, comecou: null, esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: null, cancelada: null };
  const tarefa = (numero: number, titulo: string, agora: boolean) => ({ numero, titulo, estado: "in_progress", atualizadaEm: AGORA, execucoes: 1, agora, marcos });
  const base = { resumo: "Loja inventada.", repos: ["horta"], agentesAgora: 0, ultimaAtividade: null, concluidas: 0, execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 } };
  const horta = { ...base, id: "horta", nome: "Factory Horta", estado: "trabalhando", agentesAgora: 1, ultimaAtividade: AGORA, tarefas: [tarefa(20, "Canteiro novo", true), tarefa(21, "Rega por horário", false)] };
  const sem = { ...base, id: "sem-factory", nome: "Sem factory", estado: "parada", tarefas: [] };
  const item = (n: number, texto: string) => ({ texto, href: `/tarefas/${n}`, worker: null, especialista: null, desde: null });
  const etapas = Object.fromEntries(["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release", "retorno", "supervisor"].map((id) => {
    const itens = id === "pedido" ? [item(7, "Placa da entrada")] : id === "retorno" ? [item(7, "Regar cedo evita perda")] : [];
    return [id, { n: itens.length, parcial: false, itens }];
  }));
  await siglas(page);
  await page.route(/\/api\/factories\?/, (r) => r.fulfill({ json: { periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" }, avisos: [], factories: [horta], sem } }));
  await page.route("**/api/factories/fluxo*", (r) => r.fulfill({ json: { periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" }, registro: "lido", etapas } }));
  await page.goto(app.url("/factories/horta"));

  const frase = page.getByRole("region", { name: "Agora" }).getByRole("link", { name: "Canteiro novo" });
  await expect(antesDe(frase)).toHaveText("LAU-20");

  const linhas = page.getByTestId("factory-tarefa");
  const titulo = linhas.nth(0).locator(".factory-tarefa-titulo");
  await expect(antesDe(titulo)).toHaveText("LAU-20");
  await expect(titulo).toHaveText("Canteiro novo");
  expect(await desenho(antesDe(titulo))).toEqual(PEDIDO);
  expect(await emCima(antesDe(titulo), titulo), "linha própria").toBe(true);
  await expect(linhas.nth(1).getByTestId("sigla").locator(".sr-only")).toHaveText("tarefa 21, sem factory");

  const lista = page.getByTestId("fluxo-lista");
  await page.getByTestId("fluxo-etapa-pedido").click();
  await expect(lista.getByRole("listitem").locator(":scope > :first-child")).toHaveText("LAU-7");
  await expect(lista.getByRole("link", { name: "Placa da entrada" })).toHaveAttribute("href", "/tarefas/7");
  await page.getByTestId("fluxo-etapa-retorno").click();
  await expect(lista).toContainText("Regar cedo evita perda");
  await expect(lista.getByTestId("sigla")).toHaveCount(0);
});

test("SG-E5: /api/siglas responde do servidor; se falha, o cartão mostra o título sem sigla", async ({ page, start }) => {
  const app = await start();
  expect(await app.json("/api/siglas")).toEqual({ chaves: {} });
  await cena(page);
  let falhas = 0;
  await page.route("**/api/siglas*", (r) => {
    falhas++;
    return r.fulfill({ status: 500, json: { erro: "falha de propósito" } });
  });
  await page.goto(app.url("/"));
  await expect(um(page, 511).getByTestId("quadro-titulo")).toHaveText("Corrigir o filtro de período da lista");
  await expect.poll(() => falhas).toBeGreaterThan(0);
  await expect(page.getByTestId("sigla")).toHaveCount(0);
});
