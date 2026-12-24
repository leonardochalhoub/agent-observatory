// traces-modelo-negrito: na lista de Traces, o NOME do modelo sai em negrito (peso 600) e o esforço no peso normal; o texto e o title não mudam.
// Dados sintéticos pela rota mockada; nada real (o repositório é público).
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const base = {
  especialista: null, temperature: "1,0 · padrão fixo da API", startedAt: "2026-12-13T12:00:00.000Z", endedAt: null,
  durationMs: 90_000, tokens: 1_234_567, nanoUsd: 2_500_000_000, spans: 10, tools: 4, errors: 0, status: "done", project: "Filtros", tarefa: "Arrumar A e B", semProva: null,
};
const LISTA = [
  { ...base, id: 9801, name: "Worker Aurora", papel: "worker", model: "claude-sonnet-5-5", effort: "low" },
  // sem modelo registrado: a frase "modelo não registrado" não é nome de modelo, então não vai em negrito
  { ...base, id: 9802, name: "Supervisor Aurora", papel: "supervisor", model: null, effort: null },
];
// 2 traces: 2 × 1.234.567 tokens = 2.469.134; o total só serve para a tela montar o recorte
const STATS = { traces: 2, spans: 20, tokens: 2_469_134, nanoUsd: 5_000_000_000, durationMs: 180_000, tools: 8, errors: 0 };

async function mockLista(page: Page) {
  await page.route("**/api/traces*", (route) => route.fulfill({ json: { total: LISTA.length, count: LISTA.length, rows: LISTA, stats: STATS } }));
}

test("TM-1: o nome do modelo está em negrito (peso 600 ou mais) e o esforço no peso normal, a 1248 e a 390; o title da linha não muda", async ({ page, start }) => {
  const app = await start();
  await mockLista(page);
  for (const [width, height, nome] of [[1248, 790, "Sonnet 5.5"], [390, 844, "claude-sonnet-5-5"]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(app.url("/traces"));
    const linha = width === 390 ? page.getByTestId("trace-cartao").first() : page.getByTestId("trace-linha").first();
    // na tabela o nome é o curto ("Sonnet 5.5"); no cartão, o nome do modelo como veio da API
    const negrito = linha.locator("strong", { hasText: nome }).first();
    await expect(negrito, `${width}: nome do modelo`).toBeVisible();
    // 600 ou mais: negrito; o resto da célula (" · low") fica abaixo de 600
    expect(await negrito.evaluate((e) => Number(getComputedStyle(e).fontWeight)), `${width}: peso do nome`).toBeGreaterThanOrEqual(600);
    const resto = negrito.locator("xpath=..");
    expect(await resto.evaluate((e) => Number(getComputedStyle(e).fontWeight)), `${width}: peso do esforço`).toBeLessThan(600);
    // o texto visível não muda: nome, " · " e esforço
    await expect(resto, `${width}: texto da célula`).toHaveText(`${nome} · low`);
    if (width === 1248) await expect(resto, "title da linha").toHaveAttribute("title", "Modelo: claude-sonnet-5-5 · low");
  }
});

test("TM-2: sem modelo registrado, a célula diz 'modelo não registrado' no peso normal, sem negrito", async ({ page, start }) => {
  const app = await start();
  await mockLista(page);
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/traces"));
  const linha = page.getByTestId("trace-linha").nth(1);
  await expect(linha).toContainText("modelo não registrado · sem esforço");
  // 0 negritos na linha: o único <strong> possível seria o nome do modelo, e ele não existe aqui
  expect(await linha.locator("strong").count(), "negritos na linha sem modelo").toBe(0);
});
