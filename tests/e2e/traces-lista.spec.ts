// Cobertura focal da lista. Dados sintéticos e rotas mockadas.
import { expect, test } from "./app";
import { cena as cenaTrace, io, msg, TRACE_ID, trace } from "./trace-na-ordem-cena";

const longo = "Agente sintético com um nome deliberadamente muito comprido para conferir quebra de linha sem sobreposição";
const row = (id: number, name = longo) => ({
  ...trace, id, name, papel: "worker", especialista: "agentspec:python:especialista-com-nome-comprido",
  project: "projeto-sintético-com-nome-comprido", tarefa: "Tarefa sintética com nome comprido",
});
const ROWS = [row(TRACE_ID), row(9801, "Supervisor Aurora"), row(9802, "Agente Aurora")];
const STATS = { traces: 3, spans: 30, tokens: 3_703_701, nanoUsd: 7_500_000_000, durationMs: 270_000, tools: 12, errors: 0 };
async function cenaLista(page: import("@playwright/test").Page) {
  await page.route("**/api/traces*", (route) => route.fulfill({ json: { total: ROWS.length, count: ROWS.length, rows: ROWS, stats: STATS } }));
}

test("A-3: nomes longos cabem sem rolagem em 390/1272 px nos três idiomas", async ({ page, start }) => {
  const app = await start();
  await cenaLista(page);
  for (const width of [390, 1272]) {
    await page.setViewportSize({ width, height: 900 });
    for (const idioma of ["pt", "es", "en"]) {
      await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
      await page.goto(app.url("/traces"));
      if (width === 390) {
        const cartao = page.getByTestId("trace-cartao").filter({ hasText: longo }).first();
        await expect(cartao).toBeVisible();
        await expect(page.locator("table")).toBeHidden();
        const caixa = await cartao.boundingBox();
        expect(caixa).not.toBeNull();
        expect(caixa!.x).toBeGreaterThanOrEqual(0);
        expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(width + 1);
      } else {
        await expect(page.locator("ul.traces-cartoes")).toBeHidden();
        const nome = page.locator(`a.trace-nome[title="${longo}"]`).first();
        await expect(nome).toBeVisible();
        const caixa = await nome.boundingBox();
        expect(caixa).not.toBeNull();
        expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(width + 1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
});

test("A-4: filtros, estatísticas, Entrada, Saída e Dados brutos mostram conteúdo real de IO", async ({ page, start }) => {
  const app = await start();
  await cenaLista(page);
  await cenaTrace(page, {
    passos: { recebeu: msg("user", "Pedido real de teste: revisar o catálogo Aurora"), entregou: msg("assistant", "Resposta real de teste: catálogo revisado"), contexto: [], passos: [{ id: "modelo-a4", kind: "modelo", inicioMs: 1_000, duracaoMs: 500, erro: false, frase: { tipo: "texto", texto: "Revisou catálogo Aurora" }, tokens: 12, nanoUsd: 0, filhos: [], resumo: "Revisou catálogo Aurora", tem: { entrada: true, saida: true } }], total: 1, ferramentas: 0, erros: 0 },
    io: (passo) => passo === "modelo-a4" ? {
      kind: "modelo",
      input: [msg("user", "CONTEUDO_ENTRADA_A4: revisar categoria livros")],
      output: [msg("assistant", "CONTEUDO_SAIDA_A4: categoria livros revisada")],
      metadata: { model: "claude-sonnet-5-5", effort: "low", trace: TRACE_ID },
    } : io(passo),
  });
  await page.goto(app.url("/traces"));
  await expect(page.getByTestId("trace-linha")).toHaveCount(3);
  await expect(page.getByTestId("stat-traces")).toHaveText("3");
  await page.getByLabel("Papel", { exact: true }).selectOption("worker");
  await expect(page.getByTestId("trace-linha")).toHaveCount(3);
  await page.getByTestId("trace-linha").filter({ hasText: longo }).getByRole("link").first().click();
  await expect(page).toHaveURL(new RegExp(`/traces/${TRACE_ID}$`));
  const passo = page.getByTestId("passo").filter({ hasText: "Revisou catálogo Aurora" }).first();
  await expect(passo).toBeVisible();
  await passo.getByRole("button", { name: "Entrada", exact: true }).click();
  await expect(passo).toContainText("CONTEUDO_ENTRADA_A4: revisar categoria livros");
  await passo.getByRole("button", { name: "Saída", exact: true }).click();
  await expect(passo).toContainText("CONTEUDO_SAIDA_A4: categoria livros revisada");
  await passo.getByRole("button", { name: "Metadados", exact: true }).click();
  const bruto = page.getByRole("button", { name: /^Dados brutos · JSON · \d+ caracteres$/ });
  await expect(bruto).toBeVisible();
  await bruto.click();
  const jsonBruto = passo.locator("pre");
  await expect(jsonBruto).toContainText("CONTEUDO_ENTRADA_A4: revisar categoria livros");
  await expect(jsonBruto).toContainText("CONTEUDO_SAIDA_A4: categoria livros revisada");
  await expect(jsonBruto).toContainText(String(TRACE_ID));
});
