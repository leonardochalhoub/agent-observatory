// traces-modelo-negrito: na lista de Traces, o NOME do modelo sai em negrito (peso 600) e o esforço no peso normal; o texto e o title não mudam.
// Título cortado: vira botão com dica (foco abre, clique fixa, Esc fecha); título que cabe inteiro segue como texto.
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
const HAIKU = [{ ...base, id: 9803, name: "Worker Brisa", papel: "worker", model: "claude-haiku-5-5", effort: "medium" }];
// título sintético com mais de 200 caracteres: cortado em duas linhas em qualquer largura; e um título curto, que cabe
const TITULO_LONGO = "Tarefa sintética de título longo: ".repeat(8).trim();
const TITULO_CURTO = "Tarefa curta";
const LISTA_COM_TITULO = (tarefa: string) => [{ ...base, id: 9804, name: "Worker Cobalto", papel: "worker", model: "claude-sonnet-5-5", effort: "low", tarefa }];
// 2 traces: 2 × 1.234.567 tokens = 2.469.134; o total só serve para a tela montar o recorte
const STATS = { traces: 2, spans: 20, tokens: 2_469_134, nanoUsd: 5_000_000_000, durationMs: 180_000, tools: 8, errors: 0 };

async function mockLista(page: Page, linhas: unknown[] = LISTA) {
  await page.route("**/api/traces*", (route) => route.fulfill({ json: { total: linhas.length, count: linhas.length, rows: linhas, stats: STATS } }));
}

test("TM-1: o nome do modelo Sonnet está em negrito (peso 600 ou mais) e o esforço no peso normal, a 1248 e a 390; o title da linha não muda", async ({ page, start }) => {
  const app = await start();
  await mockLista(page);
  for (const [width, height] of [[1248, 790], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(app.url("/traces"));
    const linha = width === 390 ? page.getByTestId("trace-cartao").first() : page.getByTestId("trace-linha").first();
    // na tabela e no cartão o nome é o curto ("Sonnet 5.5"), não o id cru
    const negrito = linha.locator("strong", { hasText: "Sonnet 5.5" }).first();
    await expect(negrito, `${width}: nome do modelo`).toBeVisible();
    // 600 ou mais: negrito; o resto da célula (" · low") fica abaixo de 600
    expect(await negrito.evaluate((e) => Number(getComputedStyle(e).fontWeight)), `${width}: peso do nome`).toBeGreaterThanOrEqual(600);
    const resto = negrito.locator("xpath=..");
    expect(await resto.evaluate((e) => Number(getComputedStyle(e).fontWeight)), `${width}: peso do esforço`).toBeLessThan(600);
    // o texto visível não muda: nome, " · " e esforço; o title técnico é o mesmo nos dois tamanhos
    await expect(resto, `${width}: texto da célula`).toHaveText("Sonnet 5.5 · low");
    await expect(resto, `${width}: title da linha`).toHaveAttribute("title", "Modelo: claude-sonnet-5-5 · low");
  }
});

test("TM-2: o modelo Haiku aparece como 'Haiku 5.5' em negrito, a 1248 e a 390; o id cru não aparece no texto", async ({ page, start }) => {
  const app = await start();
  await mockLista(page, HAIKU);
  for (const [width, height] of [[1248, 790], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(app.url("/traces"));
    const linha = width === 390 ? page.getByTestId("trace-cartao").first() : page.getByTestId("trace-linha").first();
    const negrito = linha.locator("strong", { hasText: "Haiku 5.5" }).first();
    await expect(negrito, `${width}: nome do modelo`).toBeVisible();
    expect(await negrito.evaluate((e) => Number(getComputedStyle(e).fontWeight)), `${width}: peso do nome`).toBeGreaterThanOrEqual(600);
    await expect(linha, `${width}: texto sem o id cru`).not.toContainText("claude-haiku-5-5");
  }
});

test("TM-3: sem modelo registrado, a célula diz 'modelo não registrado' no peso normal, sem negrito", async ({ page, start }) => {
  const app = await start();
  await mockLista(page);
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/traces"));
  const linha = page.getByTestId("trace-linha").nth(1);
  await expect(linha).toContainText("modelo não registrado · sem esforço");
  // 0 negritos na linha: o único <strong> possível seria o nome do modelo, e ele não existe aqui
  expect(await linha.locator("strong").count(), "negritos na linha sem modelo").toBe(0);
});

test("TM-4: título cortado vira botão: o foco abre a dica com o título inteiro, o clique a fixa sem mudar a URL e o Esc fecha", async ({ page, start }) => {
  const app = await start();
  await mockLista(page, LISTA_COM_TITULO(TITULO_LONGO));
  await page.setViewportSize({ width: 1272, height: 790 });
  await page.goto(app.url("/traces"));
  const linha = page.getByTestId("trace-linha").first();
  const titulo = linha.getByTestId("trace-tarefa");
  const dica = linha.getByRole("tooltip");
  await expect(titulo, "título cortado é botão").toHaveAttribute("role", "button");
  await expect(titulo, "title com o texto inteiro, para o mouse").toHaveAttribute("title", TITULO_LONGO);
  await expect(dica, "dica fechada").toBeHidden();
  const endereco = page.url();
  await titulo.focus();
  await expect(dica, "o foco abre a dica").toBeVisible();
  await expect(dica, "a dica traz o título inteiro").toHaveText(TITULO_LONGO);
  await titulo.click();
  // o clique fixa a dica: ela segue aberta quando o foco sai do título
  await page.keyboard.press("Tab");
  await expect(dica, "o clique fixa a dica").toBeVisible();
  expect(page.url(), "o clique no título não muda a URL").toBe(endereco);
  await page.keyboard.press("Escape");
  await expect(dica, "o Esc fecha a dica").toBeHidden();
});

test("TM-5: título que cabe inteiro não vira botão: segue como texto, e o clique na linha abre o trace", async ({ page, start }) => {
  const app = await start();
  await mockLista(page, LISTA_COM_TITULO(TITULO_CURTO));
  await page.setViewportSize({ width: 1272, height: 790 });
  await page.goto(app.url("/traces"));
  const linha = page.getByTestId("trace-linha").first();
  const titulo = linha.getByTestId("trace-tarefa");
  await expect(titulo).toHaveText(TITULO_CURTO);
  await expect(titulo, "sem botão").not.toHaveAttribute("role", "button");
  await expect(linha.getByRole("tooltip"), "sem dica").toHaveCount(0);
  await titulo.click();
  await expect(page).toHaveURL(/\/traces\/9804$/);
});
