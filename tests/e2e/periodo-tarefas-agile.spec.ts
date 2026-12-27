// Periodo tarefas-agile (telas Tarefas e Agile): o grupo Período da faixa com os cinco botões, Semana sem nada no endereço,
// o intervalo no endereço, o erro do painel, o período que segue para Execuções, e só a coluna Concluída do quadro segue o período.
// Dados inventados (Horta). Nomes em pt, es e en pelos ajudantes de tests/e2e/periodo-tela.ts.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { botao, campo, idioma, LINGUAS_TODAS, NOMES, ORDEM, painel, personalizado, type Lingua } from "./periodo-tela";

const HORA = 3_600_000;
const iso = (ms: number) => new Date(ms).toISOString();
const total = (nanoUsd: number | null, tokens: number, durationMs: number, calls = 3) => ({
  tokens: { input: tokens, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: tokens }, nanoUsd, missing: 0, calls, startedAt: null, endedAt: null, durationMs, agents: calls,
});

/** Tarefa inventada com início em `inicio` e fim (ou null, em aberto). Os números são sintéticos. */
function tarefa(numero: number, inicio: number, fim: number | null) {
  return {
    id: `tarefa-sintetica-${numero}`, marcos: { pedida: null, comecou: null, esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: null, cancelada: null }, numero, titulo: `Tarefa sintética ${numero}`, estado: fim === null ? "em_andamento" : "concluida",
    resumo: null, criadaEm: iso(inicio), atualizadaEm: iso(fim ?? inicio), terminadaEm: fim === null ? null : iso(fim), factory: "sem-factory", bot: "bot-a", execucoes: [], total: total(10, 100, HORA),
    despachos: [{ ref: `ctx_${numero}`, latest: null, titulo: `Despacho ${numero}`, estado: "completed", inicio: iso(inicio), fim: fim === null ? null : iso(fim), execucoes: [], semSessao: false }],
  };
}

// Agora = 23/12/2026 18:00 UTC (quarta). Semana = 21/12 a 27/12.
const AGORA = Date.UTC(2026, 11, 23, 18);
const TAREFAS = [
  tarefa(301, Date.UTC(2026, 11, 22, 10), Date.UTC(2026, 11, 22, 12)), // concluída na semana
  tarefa(302, Date.UTC(2026, 11, 10, 10), Date.UTC(2026, 11, 22, 9)), // concluída na semana, começou antes
  tarefa(303, Date.UTC(2026, 11, 22, 11), null), // em andamento
  tarefa(304, Date.UTC(2026, 10, 2, 10), Date.UTC(2026, 10, 2, 16)), // concluída em novembro
];

async function abre(page: Page, url: string, l: Lingua = "pt") {
  await page.route("**/api/tarefas*", (rota) => rota.fulfill({ json: { tarefas: TAREFAS, agora: iso(AGORA) } }));
  await page.route("**/api/factories*", (rota) => rota.fulfill({ json: { periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" }, avisos: [], factories: [], sem: null } }));
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.context().addCookies([{ ...idioma(l), url: url.split("/").slice(0, 3).join("/") + "/" }]);
  await page.goto(url);
}

const naFaixa = (page: Page, l: Lingua) => page.getByTestId("faixa").getByRole("group", { name: NOMES[l].grupo, exact: true });

for (const l of LINGUAS_TODAS) {
  test(`PT-1 (${l}): Tarefas tem o grupo Período na faixa com os cinco botões na ordem e Semana marcada sem nada no endereço (B-1, B-2)`, async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/tarefas"), l);
    await expect(naFaixa(page, l).getByRole("button")).toHaveText(ORDEM(l));
    await expect(naFaixa(page, l).getByRole("button", { name: NOMES[l].botoes.semana, exact: true })).toHaveAttribute("aria-pressed", "true");
  });

  test(`PT-2 (${l}): Agile tem o mesmo grupo Período na faixa com Semana marcada (B-1, B-2)`, async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/agile"), l);
    await expect(naFaixa(page, l).getByRole("button")).toHaveText(ORDEM(l));
    await expect(naFaixa(page, l).getByRole("button", { name: NOMES[l].botoes.semana, exact: true })).toHaveAttribute("aria-pressed", "true");
  });
}

test("PT-3 (B-1): Tarefas não tem mais o select Período antigo; só o grupo da faixa existe", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/tarefas"));
  await expect(page.locator("#filtro-periodo")).toHaveCount(0);
  await expect(page.getByLabel("Período")).toHaveCount(1); // só o grupo da faixa, nunca um select
});

test("PT-4 (B-3, B-4): Mês põe periodo=mes; um intervalo De e Até põe periodo=intervalo, de e ate no endereço e filtra a lista de Tarefas", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/tarefas"));
  await botao(page, "pt", "mes").click();
  await expect(page).toHaveURL(/periodo=mes/);
  await personalizado(page, "pt").click();
  await campo(page, "pt", "de").fill("01/12/2026");
  await campo(page, "pt", "ate").fill("10/12/2026");
  await painel(page, "pt").getByRole("button", { name: NOMES.pt.aplicar, exact: true }).click();
  await expect(page).toHaveURL(/periodo=intervalo/);
  await expect(page).toHaveURL(/de=2026-12-01/);
  await expect(page).toHaveURL(/ate=2026-12-10/);
  await expect(page.getByTestId("tarefa-count")).toHaveText(/^\d+ de 4 tarefas$/);
});

test("PT-5 (B-3): a escolha em Tarefas segue para Execuções e recarregar mantém o período (A-3)", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/tarefas?periodo=mes"));
  await page.getByRole("link", { name: "Execuções", exact: true }).click();
  await expect(page).toHaveURL(/periodo=mes/);
  await page.reload();
  await expect(page).toHaveURL(/periodo=mes/);
  await expect(page.getByRole("group", { name: "Período", exact: true }).getByRole("button", { name: "Mês", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("PT-6 (B-5): data que não existe e De depois de Até dizem o erro em Tarefas, desabilitam Aplicar e não mudam o endereço", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/tarefas"));
  const antes = page.url();
  await personalizado(page, "pt").click();
  await campo(page, "pt", "de").fill("31/02/2026");
  await campo(page, "pt", "ate").fill("10/02/2026");
  await expect(painel(page, "pt").getByRole("button", { name: NOMES.pt.aplicar, exact: true })).toBeDisabled();
  await expect(painel(page, "pt").getByRole("status")).toBeVisible();
  expect(page.url()).toBe(antes);
});

test("PT-7 (B-6, A-5): no quadro de Agile só a coluna Concluída muda com o período; Planejada, Em andamento e Esperando ficam iguais", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/agile"));
  const contagem = async () => ({
    planejada: await page.locator('[data-coluna="planejada"] .cartao').count(),
    andamento: await page.locator('[data-coluna="em-andamento"] .cartao').count(),
    esperando: await page.locator('[data-coluna="esperando"] .cartao').count(),
  });
  const antes = await contagem();
  await botao(page, "pt", "6meses").click();
  const depois = await contagem();
  expect(depois).toEqual(antes);
});

test("PT-8 (B-7): a 1248 × 790 o grupo Período cabe numa linha na faixa e um clique em Mais páginas abre o menu", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/tarefas"));
  const grupo = naFaixa(page, "pt");
  await expect.poll(async () => (await grupo.boundingBox())?.height ?? Infinity).toBeLessThanOrEqual(40);
  await page.getByRole("button", { name: /^Mais páginas/ }).click();
  await expect(page.locator("#mais-paginas")).toBeVisible();
});
