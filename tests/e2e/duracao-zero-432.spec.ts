// A-1: apresentação de tempo zero, com a fixture sintética da árvore Agile em /tarefas/77?aba=conversa.
// Sem dados reais ou persistência: as três rotas são atendidas no navegador.
import { type Page } from "@playwright/test";
import { expect, test } from "./app";
import { resposta } from "./agile-epicos-cena";
import { grupo } from "./imagem";
import type { Historia } from "../../src/server/agile/arvore";

test.use({ timezoneId: "America/Sao_Paulo", viewport: { width: 1272, height: 800 } });
test.describe.configure({ timeout: 180_000 });
test.afterEach(async ({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));
const AGORA = "2026-12-24T17:30:00Z";
const zeros = { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 0 };
const tarefaJson = () => ({ tarefa: { numero: 77, titulo: "Tarefa sintética", resumo: null, estado: "in_progress", bot: "Bot de teste", criadaEm: "2026-12-22T09:30:00Z", atualizadaEm: AGORA, despachos: [grupo(1, null)], execucoes: [], total: { tokens: zeros, nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 } }, despachos: [grupo(1, null)] });
const conversa = (fim: string | null) => ({ numero: 77, titulo: "Tarefa sintética", descricao: null, prontoQuando: null, estado: fim ? "done" : "in_progress", bot: "Bot de teste", criadaEm: "2026-12-22T09:30:00Z", comecouEm: "2026-12-22T09:35:00Z", atualizadaEm: AGORA, terminadaEm: fim, notaFinal: null, pergunta: null, espera: null, prs: [], conversa: { completa: true, comentarios: 0, doDono: 0, acontecimentos: [] }, marcos: { pedida: "2026-12-22T09:30:00Z", comecou: "2026-12-22T09:35:00Z", esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: fim, cancelada: null } });
type Item = Pick<Historia, "coluna" | "pontos" | "medidoMin" | "comparacao" | "terminadaEm"> & Partial<Pick<Historia, "contaExecucao">>;
const historia = (x: Item): Historia => ({ numero: 77, chave: "SYN-77", titulo: "Tarefa sintética", epico: null, factory: "sintetica", coluna: x.coluna, esperaVoce: false, bot: "Bot de teste", pontos: x.pontos, medidoMin: x.medidoMin, comparacao: x.comparacao, contaExecucao: x.contaExecucao ?? null, comentarios: 0, comecouEm: "2026-12-22T09:35:00Z", mexidaEm: AGORA, terminadaEm: x.terminadaEm, lugar: null, revisao: false, estado: null, desde: null, pedidaEm: null });
async function abre(page: Page, app: { url: (p: string) => string }, item: Item, fim: string | null = item.terminadaEm) {
  await page.clock.setFixedTime(new Date(AGORA));
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.url("/") }]);
  await page.route("**/api/tarefas/77", r => r.fulfill({ json: tarefaJson() }));
  await page.route("**/api/tarefas/77/spec*", r => r.fulfill({ json: { tipo: "nenhuma" } }));
  await page.route("**/api/agile/historias/77", r => r.fulfill({ json: conversa(fim) }));
  await page.route(/\/api\/agile(\?.*)?$/, r => r.fulfill({ json: { ...resposta(), faixas: {}, ordem: { versao: 0, lista: [] }, historias: [...resposta().historias.filter(h => h.numero !== 77), historia(item)] } }));
  await page.goto(app.url("/tarefas/77?aba=conversa"));
  await expect(page.locator(".painel-pontos")).toBeVisible();
}
const painel = (page: Page) => page.locator(".painel-pontos");
const quadros = (page: Page) => painel(page).locator(".duelo .lado");

test("TZ-B1 A-1 B-1: tarefa concluída sem execução mostra sem execução registrada, sem zero ou comparação", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, { coluna: "concluida", pontos: null, medidoMin: null, comparacao: null, terminadaEm: "2026-12-22T11:30:00Z" });
  await expect(quadros(page).nth(2).locator("strong")).toHaveText("–");
  await expect(painel(page).getByText(/sem execução/i)).toBeVisible();
  await expect(painel(page).locator(".comparacao")).toHaveCount(0);
  await expect(page.getByText(/Do pedido ao fim/)).toBeVisible();
  await expect(page.locator('[data-testid="datas-marco"] [data-passo="comecou"]')).toBeVisible();
  await expect(page.locator('[data-testid="datas-marco"] [data-passo="pedida"]')).toBeVisible();
  for (const lang of ["es", "en"] as const) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: lang, url: app.url("/") }]);
    await page.reload();
    await expect(painel(page).getByText(lang === "es" ? /sin ejecución/i : /no execution/i)).toBeVisible();
  }
});

test("A-4: DatasDosMarcos só mostra duração quando existe execução, nos três idiomas", async ({ page, start }) => {
  const app = await start();
  const variants = [
    ["pt", /levou 0 min do começo ao fim/, /Do pedido ao fim/],
    ["es", /tardó 0 min desde el inicio hasta el final/, /Del pedido al final/],
    ["en", /took 0 min from start to finish/, /From request to done/],
  ] as const;
  for (const [idioma, frase, pedido] of variants) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    await page.route("**/api/agile/historias/77", r => r.fulfill({ json: conversa("2026-12-22T09:35:00Z") }));
    await abre(page, app, { coluna: "concluida", pontos: null, medidoMin: null, comparacao: null, terminadaEm: "2026-12-22T09:35:00Z" });
    const linha = page.locator('[data-testid="datas-marco"] [data-passo="concluida"]');
    await expect(linha).toBeVisible();
    await expect(linha).not.toContainText(frase);
    await expect(page.getByText(pedido)).toBeVisible();
  }
});

test("TZ-B5 A-1 B-3: ponto registrado após o fecho é dado posterior e não participa da comparação", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, { coluna: "concluida", pontos: { valor: 3, origem: "estimado", porque: null, etapas: null, escala: "fib", mudado: { em: "2026-12-23T12:00:00Z", factory: 3 }, primeiro: null, depoisDoFecho: true }, medidoMin: 90, comparacao: null, terminadaEm: "2026-12-22T11:30:00Z" });
  await expect(painel(page).getByText(/dado posterior/i)).toBeVisible();
  await expect(painel(page).locator(".comparacao")).toHaveCount(0);
  await expect(quadros(page).nth(0).locator("strong")).toHaveText("3");
  await expect(quadros(page).nth(0)).not.toContainText(/estimado antes/i);
});

test("TZ-B2 A-1 B-2: conta agregada usa tempo e custo assinados pelo servidor", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, {
    coluna: "concluida",
    pontos: { valor: 3, origem: "estimado", porque: null, etapas: null, escala: "fib", mudado: { em: "2026-12-22T11:00:00Z", factory: 3 }, primeiro: null },
    medidoMin: 75,
    comparacao: { voce: "dentro", nos: "dentro", faixaVoce: { desde: 0, ate: 240 }, faixaNos: { desde: 0, ate: 240 } },
    terminadaEm: "2026-12-22T11:30:00Z",
    contaExecucao: { origem: "soma", execucoes: 2, inicio: "2026-12-22T10:00:00Z", fim: "2026-12-22T11:15:00Z", decorridoMs: 4500000, trabalhoMs: 4500000, esperaMs: 0, agenteHorasMs: 4500000, custoUsd: 0.25, custo: "completo" },
  });
  await expect(quadros(page).nth(2).locator("strong")).toHaveText(/1 h 15 min|75 min/);
  await expect(painel(page).getByText(/soma|agregado/i)).toBeVisible();
  await expect(painel(page).getByText(/0,25/)).toBeVisible();
});

test("TZ-B5 A-1 B-3: ponto no instante do fecho continua elegível para comparação", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, {
    coluna: "concluida",
    pontos: { valor: 3, origem: "estimado", porque: null, etapas: null, escala: "fib", mudado: { em: "2026-12-22T11:30:00Z", factory: 3 }, primeiro: null },
    medidoMin: 90,
    comparacao: { voce: "dentro", nos: "dentro", faixaVoce: { desde: 0, ate: 240 }, faixaNos: { desde: 0, ate: 240 } },
    terminadaEm: "2026-12-22T11:30:00Z",
  });
  await expect(painel(page).getByText(/dado posterior/i)).toHaveCount(0);
  await expect(quadros(page).nth(2).locator("strong")).toHaveText("1 h 30 min");
  await expect(painel(page).getByText(/Sua faixa/)).toBeVisible();
});
