// Tarefa 381: no celular (390 × 844) o primeiro cartão do Quadro Agile aparece sem rolar.
// Dados inventados ("Loja Aurora"). Rotas simuladas. Relógio: 24/12/2026 12:00 em São Paulo.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { cartao, cena as cenaDashboard, type Colunas, quadroFalso } from "./dashboard-cena";

test.use({ timezoneId: "America/Sao_Paulo", viewport: { width: 390, height: 844 } });
test.describe.configure({ timeout: 120_000 });

const FABRICA = "loja-aurora";
const AGORA = "2026-12-24T12:00:00-03:00";
const BOT = "Mestre Padeiro";
const EPICOS = ["Checkout sem atrito na loja do centro", "Catálogo confiável"].map((nome, i) => ({ chave: `EP-${i + 1}`, factory: FABRICA, nome, objetivo: "Objetivo inventado.", cor: "rosa" }));
const COD = { planejada: "criado", andamento: "andamento", esperando: "esperando", erro: "falhou", concluida: "concluido" } as const;
type Col = keyof typeof COD;
// números grandes de propósito: a soma quebra em duas linhas, como no site no ar
const HISTORIAS = Array.from({ length: 24 }, (_, i) => {
  const coluna: Col = i < 8 ? "andamento" : i < 16 ? "planejada" : "esperando";
  return { numero: 101 + i, coluna, epico: i % 3 === 2 ? "EP-2" : "EP-1", pontos: i % 4 === 3 ? null : 13 };
});

async function prepara(page: Page, aberta: boolean) {
  await page.clock.setFixedTime(new Date(AGORA));
  const desde = new Date(Date.parse(AGORA) - 5 * 86_400_000).toISOString();
  const historias = HISTORIAS.map((h, i) => ({
    numero: h.numero, chave: `LAU-${h.numero}`, titulo: `Ajustar o aviso da fornada da manhã ${h.numero}`, epico: h.epico, factory: FABRICA, coluna: h.coluna, esperaVoce: false, bot: BOT,
    pontos: h.pontos === null ? null : { valor: h.pontos, origem: "estimado", porque: null, etapas: null }, comentarios: 0, comecouEm: null, mexidaEm: AGORA,
    terminadaEm: null, lugar: i + 1, revisao: false, estado: { codigo: COD[h.coluna], texto: h.coluna }, desde, pedidaEm: desde, medidoMin: null, comparacao: null,
  }));
  await page.route(/\/api\/agile(\?.*)?$/, (r) => r.fulfill({ json: { factories: [{ id: FABRICA, nome: "Loja Aurora", sigla: "LAU" }], epicos: EPICOS, historias, avisos: [], ordem: { versao: 1, lista: [] }, faixas: {} } }));
  const custos = Object.fromEntries(HISTORIAS.filter((h) => h.numero % 3).map((h) => [h.numero, 124_500_000_000]));
  await page.route(/\/api\/agile\/trabalho(\?.*)?$/, (r) => r.fulfill({ json: { custos, parciais: [], tempos: {}, epicos: {}, passagens: {} } }));
  await page.route(/\/api\/agile\/sprints(\?.*)?$/, (r) =>
    r.fulfill({
      json: {
        factory: FABRICA,
        aberta: aberta ? { ano: 2026, numero: 26, iniciouEm: "2026-12-14T12:00:00Z" } : null,
        proxima: aberta ? null : { ano: 2026, numero: 26, inicio: "2026-12-14", fim: "2026-12-25" },
        revisoes: [],
        // a última fica fora: a sprint aberta mostra o botão "Fora da sprint"; na planejada todas podem entrar
        membros: HISTORIAS.slice(0, -1).map((h) => ({ numero: h.numero, depois: false })),
      },
    }),
  );
  await page.route(/\/api\/siglas(\?.*)?$/, (r) => r.fulfill({ json: { chaves: Object.fromEntries(HISTORIAS.map((h) => [h.numero, `LAU-${h.numero}`])) } }));
  const colunas: Colunas = { planejada: [], andamento: [], esperando: [], erro: [], concluida: [] };
  for (const h of HISTORIAS) colunas[h.coluna].push(cartao(h.numero, `Tarefa ${h.numero}`, COD[h.coluna], h.coluna, 60, { bot: BOT }));
  await cenaDashboard(page, { quadro: () => quadroFalso("semana", colunas) });
}

type Start = (o: { env: Record<string, string> }) => Promise<{ url: (c: string) => string }>;
async function abre(page: Page, start: Start, aberta = false) {
  const dir = mkdtempSync(join(tmpdir(), "quadro-altura-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  const app = await start({ env: { OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA } });
  await prepara(page, aberta);
  await page.goto(app.url(`/agile?visao=quadro&factory=${FABRICA}`));
  await expect(primeiro(page)).toBeVisible();
  await expect(page.getByTestId("sprint-abre")).toContainText("26");
  return app;
}

const painel = (page: Page) => page.locator("section.quadro");
const primeiro = (page: Page) => painel(page).locator('.qe-cel[data-situacao="andamento"] [data-testid="quadro-cartao"]').first();
const caixa = async (l: Locator) => (await l.boundingBox())!;
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const aberta of [false, true]) {
  test(`B-1 o primeiro cartão começa até y=760, por épico e no quadro geral (sprint ${aberta ? "aberta" : "planejada"})`, async ({ page, start }) => {
    await abre(page, start, aberta);
    for (const visao of ["Por épico", "Quadro geral"]) {
      await page.getByRole("button", { name: visao, exact: true }).click();
      const y = (await caixa(primeiro(page))).y + (await page.evaluate(() => window.scrollY));
      expect(y, visao).toBeLessThanOrEqual(760);
    }
  });
}

test("B-2, B-4, B-5, B-6, B-9 as alturas de cada faixa do alto", async ({ page, start }) => {
  await abre(page, start);
  const busca = await caixa(page.locator(".agile-busca"));
  const visao = await caixa(page.locator("select.agile-visao"));
  expect(visao.y, "busca e visão na mesma linha").toBeCloseTo(busca.y, 0);
  expect(Math.max(busca.height, visao.height)).toBeCloseTo(44, 0);
  expect((await caixa(painel(page).locator(".quadro-cab"))).height, "resumo").toBeLessThanOrEqual(72);
  expect((await caixa(painel(page).getByTestId("ver-tarefas"))).height).toBeGreaterThanOrEqual(44);
  expect((await caixa(painel(page).locator(".qe-cabs"))).height, "cabeçalho da coluna").toBeLessThanOrEqual(44);
  expect((await caixa(painel(page).locator(".quadro-abas"))).height, "abas").toBeLessThanOrEqual(44);
  expect((await caixa(painel(page).locator(".qe-faixa-cab").first())).height, "faixa do épico").toBeLessThanOrEqual(52);
  for (const b of ["Quadro geral", "Por épico"]) expect((await caixa(page.getByRole("button", { name: b, exact: true }))).height).toBeCloseTo(44, 0);
});

test("B-3 sprint e papéis ficam num botão de 44 px que abre e fecha", async ({ page, start }) => {
  await abre(page, start);
  const botao = page.getByTestId("sprint-abre");
  const pm = page.getByRole("button", { name: "Project Manager", exact: true });
  const barra = page.locator(".agenda-topo");
  await expect(botao).toHaveAttribute("aria-expanded", "false");
  await expect(botao).toHaveText("Sprint 26 · Scrum Master");
  expect((await caixa(botao)).height).toBeCloseTo(44, 0);
  await expect(pm).toBeHidden();
  await expect(barra).toBeHidden();
  await expect(page.locator(".sq-vazia")).toBeHidden();
  await botao.click();
  await expect(botao).toHaveAttribute("aria-expanded", "true");
  await expect(barra).toBeVisible();
  await expect(page.locator(".sq-vazia")).toBeVisible();
  await pm.click();
  await expect(botao).toHaveText("Sprint 26 · Project Manager");
  await botao.click();
  await expect(pm).toBeHidden();
  await page.setViewportSize({ width: 1272, height: 649 });
  await expect(botao).toBeHidden();
  await expect(pm).toBeVisible();
  await expect(barra).toBeVisible();
});

test("B-7, B-8, B-9 alertas inteiros, Pôr na sprint abaixo do texto e nada rola para o lado, em pt, es e en, claro e escuro", async ({ page, start }) => {
  const app = await abre(page, start);
  for (const [idioma, tema] of [["pt", "light"], ["es", "dark"], ["en", "light"]] as const) {
    await page.emulateMedia({ colorScheme: tema });
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    await page.goto(app.url(`/agile?visao=quadro&factory=${FABRICA}`));
    await expect(primeiro(page)).toBeVisible();
    expect(await semRolagem(page), idioma).toBeLessThanOrEqual(0);
    const sinais = page.locator(".sq-sinais[class]").first();
    expect(await sinais.evaluate((e) => e.scrollWidth - e.clientWidth), `${idioma} sinais`).toBeLessThanOrEqual(0);
    expect(await sinais.evaluate((e) => getComputedStyle(e).columnGap), idioma).toBe("8px");
    for (const li of await sinais.locator("li").all()) expect((await caixa(li)).height, `${idioma} item inteiro`).toBeLessThanOrEqual(17);
    // a visão escolhida cabe inteira na lista
    expect(await page.locator("select.agile-visao").evaluate((s: HTMLSelectElement) => {
      const c = document.createElement("canvas").getContext("2d")!;
      c.font = getComputedStyle(s).font;
      return s.clientWidth - c.measureText(s.selectedOptions[0]!.textContent!).width;
    }), `${idioma} nome da visão`).toBeGreaterThanOrEqual(24);
    const item = painel(page).locator('.qe-cel[data-situacao="andamento"] li.quadro-item').first();
    const cartaoCaixa = await caixa(item.getByTestId("quadro-cartao"));
    const por = await caixa(item.locator(".sq-pertence"));
    expect(por.y, `${idioma} abaixo do texto`).toBeGreaterThanOrEqual(cartaoCaixa.y + cartaoCaixa.height);
    expect(por.height, idioma).toBeGreaterThanOrEqual(44);
    expect((await caixa(item.getByTestId("quadro-titulo"))).width, `${idioma} título`).toBeGreaterThanOrEqual(260);
    // cabeçalho da coluna numa linha, nas duas visões: nenhum controle cruza outro nem passa da coluna
    for (const visao of [1, 0]) {
      await page.locator(".qe-modos button").nth(visao).click();
      const coluna = painel(page).locator('.qe-cabs .quadro-coluna[data-coluna="andamento"]');
      const limite = await caixa(coluna);
      const pecas = await coluna.locator(".quadro-coluna-cab > *").evaluateAll((es) => es.flatMap((e) => [e, ...e.querySelectorAll("button, input, svg")]).filter((e) => !e.closest(".sr-only") && e.parentElement!.matches(".quadro-coluna-cab")).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 1).map((r) => [r.left, r.right, r.height]).sort((a, b) => a[0]! - b[0]!));
      expect(pecas.length, idioma).toBeGreaterThanOrEqual(3);
      for (let i = 1; i < pecas.length; i++) expect(pecas[i]![0]!, `${idioma} sobreposição no cabeçalho`).toBeGreaterThanOrEqual(pecas[i - 1]![1]! - 0.5);
      expect(pecas.at(-1)![1]!, idioma).toBeLessThanOrEqual(limite.x + limite.width + 0.5);
      expect(await coluna.locator(".quadro-coluna-cab *").evaluateAll((es) => es.filter((e) => ["BUTTON", "H3", "P"].includes(e.tagName) && !e.classList.contains("quadro-mais") /* o ::after de toque passa da caixa de propósito */ && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).position !== "absolute").map((e) => e.className)), `${idioma} nada cortado`).toEqual([]);
    }
    for (const aba of await painel(page).locator(".quadro-abas button").all()) {
      // nenhuma palavra partida nem rótulo maior que o botão
      expect(await aba.evaluate((e) => [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth]), `${idioma} rótulo cabe`).toEqual([0, 0]);
      const c = await caixa(aba);
      expect(c.x + c.width, `${idioma} aba à vista`).toBeLessThanOrEqual(390 - 16 + 0.5);
      expect(c.height, idioma).toBeCloseTo(44, 0);
    }
  }
});
