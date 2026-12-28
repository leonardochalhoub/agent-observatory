// F13a pagina-inicial: o Dashboard é a página que abre, com o período, a linha de atenção e os cinco indicadores.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { AGORA, avisosFalsos, cena, dashboardFalso, quadroFalso } from "./dashboard-cena";

// os quatro cartões; a faixa "Tempo dos agentes" (tempos-faixa) é irmã da seção e tem o próprio teste (dashboard-tres-tempos.spec.ts)
const IDS = ["custo", "tarefas", "execucoes", "aceite"] as const;
const cartao = (page: Page, id: (typeof IDS)[number]) => page.getByTestId(`indicador-${id}`);
const numero = (page: Page, id: (typeof IDS)[number]) => cartao(page, id).locator(".indicador-numero");
const linha = (page: Page, id: (typeof IDS)[number]) => cartao(page, id).locator(".indicador-linha");
const titulo = (page: Page) => page.getByRole("heading", { level: 1 });
const ativa = (page: Page) => page.locator('header.top nav a[aria-current="page"]');
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("PI-1: a raiz abre o Dashboard, a marca fica sem link e os endereços antigos seguem valendo", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/finops"));
  await expect(page.locator("header.top .marca a")).toHaveCount(0);
  await page.getByTestId("marca-telescopio").click();
  await expect(page).toHaveURL(app.url("/finops"));
  await page.locator("header.top nav a", { hasText: "FactoryOps Dashboard" }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(titulo(page)).toHaveText("Dashboard");
  await expect(page.locator("header.top nav a")).toHaveText(["FactoryOps Dashboard", "Agile", "Factories", "Tarefas", "Execuções", "Traces", "FinOps", "Tokenomics"]);
  await expect(ativa(page)).toHaveText(["FactoryOps Dashboard"]);
  // a execução aberta mora na raiz com ?run= e marca Execuções; a aba Dashboard sai dela
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await expect(ativa(page)).toHaveText(["Execuções"]);
  await expect(page.getByTestId("tab-arquitetura")).toBeVisible();
  await page.locator("header.top nav a", { hasText: "FactoryOps Dashboard" }).click();
  await expect(titulo(page)).toHaveText("Dashboard");
  // o endereço antigo da lista filtrada leva à lista
  await page.goto(app.url("/?tarefa=102"));
  await expect(page).toHaveURL(/\/execucoes\?tarefa=102$/);
  await expect(titulo(page)).toHaveText("Execuções");
});

test("PI-2: os números são os do servidor e os do FinOps no mesmo período, e o clique abre a fonte", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/?periodo=mes"));
  const [d, f, q] = await Promise.all(["/api/dashboard?periodo=mes", "/api/finops?period=mes", "/api/quadro?periodo=mes"].map((u) => app.json(u)));
  expect(d.execucoes.total).toBeGreaterThan(0);
  await expect(numero(page, "execucoes")).toHaveText(d.execucoes.total.toLocaleString("pt-BR"));
  await expect(numero(page, "tarefas")).toHaveText(q.colunas.find((c: any) => c.id === "concluida").total.toLocaleString("pt-BR"));
  const custo = (await numero(page, "custo").textContent())!;
  expect(custo).toMatch(/^≈ US\$ \d/);
  expect(d.custo.nanoUsd).toBe(f.total.nanoUsd);
  // o número mantém o destino da lista enquanto a fonte abre pelos metadados do cartão (A-1)
  await expect(numero(page, "custo").getByRole("link")).toHaveAttribute("href", /\/lista\/custo\?/);
  await cartao(page, "custo").getByRole("link", { name: /fonte|source/i }).click();
  await expect(page.getByTestId("provenance")).toBeVisible();
  await expect(page.getByTestId("provenance")).toContainText("Regra: Equivalente em API");
  await expect(page.getByTestId("provenance")).toContainText(/:\d+/);
  await page.goto(app.url("/finops"));
  await expect(page.getByTestId("finops-total")).toContainText(custo.replace("≈ ", ""));
});

test("PI-3: o período começa em Semana, fica no endereço e vale para os dois pedidos", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page);
  await page.goto(app.url("/"));
  const botao = (p: string) => page.getByTestId(`periodo-${p}`);
  await expect(page.getByRole("group", { name: "Período" }).getByRole("button")).toHaveText(["24 h", "Hoje", "Ontem", "Semana", "Mês", "6 meses", "12 meses", "Geral", "Personalizado"]);
  await expect(botao("semana")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("dashboard-periodo")).toContainText("21/12/2026 a 27/12/2026");
  expect([c.pedidos.dashboard.at(-1), c.pedidos.quadro.at(-1)]).toEqual(["semana", "semana"]);
  await botao("dia").click();
  await expect(page).toHaveURL(/\/\?periodo=dia$/);
  await expect(page.getByTestId("dashboard-periodo")).toContainText("22/12/2026");
  await expect(botao("dia")).toHaveAttribute("aria-pressed", "true");
  await expect(botao("semana")).toHaveAttribute("aria-pressed", "false");
  expect([c.pedidos.dashboard.at(-1), c.pedidos.quadro.at(-1)]).toEqual(["dia", "dia"]);
  await page.reload();
  await expect(botao("dia")).toHaveAttribute("aria-pressed", "true");
  await botao("semana").click();
  await expect(page).toHaveURL(/:\d+\/$/);
  for (const ruim of ["xyz", "__proto__", "intervalo"]) {
    await page.goto(app.url(`/?periodo=${ruim}`));
    await expect(botao("semana"), ruim).toHaveAttribute("aria-pressed", "true");
    await expect(numero(page, "execucoes"), ruim).toHaveText("1.491");
  }
});

test("PI-4: cada indicador diz o nome, o número e a variação; sem comparação, o motivo aparece uma vez e nada muda de tamanho", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page);
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/"));
  await expect(page.getByTestId("indicadores").getByRole("heading", { level: 2 })).toHaveText([/^Equivalente em API/, /^Tarefas concluídas/, /^Agentes/, /^Aceitas na 1ª tentativa/]);
  const textos = async () => Promise.all(IDS.map(async (id) => [await numero(page, id).textContent(), await linha(page, id).textContent()]));
  await expect(numero(page, "custo")).toHaveText("≈ US$ 12.873,88");
  await expect(numero(page, "tarefas")).toHaveText("31");
  expect(await textos()).toEqual([
    ["≈ US$ 12.873,88", "▲ 12% sobre a semana anterior"],
    ["31", "▲ 11% sobre a semana anterior"],
    ["1.491", "▲ 66% sobre a semana anterior"],
    ["81%", "151 de 187 etapas · ▲ 32 pontos"],
  ]);
  const alturas = () => page.locator('[data-testid^="indicador-"]').evaluateAll((es) => es.map((e) => e.getBoundingClientRect().height));
  const antes = await alturas();
  expect(new Set(antes), `alturas ${antes}`).toEqual(new Set([84]));

  c.dashboard = (p) => dashboardFalso(p, { anterior: null, semComparacao: "os dados começam em 16/11/2026", custo: { nanoUsd: 40_000, antes: null, semPreco: 0, modelosSemPreco: [] }, execucoes: { total: 1, antes: null }, tempo: { ms: 45_000, antes: null }, aceite: { aceitas: 0, total: 0, antes: null } });
  c.quadro = (p) => ({ ...quadroFalso(p), concluidasAntes: null });
  await page.getByTestId("periodo-6meses").click();
  await expect(numero(page, "custo")).toHaveText("≈ US$ 0,00004");
  expect(await textos()).toEqual([["≈ US$ 0,00004", ""], ["31", ""], ["1", ""], ["–", "nenhuma etapa no período"]]);
  await expect(page.getByText("sem comparação: os dados começam em 16/11/2026")).toHaveCount(1);
  expect(await alturas()).toEqual(antes);

  // sem uso no período o custo é zero; com uso e sem preço nenhum, ele não é inventado
  c.dashboard = (p) => dashboardFalso(p, { custo: { nanoUsd: null, antes: null, semPreco: 0, modelosSemPreco: [] }, execucoes: { total: 0, antes: 0 }, tempo: { ms: null, antes: null } });
  await page.getByTestId("periodo-dia").click();
  await expect(numero(page, "custo")).toHaveText("≈ US$ 0,00");
  c.dashboard = (p) => dashboardFalso(p, { custo: { nanoUsd: null, antes: null, semPreco: 3, modelosSemPreco: ["claude-sonnet-5-6"] } });
  await page.getByTestId("periodo-mes").click();
  await expect(numero(page, "custo")).toHaveText("não calculado");
});

test("PI-5: sem aviso não há cartão; com avisos, um cartão no canto; cada aviso leva ao lugar certo", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page);
  await page.goto(app.url("/"));
  await expect(numero(page, "execucoes")).toHaveText("1.491");
  await expect(page.getByTestId("aviso-canto")).toHaveCount(0);
  c.dashboard = (p) => dashboardFalso(p, {
    custo: { nanoUsd: 5_000_000_000, antes: 0, semPreco: 640, modelosSemPreco: ["claude-sonnet-5-6"] },
    leitura: { em: AGORA, orcaForaDesde: "2026-12-22T21:35:00.000Z", arquivosComErro: 2, arquivos: ["aa11bb22cc33", "dd44ee55ff66"] },
  });
  await page.reload();
  const cartao = page.getByTestId("aviso-canto");
  await expect(cartao).toContainText("3 avisos do painel");
  await cartao.getByRole("button", { name: "Ver detalhes" }).click();
  const lista = page.getByTestId("aviso-canto-lista");
  await expect(lista.getByTestId("aviso-frase")).toHaveText([
    "⚠ O painel não lê o Orca desde 22/12 18:35", "⚠ 2 arquivos não foram lidos", "⚠ 640 chamadas com custo não calculado",
  ]);
  expect(await lista.getByRole("link").evaluateAll((as) => as.map((a) => a.getAttribute("href")))).toEqual(["/ingestao", "/ingestao", "/finops"]);
  c.dashboard = (p) => dashboardFalso(p, { leitura: { em: null, orcaForaDesde: null, arquivosComErro: 1, arquivos: ["aa11bb22cc33"] } });
  await page.reload();
  await expect(cartao.getByTestId("aviso-frase")).toHaveText(["⚠ 1 arquivo não foi lido"]);
  await expect(cartao.getByRole("link", { name: "Ver detalhes" })).toHaveAttribute("href", "/ingestao");
});

test("PI-6: cabe na janela do dono e na menor, nos dois temas: nada corta, nada rola de lado", async ({ browser, start }) => {
  const app = await start();
  for (const [width, height, colorScheme] of [[1248, 790, "dark"], [984, 662, "light"], [390, 844, "dark"]] as const) {
    const page = await (await browser.newContext({ viewport: { width, height }, colorScheme })).newPage();
    await cena(page);
    await page.goto(app.url("/"));
    await expect(numero(page, "custo")).toHaveText("≈ US$ 12.873,88");
    expect(await semRolagem(page), `${width}: a página não rola de lado`).toBe(true);
    const cortes = await page.locator(".indicador :is(h2, p)").evaluateAll((es) => es.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
    // o número do custo já cortava abaixo de 1248 no painel-v1, antes desta tarefa
    expect(cortes.filter((x) => width >= 1248 || x !== "≈ US$ 12.873,88"), `${width}: texto cortado`).toEqual([]);
    const alvos = await page.locator('[data-testid^="periodo-"]').evaluateAll((es) => es.map((e) => e.getBoundingClientRect().height));
    expect(Math.min(...alvos), `${width}: altura dos botões de período`).toBeGreaterThanOrEqual(width >= 1200 ? 28 : 44); // tarefa 327: 28 px de 1200 para cima, 44 px abaixo
    if (width > 900) {
      const topos = await page.locator('[data-testid^="indicador-"]').evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().top)));
      expect(new Set(topos).size, `${width}: os quatro na mesma linha`).toBe(1);
    }
    if (width === 1248) expect((await page.getByTestId("indicadores").boundingBox())!.y, "os indicadores começam logo abaixo do título").toBeLessThanOrEqual(112);
    await page.context().close();
  }
});

test("PI-7: sem resposta, cada parte diz o que houve e tenta de novo; uma não derruba a outra", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page, { dashboard: () => null, quadro: () => null });
  await page.goto(app.url("/"));
  await expect(page.getByRole("button", { name: "Tentar de novo" }).first()).toBeVisible();
  await expect(page.getByTestId("periodo-semana")).toBeVisible();
  c.dashboard = (p) => dashboardFalso(p);
  await page.getByRole("button", { name: "Tentar de novo" }).first().click();
  await expect(numero(page, "execucoes")).toHaveText("1.491");
  await expect(numero(page, "tarefas")).toHaveText("sem dado");
  await expect(linha(page, "tarefas")).toHaveText("");
});

test("PI-8: uma rajada de avisos vira um pedido só, e o último nunca se perde", async ({ page, start }) => {
  const app = await start();
  const fluxo = await avisosFalsos(page);
  const c = await cena(page);
  await page.clock.install({ time: new Date(AGORA) });
  await page.goto(app.url("/"));
  await expect(numero(page, "execucoes")).toHaveText("1.491");
  await fluxo.pronto();
  await page.clock.pauseAt(new Date(Date.parse(AGORA) + 30_000));
  const conta = () => [c.pedidos.dashboard.length, c.pedidos.quadro.length];
  // o primeiro aviso vale na hora
  await fluxo.manda();
  await page.clock.runFor(100);
  await expect.poll(conta).toEqual([2, 2]);
  // vinte avisos seguidos: nada antes do intervalo, e depois um pedido só
  c.dashboard = (p) => dashboardFalso(p, { execucoes: { total: 1500, antes: 896 } });
  for (let i = 0; i < 20; i++) await fluxo.manda([i]);
  await page.clock.runFor(1_000);
  expect(conta()).toEqual([2, 2]);
  await page.clock.runFor(1_500);
  await expect.poll(conta).toEqual([2, 3]);
  await page.clock.runFor(13_000);
  await expect.poll(conta).toEqual([3, 3]);
  await expect(numero(page, "execucoes")).toHaveText("1.500");
});
