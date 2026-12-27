// Folha quadro-de-projeto (tarefa 333, R-4 a R-8): o quadro da aba Agile lido como projeto, e o link entre os dois quadros.
// Dados inventados ("Loja Aurora"). Rotas simuladas. Relógio: 24/12/2026 12:00 em São Paulo (quinta).
// Sprint 26: 14/12 a 25/12, aberta. Sprint 25: 30/11 a 11/12, fechada, com a 106 entre as feitas.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { cartao, cena as cenaDashboard, type Colunas, quadroFalso } from "./dashboard-cena";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 120_000 });
expect.configure({ timeout: 15_000 });

const FABRICA = "loja-aurora";
const AGORA = "2026-12-24T12:00:00-03:00";
const BOT = "Mestre Padeiro";
type Col = "planejada" | "andamento" | "esperando" | "erro" | "concluida";
interface H {
  numero: number;
  titulo: string;
  epico: string | null;
  coluna: Col;
  pontos: number | null;
  dias: number | null;
  terminada: string | null;
  nano: number | null;
}
const h = (numero: number, titulo: string, epico: string | null, coluna: Col, pontos: number | null, dias: number | null, nano: number | null, terminada: string | null = null): H => ({ numero, titulo, epico, coluna, pontos, dias, nano, terminada });
const BASE: H[] = [
  h(101, "Pagamento na hora", "EP-1", "andamento", 8, 1, 124_500_000_000),
  h(102, "Carrinho salvo", "EP-1", "esperando", 5, 5, 38_200_000_000),
  h(103, "Estoque ao vivo", "EP-2", "concluida", null, 1, null, "2026-12-23T12:00:00-03:00"),
  h(104, "Manual da entrega", null, "andamento", 1, null, 7_350_000_000),
  h(105, "Frete por região", "EP-2", "andamento", 3, 2, 4_100_000_000),
  h(106, "Aviso ao cliente", "EP-2", "concluida", 5, 2, 61_750_000_000, "2026-12-22T12:00:00-03:00"),
];
const EPICOS = ["Checkout sem atrito", "Catálogo confiável", "Vitrine de outono"].map((nome, i) => ({ chave: `EP-${i + 1}`, factory: FABRICA, nome, objetivo: "Objetivo inventado.", cor: "rosa" }));
const COD: Record<Col, string> = { planejada: "criado", andamento: "andamento", esperando: "esperando", erro: "falhou", concluida: "concluido" };
const chave = (n: number) => `LAU-${n}`;
/** Minutos previsto e real, os da aba Desempenho. A 104 não tem nenhum dos dois. */
const TEMPOS = {
  "101": { previstoMin: 150, realMin: 120, aberta: true },
  "102": { previstoMin: 45, realMin: null, aberta: true },
  "103": { previstoMin: 150, realMin: 180, aberta: false },
  "105": { previstoMin: null, realMin: 40, aberta: true },
  "106": { previstoMin: 45, realMin: 30, aberta: false },
};

async function prepara(page: Page, historias: H[] = BASE) {
  await page.clock.setFixedTime(new Date(AGORA));
  const lugar = new Map<string, number>();
  const doAgile = historias.map((x) => {
    lugar.set(x.coluna, (lugar.get(x.coluna) ?? 0) + 1);
    const desde = x.dias === null ? null : new Date(Date.parse(AGORA) - x.dias * 86_400_000).toISOString();
    return {
      numero: x.numero, chave: chave(x.numero), titulo: x.titulo, epico: x.epico, factory: FABRICA, coluna: x.coluna, esperaVoce: false, bot: BOT,
      pontos: x.pontos === null ? null : { valor: x.pontos, origem: "estimado", porque: null, etapas: null }, comentarios: 0, comecouEm: null, mexidaEm: AGORA,
      terminadaEm: x.terminada, lugar: lugar.get(x.coluna), revisao: false, estado: { codigo: COD[x.coluna], texto: x.coluna }, desde, pedidaEm: "2026-12-18T09:00:00-03:00", medidoMin: null, comparacao: null,
    };
  });
  await page.route(/\/api\/agile(\?.*)?$/, (r) => r.fulfill({ json: { factories: [{ id: FABRICA, nome: "Loja Aurora", sigla: "LAU" }], epicos: EPICOS, historias: doAgile, avisos: [], ordem: { versao: 1, lista: [] }, faixas: {} } }));
  const custos = Object.fromEntries(historias.filter((x) => x.nano !== null).map((x) => [x.numero, x.nano]));
  await page.route(/\/api\/agile\/trabalho(\?.*)?$/, (r) => r.fulfill({ json: { custos, parciais: [102], tempos: TEMPOS, epicos: {}, passagens: {} } }));
  await page.route(/\/api\/agile\/sprints(\?.*)?$/, (r) =>
    r.fulfill({
      json: {
        factory: FABRICA, aberta: { ano: 2026, numero: 26, iniciouEm: "2026-12-14T12:00:00Z" }, proxima: null,
        revisoes: [{ ano: 2026, numero: 25, fechouEm: "2026-12-11T20:00:00Z", feitas: [{ numero: 106, titulo: "Aviso ao cliente", pontos: 5 }], naoTerminadas: [] }],
        // a 105 fica fora da sprint aberta; a 106 é da fechada
        membros: historias.filter((x) => x.numero !== 105 && x.numero !== 106).map((x) => ({ numero: x.numero, depois: false })),
      },
    }),
  );
  await page.route(/\/api\/siglas(\?.*)?$/, (r) => r.fulfill({ json: { chaves: Object.fromEntries(historias.map((x) => [x.numero, chave(x.numero)])) } }));
  const colunas: Colunas = { planejada: [], andamento: [], esperando: [], erro: [], concluida: [] };
  for (const x of historias) colunas[x.coluna].push(cartao(x.numero, x.titulo, COD[x.coluna], x.coluna, 60, { bot: BOT }));
  await cenaDashboard(page, { quadro: () => quadroFalso("semana", colunas) });
}

type Start = (o: { env: Record<string, string> }) => Promise<{ url: (c: string) => string }>;
async function sobe(start: Start) {
  const dir = mkdtempSync(join(tmpdir(), "quadro-projeto-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  return start({ env: { OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA } });
}

const painel = (page: Page) => page.locator("section.quadro");
const item = (page: Page, n: number) => painel(page).locator(`li.quadro-item[data-item="${n}"]`);
const link = (page: Page, n: number) => painel(page).locator(`[data-testid="quadro-cartao"][data-numero="${n}"]`);
const somaEpico = (page: Page, e: string) => painel(page).locator(`[data-testid="soma-epico"][data-epico="${e}"]:visible`);
const total = (page: Page) => painel(page).locator('[data-testid="soma-total"]:visible');
/** Os números de cada coluna, na ordem da tela. */
const situacoes = async (page: Page) => {
  const r: Record<string, number[]> = {};
  for (const c of ["planejada", "andamento", "esperando", "erro", "concluida"]) {
    const onde = page.url().includes("/agile") ? `.qe-cel[data-situacao="${c}"]` : `section[data-testid="coluna-${c}"]`;
    r[c] = (await page.locator(`${onde} [data-testid="quadro-cartao"]`).evaluateAll((es) => es.map((e) => Number((e as HTMLElement).dataset.numero)))).sort((a, b) => a - b);
  }
  return r;
};

test("QP-1 o cartão diz situação, tempo previsto e real, data com sprint, pontos, dias parado e valor, sem agente, modelo nem token", async ({ page, start }) => {
  const app = await sobe(start);
  await prepara(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/agile?visao=quadro&sprint=tudo"));
  await expect(page.getByRole("heading", { name: "Quadro do projeto" })).toBeVisible();
  for (const t of ["Em andamento", /Tempo previsto 2\sh\s30 · real 2\sh \(em aberto\)/, "Data prevista 25/12/2026 · real em aberto", "8 pontos", "parado há 1 dia", /≈\sUS\$\s124,50 investidos/]) await expect(item(page, 101)).toContainText(t);
  await expect(item(page, 102)).toContainText("parado há 5 dias");
  await expect(item(page, 102).locator("[data-alerta]")).toContainText("parado há 5 dias");
  await expect(item(page, 102)).toContainText("(parcial)");
  await expect(item(page, 101).locator("[data-alerta]")).toHaveCount(0);
  for (const t of [/Tempo previsto 2\sh\s30 · real 3\sh/, "Data prevista 25/12/2026 · real 23/12/2026", "Pontos: sem dado", "Valor investido: sem dado"]) await expect(item(page, 103)).toContainText(t);
  await expect(item(page, 103)).not.toContainText("parado");
  await expect(item(page, 103)).not.toContainText("atrasou");
  await expect(item(page, 104)).toContainText("parado há: sem dado");
  await expect(item(page, 104)).toContainText("1 ponto");
  await expect(item(page, 102)).toContainText(/Tempo previsto 45\smin · real sem dado/);
  await expect(item(page, 104)).toContainText("Tempo previsto sem dado · real sem dado");
  // sem sprint não há linha de data, só a do tempo
  await expect(item(page, 105)).toContainText(/Tempo previsto sem dado · real 40\smin \(em aberto\)/);
  await expect(item(page, 105).getByTestId("cartao-datas")).toHaveCount(0);
  for (const t of ["Data prevista 11/12/2026 · real 22/12/2026", "atrasou 11 dias"]) await expect(item(page, 106)).toContainText(t);
  await page.getByRole("button", { name: "Project Manager" }).click();
  for (const n of BASE.map((x) => x.numero)) {
    const tudo = await item(page, n).evaluate((e) => `${(e as HTMLElement).innerText} ${[...e.querySelectorAll("[aria-label],[title]")].map((x) => `${x.getAttribute("aria-label")} ${x.getAttribute("title")}`).join(" ")}`);
    expect(tudo, `cartão ${n}`).not.toMatch(/agente|modelo|token|Mestre Padeiro/i);
    await expect(item(page, n).locator(".agile-bot"), `cartão ${n}`).toHaveCount(0);
  }
});

test("QP-2 a soma por épico e no total é a das histórias à vista, e o que falta é dito", async ({ page, start }) => {
  const app = await sobe(start);
  await prepara(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/agile?visao=quadro&sprint=tudo"));
  await expect(somaEpico(page, "EP-1")).toContainText(/2 histórias · ≈\sUS\$\s162,70 \(parcial\) · 13 pontos/);
  await expect(somaEpico(page, "EP-2")).toContainText(/3 histórias · ≈\sUS\$\s65,85 \(parcial: 1 sem dado\) · 8 pontos \(parcial: 1 sem dado\)/);
  await expect(somaEpico(page, "sem")).toContainText(/1 história · ≈\sUS\$\s7,35 · 1 ponto/);
  await expect(total(page)).toContainText(/Total: 6 histórias · ≈\sUS\$\s235,90 \(parcial: 1 sem dado\) · 22 pontos \(parcial: 1 sem dado\)/);
  await page.getByRole("searchbox", { name: "Buscar épico, história ou responsável" }).fill("Frete");
  await expect(total(page)).toContainText(/Total no filtro: 1 história · ≈\sUS\$\s4,10 · 3 pontos/);
  await page.getByRole("searchbox", { name: "Buscar épico, história ou responsável" }).fill("Estoque ao vivo");
  await expect(total(page)).toContainText(/Total no filtro: 1 história · valor: sem dado · pontos: sem dado/);
});

test("QP-3 a 390 px a soma vem antes dos cartões, os links têm 44 px e nada estoura nos três idiomas", async ({ page, start }) => {
  const app = await sobe(start);
  await prepara(page);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [idioma, ver, soma] of [["pt", "Ver nas tarefas", "Total"], ["es", "Ver en tareas", "Total"], ["en", "View in tasks", "Total"]] as const) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    await page.goto(app.url("/agile?visao=quadro&sprint=tudo"));
    await expect(item(page, 101)).toContainText(ver);
    await expect(total(page)).toContainText(soma);
    for (const e of ["EP-1", "EP-2", "sem"]) await expect(somaEpico(page, e), `${idioma} ${e}`).toBeVisible();
    const fimDoTotal = (await total(page).boundingBox())!;
    expect(fimDoTotal.y + fimDoTotal.height, idioma).toBeLessThanOrEqual((await link(page, 101).boundingBox())!.y);
    for (const l of [item(page, 101).getByTestId("link-tarefas"), page.getByTestId("ver-tarefas")]) expect((await l.boundingBox())!.height, idioma).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), idioma).toBeLessThanOrEqual(0);
    expect(await item(page, 101).evaluate((li) => [...li.querySelectorAll("*")].filter((e) => !e.closest(".sr-only") && e.getBoundingClientRect().right > li.getBoundingClientRect().right + 1).length), idioma).toBe(0);
    await page.goto(app.url("/"));
    await expect(item(page, 101).getByTestId("link-projeto")).toBeAttached();
    expect((await item(page, 101).getByTestId("link-projeto").boundingBox())!.height, idioma).toBeGreaterThanOrEqual(44);
    expect((await page.getByTestId("ver-projeto").boundingBox())!.height, idioma).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), idioma).toBeLessThanOrEqual(0);
  }
});

test("QP-4 nos dois temas Em andamento é o azul do painel, e o valor da soma é 600 14px na cor do texto forte", async ({ page, start }) => {
  const app = await sobe(start);
  await prepara(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  for (const tema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    await page.goto(app.url("/agile?visao=quadro"));
    await expect(total(page)).toBeVisible();
    const cor = (css: string) => page.evaluate((c) => { const e = document.body.appendChild(document.createElement("i")); e.style.color = c; const r = getComputedStyle(e).color; e.remove(); return r; }, css);
    const azul = await cor("var(--chart-1)");
    await expect(item(page, 101).locator('[data-testid="cartao-situacao"] i'), tema).toHaveCSS("color", azul);
    expect(await painel(page).locator('.quadro-coluna[data-coluna="andamento"]').evaluate((e) => getComputedStyle(e).boxShadow), tema).toContain(azul);
    const valor = total(page).getByTestId("soma-valor");
    await expect(valor).toHaveCSS("font-weight", "600");
    await expect(valor).toHaveCSS("font-size", "14px");
    await expect(valor).toHaveCSS("color", await cor("var(--color-ink)"));
    await expect(total(page), tema).toHaveCSS("color", await cor("var(--color-muted)"));
  }
});

test("QP-5 os dois quadros dão as mesmas tarefas nas mesmas situações, e o link vai e volta", async ({ page, start }) => {
  const app = await sobe(start);
  await prepara(page);
  await page.setViewportSize({ width: 1272, height: 1200 });
  await page.goto(app.url("/agile?visao=quadro&sprint=tudo"));
  await expect(link(page, 101)).toBeVisible();
  const noProjeto = await situacoes(page);
  await item(page, 101).getByRole("link", { name: "Ver nas tarefas: LAU-101" }).click();
  await expect(page).toHaveURL(/\/\?(.*&)?historia=101/);
  await expect(link(page, 101)).toBeFocused();
  await expect(page.locator('nav a[aria-current="page"]').first()).toHaveText("FactoryOps Dashboard");
  expect(await situacoes(page)).toEqual(noProjeto);
  const caixa = async (id: string) => (await item(page, 101).getByTestId(id).boundingBox())!;
  const l = await caixa("link-projeto");
  for (const id of ["quadro-titulo", "sigla", "cartao-tirar"]) {
    const o = await caixa(id);
    expect(l.x < o.x + o.width && o.x < l.x + l.width && l.y < o.y + o.height && o.y < l.y + l.height, `o link não cobre ${id}`).toBe(false);
  }
  await item(page, 101).getByRole("link", { name: "Ver no projeto: LAU-101" }).click();
  await expect(page).toHaveURL(/\/agile\?.*visao=quadro.*historia=101|\/agile\?.*historia=101.*visao=quadro/);
  await expect(link(page, 101)).toBeFocused();
  // por teclado: o topo do Dashboard ainda desce os links enquanto carrega, e um clique de mouse pode cair fora
  await page.getByTestId("ver-tarefas").press("Enter");
  await expect(page.getByRole("heading", { name: "Quadro Kanban" })).toBeVisible();
  await page.getByTestId("ver-projeto").press("Enter");
  await expect(page.getByRole("heading", { name: "Quadro do projeto" })).toBeVisible();
  await page.goto(app.url(`/agile?visao=quadro&factory=${FABRICA}`));
  await expect(item(page, 101).getByTestId("link-tarefas")).toHaveAttribute("href", /factory=loja-aurora/);
});

test("QP-6 o link para uma história escondida a revela no projeto: fora da sprint, além das três, faixa fechada, épico pronto e filtro guardado", async ({ page, start }) => {
  const app = await sobe(start);
  const mais = [201, 202, 203, 204].map((n) => h(n, `Ajuste ${n}`, "EP-1", "planejada", 1, 1, null));
  await prepara(page, [...BASE.filter((x) => x.epico !== "EP-2"), h(103, "Estoque ao vivo", "EP-2", "concluida", null, 1, null, "2026-12-23T12:00:00-03:00"), h(105, "Frete por região", null, "andamento", 3, 2, null), ...mais, h(301, "Placa da vitrine", "EP-3", "planejada", 2, 1, null)]);
  await page.addInitScript(() => sessionStorage.setItem("obs-filtro:agile:andamento", "zzz"));
  await page.setViewportSize({ width: 1272, height: 649 });
  for (const n of [105, 204, 301, 103, 101]) {
    await page.goto(app.url(`/agile?visao=quadro&historia=${n}`));
    await expect(link(page, n), `história ${n}`).toBeFocused();
    await expect(link(page, n), `história ${n}`).toBeInViewport();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(app.url("/agile?visao=quadro&historia=103"));
  await expect(link(page, 103)).toBeFocused();
  await expect(link(page, 103)).toBeInViewport();
});

test("QP-7 o link para um cartão recolhido das tarefas o revela, no computador e a 390 px", async ({ page, start }) => {
  const app = await sobe(start);
  await prepara(page, [1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => h(400 + i, `Ajuste ${i}`, "EP-1", "planejada", 1, 1, null)).concat(BASE));
  for (const [width, height] of [[1272, 649], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(app.url("/?historia=409"));
    await expect(link(page, 409), `${width}`).toBeFocused();
    await expect(link(page, 409), `${width}`).toBeInViewport();
  }
});

// Ajustes do quadro de projeto (folha quadro-projeto-ajustes, B-1 a B-7). Mesmas rotas simuladas e mesma cena das QP acima.
const faixaDe = (page: Page, nome: string) => painel(page).locator("section.qe-faixa").filter({ has: page.locator(".qe-faixa-cab b", { hasText: new RegExp(`^${nome}$`) }) });
/** Texto de um elemento com os espaços normalizados (o `textContent` não põe espaço entre elementos). */
const texto = async (loc: Locator) => ((await loc.textContent()) ?? "").replace(/\s+/g, " ").trim();

test("AJ-1 (B-1, R-1): a sigla vem no começo do nome do cartão, na linha do título, e não abaixo dele", async ({ page, start }) => {
  const app = await sobe(start);
  await prepara(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/agile?visao=quadro&sprint=tudo"));
  const titulo = item(page, 101).locator('[data-testid="quadro-titulo"]');
  const sigla = titulo.locator(".agile-chave");
  await expect(sigla).toHaveText("LAU-101");
  expect(await texto(titulo), "a sigla antes do título, com um espaço").toMatch(/^LAU-101 Pagamento na hora/);
  // a sigla está na primeira linha do título: a caixa dela começa a menos de 20 px do topo da caixa do título
  const [s, t] = [(await sigla.boundingBox())!, (await titulo.boundingBox())!];
  expect(s.y - t.y, "sigla na primeira linha do título").toBeLessThan(20);
  await expect(item(page, 101).locator(".qe-alto .agile-chave"), "nenhuma sigla abaixo do título").toHaveCount(0);
});

test("AJ-2 (B-2, R-1): o cabeçalho de cada épico começa pela sigla, com um espaço de texto, e o nome fica no <b>", async ({ page, start }) => {
  const app = await sobe(start);
  await prepara(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/agile?visao=quadro&sprint=tudo"));
  for (const [chave, nome] of [["EP-1", "Checkout sem atrito"], ["EP-2", "Catálogo confiável"]] as const) {
    const cab = faixaDe(page, nome).locator(".qe-faixa-cab");
    await expect(cab.locator("b"), chave).toHaveText(nome);
    expect(await texto(cab), chave).toMatch(new RegExp(`^${chave} ${nome}`));
  }
});

test("AJ-3 (B-3): história concluída não diz (em aberto), mesmo que o servidor a mande como aberta; em andamento continua dizendo", async ({ page, start }) => {
  const app = await sobe(start);
  await prepara(page);
  // o servidor manda a 103 (concluída) como aberta: é o defeito da prévia (relatório 333, item 2); a rota mais nova vence a de prepara
  await page.route(/\/api\/agile\/trabalho(\?.*)?$/, (r) => r.fulfill({ json: { custos: {}, parciais: [], tempos: { ...TEMPOS, "103": { previstoMin: 150, realMin: 180, aberta: true } }, epicos: {}, passagens: {} } }));
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/agile?visao=quadro&sprint=tudo"));
  await expect(item(page, 103)).toContainText(/Tempo previsto 2\sh\s30 · real 3\sh/);
  await expect(item(page, 103)).not.toContainText("(em aberto)");
  await expect(item(page, 101)).toContainText(/real 2\sh \(em aberto\)/);
});

test("AJ-4 (B-4): a soma do épico fica na linha do nome, no cabeçalho da faixa, e não depois dos cartões", async ({ page, start }) => {
  const app = await sobe(start);
  await prepara(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/agile?visao=quadro&sprint=tudo"));
  const faixa = faixaDe(page, "Checkout sem atrito");
  const cab = faixa.locator(".qe-faixa-cab");
  // nome · N histórias · valor · pontos, numa linha só: o nome é o <b>, e a soma vem depois dele com " · "
  expect(await texto(cab), "linha do nome").toMatch(/Checkout sem atrito · 2 histórias · ≈\sUS\$\s162,70 \(parcial\) · 13 pontos/);
  const soma = somaEpico(page, "EP-1");
  await expect(soma).toBeVisible();
  expect(await soma.evaluate((e) => !!e.closest(".qe-faixa-cab")), "soma dentro do cabeçalho da faixa").toBe(true);
  const [c, s] = [(await cab.boundingBox())!, (await soma.boundingBox())!];
  const meio = s.y + s.height / 2;
  expect(meio, "a soma está na altura do cabeçalho").toBeGreaterThanOrEqual(c.y);
  expect(meio).toBeLessThanOrEqual(c.y + c.height);
  if (await faixa.locator(".quadro-grade").count()) {
    const grade = (await faixa.locator(".quadro-grade").boundingBox())!;
    expect(s.y + s.height, "a soma vem antes dos cartões").toBeLessThanOrEqual(grade.y);
  }
});

test("AJ-5 (B-5, prova 1272 × 649): o total fica no alto, na linha de Quadro do projeto, e o total e a soma do primeiro épico se veem sem rolar", async ({ page, start }) => {
  const app = await sobe(start);
  await prepara(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/agile?visao=quadro&sprint=tudo"));
  await expect(total(page)).toBeVisible();
  const cab = (await painel(page).locator(".quadro-cab").boundingBox())!;
  expect(await total(page).evaluate((e) => !!e.closest(".quadro-cab")), "total dentro do cabeçalho do quadro").toBe(true);
  const t = (await total(page).boundingBox())!;
  expect(t.y + t.height / 2, "total na altura de Quadro do projeto").toBeGreaterThanOrEqual(cab.y);
  expect(t.y + t.height / 2).toBeLessThanOrEqual(cab.y + cab.height);
  // 649 px de janela: a conta é a caixa dentro de 0 a 649, sem rolar
  for (const caixa of [t, (await somaEpico(page, "EP-1").boundingBox())!]) {
    expect(caixa.y, "começa dentro da janela").toBeGreaterThanOrEqual(0);
    expect(caixa.y + caixa.height, "termina dentro da janela de 649 px").toBeLessThanOrEqual(649);
  }
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("AJ-6 (B-6): as abas da aba Agile têm a mesma borda, altura e letra em todas as visões", async ({ page, start }) => {
  const app = await sobe(start);
  await prepara(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/agile?visao=quadro&sprint=tudo"));
  const botoes = page.locator(".agile-visoes button");
  const n = await botoes.count();
  expect(n).toBeGreaterThanOrEqual(3);
  for (let i = 0; i < n; i++) {
    await botoes.nth(i).click();
    await expect(botoes.nth(i), `visão ${i}`).toHaveAttribute("aria-pressed", "true");
    const medidas = await botoes.evaluateAll((es) => es.map((e) => { const c = getComputedStyle(e); return `${c.borderTopWidth} ${c.borderTopStyle} ${Math.round(e.getBoundingClientRect().height)}px ${c.fontSize}`; }));
    expect([...new Set(medidas)], `visão ${i}`).toEqual(["0px none 28px 13px"]);
  }
});

test("AJ-7 (B-7): em Épicos, Fechar todos fica na linha da busca de 1248 a 1300 px", async ({ page, start }) => {
  const app = await sobe(start);
  await prepara(page);
  await page.goto(app.url("/agile?visao=epicos"));
  const todos = page.locator(".agile-todos");
  const busca = page.locator(".agile-busca").first();
  await expect(todos).toBeVisible();
  // a largura muda sem recarregar; com o mínimo de 220 px o botão cai em 1248 (faltam poucos pixels), com 200 px cabe
  for (let largura = 1248; largura <= 1300; largura += 4) {
    await page.setViewportSize({ width: largura, height: 649 });
    const [a, b] = [(await todos.boundingBox())!, (await busca.boundingBox())!];
    expect(Math.abs(a.y - b.y), `largura ${largura} px`).toBeLessThan(4);
  }
});
