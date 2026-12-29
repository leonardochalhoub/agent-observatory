import { expect, test } from "./app";

const linhas = [
  { sessaoId: "fixture-worker", nome: "Ari da Loja Aurora", papel: "worker", especialidade: "agentspec:test:test-generator", modelos: ["gpt-fixture-6-mini", "gpt-fixture-6-nano"], esforcos: ["high", "xhigh"], nanoUsd: null, tarefas: [{ numero: 701, titulo: "Vitrine Aurora" }] },
  { sessaoId: "fixture-loop", nome: "Bia da Loja Aurora", papel: "executor", especialidade: "agentspec:test:test-generator", modelos: ["modelo-fixture-integral"], esforcos: ["medium"], nanoUsd: 0, tarefas: [{ numero: 702, titulo: "Estoque Aurora" }] },
];
const CABECALHOS = ["Agente", "Papel", "Especialidade", "Modelo", "Esforço"];
const CRITERIO = "A contagem considera sessões com chamada no período. 2 registros da Factory sem sessão própria ficaram fora da contagem.";

for (const tema of ["claro", "escuro"] as const) {
  test(`R-18/A-2 agentes 389: identidade e ficha responsiva ${tema}`, async ({ browser, start }) => {
    const app = await start();
    const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 }, colorScheme: tema === "escuro" ? "dark" : "light" });
    const page = await ctx.newPage();
    await page.route("**/api/agentes**", (r) => r.fulfill({ json: { rows: linhas, catalogoLido: true, registrosFactoryExcluidos: 2 } }));
    await page.goto(app.url("/agentes"));
    await expect(page.getByRole("heading", { name: "Agentes" })).toBeVisible();
    const criterio = page.locator(".agentes-criterio");
    await expect(criterio).toBeVisible();
    await expect(criterio).toHaveText(CRITERIO);
    const tabela = page.getByRole("table").first();
    await expect(tabela.getByRole("columnheader")).toHaveText(CABECALHOS);
    const larguras = await tabela.getByRole("columnheader").evaluateAll((ths) => {
      const total = ths.reduce((s, th) => s + th.getBoundingClientRect().width, 0);
      return ths.map((th) => Math.round(th.getBoundingClientRect().width / total * 100));
    });
    expect(larguras).toEqual([26, 16, 24, 20, 14]);
    const ari = tabela.getByRole("row", { name: /Ari da Loja Aurora/ });
    await expect(ari).toContainText("WORKER");
    await expect(ari).toContainText("agentspec:test:test-generator");
    await expect(ari).toContainText("gpt-fixture-6-mini");
    await expect(ari).toContainText("gpt-fixture-6-nano");
    await expect(ari).toContainText("xhigh");
    await expect(ari.locator("td").nth(3)).toHaveText(/gpt-fixture-6-mini.*gpt-fixture-6-nano/s);
    await expect(ari.locator("td").nth(4)).toHaveText(/high.*xhigh/s);
    const tarefa = ari.getByRole("link", { name: "Vitrine Aurora" });
    await expect(tarefa).toBeVisible();
    const nome = ari.getByText("Ari da Loja Aurora", { exact: true });
    const [nomeBox, tarefaBox] = await Promise.all([nome.boundingBox(), tarefa.boundingBox()]);
    expect(nomeBox).not.toBeNull();
    expect(tarefaBox).not.toBeNull();
    expect(tarefaBox!.y).toBeGreaterThanOrEqual(nomeBox!.y + nomeBox!.height);
    expect(tarefaBox!.x).toBeGreaterThanOrEqual(nomeBox!.x);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(criterio).toBeVisible();
    await expect(criterio).toHaveText(CRITERIO);
    const ficha = page.locator(".cartao-agente").filter({ hasText: "Ari da Loja Aurora" }).first();
    await expect(ficha).toBeVisible();
    const padding = await ficha.evaluate((el) => getComputedStyle(el).paddingLeft);
    expect(padding).toBe("12px");
    await expect(ficha).toContainText("Vitrine Aurora");
    await expect(ficha).toContainText("não registrado");
    await expect(ficha).toContainText("gpt-fixture-6-mini");
    for (const rotulo of ["Agente", "Papel", "Especialidade", "Modelo", "Esforço", "Tarefa"]) {
      await expect(ficha).toContainText(rotulo);
    }
    await expect(page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).resolves.toBe(true);
    await ctx.close();
  });
}
