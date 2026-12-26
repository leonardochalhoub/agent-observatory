// Folha relatorio-finops (tarefa 346): o FinOps impresso como relatório. Dados INVENTADOS.
// window.print é trocado por um contador; beforeprint e afterprint são disparados pelo teste, como o navegador faria.
import type { Page } from "@playwright/test";
import { type App, expect, test } from "./app";
import { blocoPara } from "./tempo-e-custo-cena";

test.use({ timezoneId: "America/Sao_Paulo" });

const balde = (i: number) => ({
  key: `2026-12-${String(i + 1).padStart(2, "0")}`,
  metric: { calls: 900 * (i + 1), missing: 0, nanoUsd: (i + 1) * 420e9, startedAt: null, endedAt: null, durationMs: 1000, agents: 1, tokens: { input: 1000, output: 400_000, cacheWriteShort: 2_000_000, cacheWriteLong: 0, cacheRead: 90_000_000, reasoning: 0, total: 92_401_000 } },
});
const OPERACOES = ["aurora", "delta"].map((factory, i) => ({
  id: 9000 + i, agente: `agente-${i}`, titulo: `TITULO-SECRETO ${i}`, quando: "2026-12-10T10:00:00Z", projeto: "Loja Aurora", papel: "worker",
  modelos: ["modelo-x"], cobranca: "api", factory, tokens: 1000, nanoUsd: 2e9, missing: 0, calls: 3,
}));
const COST_STATE = { over: { runs: 1, usd: 1, tokens: 10 }, behind: { runs: 0, usd: 0 }, above: { runs: 0, usd: 0 }, rows: [], rowsTotal: 1 };

async function abre(page: Page, app: App, caminho = "/finops") {
  await page.addInitScript(() => {
    const w = window as unknown as { impressoes: number };
    w.impressoes = 0;
    window.print = () => void w.impressoes++;
  });
  await page.context().addCookies([{ name: "obs-tema", value: "dark", url: app.origin }]);
  await page.setViewportSize({ width: 1272, height: 800 });
  await page.route(/\/api\/finops\?/, async (route) => {
    if (new URL(route.request().url()).searchParams.get("more") === "operacoes") return route.fulfill({ json: { rows: OPERACOES } });
    const body = await (await route.fetch()).json();
    const tarefas = blocoPara("semana");
    body.tarefas = tarefas;
    body.buckets = Array.from({ length: 7 }, (_, i) => balde(i));
    body.byFactory = tarefas.porFactory.map((f) => ({ key: f.factory, nome: f.nome, metric: { ...body.total, nanoUsd: f.soma.totalNano } }));
    body.quality = { undatedCalls: 0, unpricedCalls: 0, callsWithoutTokens: 2, ignoredLines: 3, costStateDiffs: 1, costState: COST_STATE };
    await route.fulfill({ json: body }).catch(() => {});
  });
  await page.goto(app.url(caminho));
  await expect(page.getByTestId("finops-tempo")).toBeVisible();
  await expect(page.getByTestId("finops-operacoes").locator("tbody tr")).toHaveCount(2);
}

const botao = (page: Page) => page.getByRole("button", { name: "Baixar PDF", exact: true });
const impressoes = (page: Page) => page.evaluate(() => (window as unknown as { impressoes: number }).impressoes);
const evento = (page: Page, nome: "beforeprint" | "afterprint") => page.evaluate((n) => void window.dispatchEvent(new Event(n)), nome);
const cabecalho = (page: Page) => page.getByTestId("rel-cabecalho");
const main = (page: Page) => page.locator("main.finops");

/** O clique prepara a largura do papel, imprime, e o navegador avisa. Depois a tela vira papel. */
async function imprime(page: Page, largura: number) {
  const antes = await impressoes(page);
  await botao(page).click();
  await expect.poll(() => impressoes(page)).toBe(antes + 1);
  expect(await main(page).evaluate((e) => (e as HTMLElement).style.maxWidth)).toBe(`${largura}px`);
  await evento(page, "beforeprint");
  await page.emulateMedia({ media: "print" });
  await page.setViewportSize({ width: largura, height: 1000 });
}
async function volta(page: Page) {
  await evento(page, "afterprint");
  await page.emulateMedia({ media: "screen" });
  await page.setViewportSize({ width: 1272, height: 800 });
}
/** Os três gráficos inteiros e nada passando da borda direita do papel. */
async function cabeInteiro(page: Page, largura: number) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const m = document.querySelector("main.finops")!;
        const limite = m.getBoundingClientRect().right + 1;
        const sobra = Array.from(m.querySelectorAll("*"))
          .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest(".scroll") && e.getBoundingClientRect().width > 1 && e.getBoundingClientRect().right > limite)
          .map((e) => `${e.tagName}.${e.getAttribute("class")}`);
        const graficos = Array.from(m.querySelectorAll(".dias svg.recharts-surface:not(.recharts-legend-wrapper svg)"))
          .filter((s) => s.parentElement!.classList.contains("recharts-wrapper"))
          .map((s) => s.getBoundingClientRect().width / s.closest(".painel")!.getBoundingClientRect().width);
        return { sobra: sobra.slice(0, 5), graficos: graficos.length, inteiros: graficos.every((r) => r > 0.8 && r <= 1.001) };
      }),
    )
    .toEqual({ sobra: [], graficos: 3, inteiros: true });
  expect((await main(page).boundingBox())!.width).toBeLessThanOrEqual(largura + 1);
}

test("RF-1: sem filtro, o papel em retrato sai claro, inteiro, com cabeçalho e sem título de execução ou de tarefa", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expect(page.locator(".ao-cab .rel-barra")).toBeVisible();
  await expect(page.getByRole("radio", { name: "Retrato", exact: true })).toBeChecked();
  await expect(page.getByTestId("rel-sem-filtro")).toHaveText("Sem filtro: o relatório leva os nomes de todos os projetos e factories.");
  await expect(cabecalho(page)).toBeHidden();
  const avisos = page.getByTestId("finops-avisos");
  await expect(avisos.getByRole("heading")).toHaveText("Qualidade do dado: 3 avisos");

  await imprime(page, 688);
  await expect(cabecalho(page)).toBeVisible();
  for (const texto of ["Relatório de FinOps", "Gerado em", "Todas", "Todos"]) await expect(cabecalho(page)).toContainText(texto);
  for (const id of ["finops-operacoes", "finops-filtros", "finops-mais-numeros", "rel-sem-filtro", "faixa"]) await expect(page.getByTestId(id), id).toBeHidden();
  await expect(botao(page)).toBeHidden();
  for (const id of ["finops-kpis", "finops-dias", "finops-tabela-model", "finops-tabela-project", "finops-tabela-factory", "finops-tempo", "tempo-fabricas", "finops-avisos"]) await expect(page.getByTestId(id), id).toBeVisible();
  await expect(avisos.getByRole("heading")).toHaveText("Qualidade do dado: 2 avisos");
  await expect(avisos.getByRole("listitem")).toHaveCount(2);
  const texto = await page.evaluate(() => document.body.innerText);
  expect(texto).not.toMatch(/TITULO-SECRETO|cost-state|Loja Aurora: vitrine/);
  const fundo = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(Math.min(...fundo.match(/\d+/g)!.slice(0, 3).map(Number)), fundo).toBeGreaterThan(230);
  await cabeInteiro(page, 688);

  await volta(page);
  await expect(cabecalho(page)).toBeHidden();
  await expect(avisos.locator("ul")).toBeHidden();
  await expect(avisos.getByRole("heading")).toHaveText("Qualidade do dado: 3 avisos");
  expect(await main(page).evaluate((e) => (e as HTMLElement).style.maxWidth)).toBe("");
});

test("RF-2: em paisagem os gráficos também saem inteiros; o Ctrl+P traz o cabeçalho", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await evento(page, "beforeprint");
  await page.emulateMedia({ media: "print" });
  await expect(cabecalho(page)).toBeVisible();
  await volta(page);
  await page.getByRole("radio", { name: "Paisagem", exact: true }).check();
  await imprime(page, 1017);
  await cabeInteiro(page, 1017);
});

test("RF-3: com factory, projeto ou a factory do cartão, sai o bloco que ignora o filtro", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/finops?factory=aurora");
  await expect(page.getByTestId("rel-sem-filtro")).toHaveCount(0);
  await imprime(page, 688);
  await expect(cabecalho(page)).toContainText("Aurora");
  await expect(page.getByTestId("finops-tabela-factory")).toBeHidden();
  await expect(page.getByTestId("finops-tempo")).toBeVisible();
  await expect(page.getByTestId("tempo-fabricas")).toBeHidden();
  await volta(page);

  await page.getByTestId("finops-project").selectOption({ index: 1 });
  await expect(page.getByTestId("finops-operacoes").locator("tbody tr")).toHaveCount(2);
  await imprime(page, 688);
  await expect(page.getByTestId("finops-tabela-factory")).toBeHidden();
  await expect(page.getByTestId("finops-tempo")).toBeHidden();
  await volta(page);

  await abre(page, app);
  await page.getByTestId("finops-operacoes").getByRole("combobox", { name: "Factory" }).selectOption("delta");
  await imprime(page, 688);
  await expect(page.getByTestId("finops-tabela-factory")).toBeVisible();
  await expect(page.getByTestId("finops-tempo")).toBeHidden();
});
