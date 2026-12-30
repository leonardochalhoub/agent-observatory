// Tarefa 415: a página "por que levou esse tempo". A resposta da rota é inventada (Loja Aurora).
import type { Page } from "@playwright/test";
import { respostas, TAREFA, TAREFA_CITADA, type RespostaDeEsperas } from "../fixtures/pagina-tempo";
import { expect, test, type App } from "./app";

const FOTOS = process.env.OBS415_FOTOS;

async function abre(page: Page, app: App, resposta: RespostaDeEsperas | number, [width, height]: [number, number] = [1272, 649]) {
  await page.setViewportSize({ width, height });
  await page.unroute("**/api/tarefas/*/esperas");
  await page.route("**/api/tarefas/*/esperas", (r) => (typeof resposta === "number" ? r.fulfill({ status: resposta, json: { erro: "x" } }) : r.fulfill({ json: resposta })));
  await page.goto(app.url(`/tarefas/${TAREFA}/tempo`));
}
const caixa = async (page: Page, seletor: string) => (await page.locator(seletor).first().boundingBox())!;

test("análise pronta no computador: resposta antes do gráfico, motivos à vista, trechos, filtro e ampliação", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, respostas().longa);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Por que levou esse tempo?");
  await expect(page.getByRole("link", { name: "Voltar à tarefa" })).toHaveAttribute("href", `/tarefas/${TAREFA}`);
  await expect(page.getByTestId("pt-total")).toHaveText(/Relógio do pedido ao fim: 36\s+h 00\s+min/);
  await expect(page.getByTestId("pt-resposta")).toContainText("(97%) ficaram sem motivo registrado.");
  await expect(page.getByTestId("pt-parcial")).toContainText("Maior causa conhecida (parcial): Esperando você, 38");
  await expect(page.getByTestId("pt-sugestao")).toContainText("a espera pela sua resposta tomou 38");

  // do maior para o menor dentro de cada grupo, sem motivo zerado, trabalho separado de espera
  const nomes = (id: string) => page.getByTestId(id).locator(".pt-motivo").evaluateAll((e) => e.map((x) => x.getAttribute("data-motivo")));
  expect(await nomes("pt-espera")).toEqual(["sem-motivo", "pessoa", "outra-tarefa"]);
  expect(await nomes("pt-trabalho")).toEqual(["conversa-com-bot", "agente"]);
  await expect(page.locator('.pt-motivo[data-motivo="pessoa"]')).toContainText("<1%");

  for (const m of await page.locator(".pt-motivo").all()) {
    const c = (await m.boundingBox())!;
    expect(c.y + c.height, "motivo sem rolar").toBeLessThanOrEqual(649);
  }
  const [faixa, motivos, trechos] = [await caixa(page, ".pt-faixa"), await caixa(page, "section[aria-labelledby=pt-h-motivos]"), await caixa(page, "section[aria-labelledby=pt-h-trechos]")];
  expect(faixa.height).toBe(32);
  expect(faixa.width).toBeGreaterThan(motivos.width + trechos.width - 1);
  expect(motivos.x + motivos.width).toBeLessThanOrEqual(trechos.x);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  const linhas = page.getByTestId("pt-trechos").locator("tbody tr");
  await expect(linhas).toHaveCount(400);
  await expect(page.getByTestId("pt-trechos").getByRole("link", { name: `Tarefa ${TAREFA_CITADA}` })).toHaveAttribute("href", `/tarefas/${TAREFA_CITADA}/tempo`);
  const pessoa = page.locator('.pt-motivo[data-motivo="pessoa"]');
  await pessoa.focus();
  await page.keyboard.press("Enter");
  await expect(linhas).toHaveCount(2);
  await expect(linhas.first()).toContainText("você");
  await page.getByRole("button", { name: "Ver todos" }).click();
  await expect(linhas).toHaveCount(400);

  // centenas de trechos curtos: o intervalo misto se amplia pelo teclado, e a visão geral fica
  const misto = page.locator('.pt-faixa [data-motivo="misto"]').first();
  await misto.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("pt-zoom")).toBeVisible();
  await expect(page.locator(".pt-faixa").first()).toBeVisible();
  await page.getByRole("button", { name: "Fechar ampliação" }).click();
  await expect(page.getByTestId("pt-zoom")).toHaveCount(0);

  await expect(page.locator(".pt-rodape a").nth(0)).toHaveAttribute("href", new RegExp(`tarefa=${TAREFA}&periodo=6meses`));
  await expect(page.locator(".pt-rodape a").nth(1)).toHaveAttribute("href", /visao=licoes/);

  if (FOTOS)
    for (const tema of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: tema });
      await page.screenshot({ path: `${FOTOS}/pagina-${tema}-1272.png` });
    }
});

test("no celular: uma coluna, e resumo, sugestão, linha e maior motivo antes da dobra", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, respostas().longa, [390, 844]);
  await expect(page.getByTestId("pt-resposta")).toBeVisible();
  for (const s of ['[data-testid="pt-resposta"]', '[data-testid="pt-sugestao"]', ".pt-faixa", ".pt-motivo"]) {
    const c = await caixa(page, s);
    expect(c.y + c.height, s).toBeLessThanOrEqual(844);
    expect(c.x, s).toBeGreaterThanOrEqual(16);
  }
  const [motivos, trechos] = [await caixa(page, "section[aria-labelledby=pt-h-motivos]"), await caixa(page, "section[aria-labelledby=pt-h-trechos]")];
  expect(trechos.y).toBeGreaterThanOrEqual(motivos.y + motivos.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  if (FOTOS)
    for (const tema of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: tema });
      await page.screenshot({ path: `${FOTOS}/pagina-${tema}-390.png` });
    }
});

test("o que falta é dito, sem zeros nem gráfico, em até 1 s", async ({ page, start }) => {
  const app = await start();
  const r = respostas();
  // a primeira visita compila e aquece; o relógio vale das seguintes
  await abre(page, app, r.semAnalise);
  await expect(page.getByTestId("pt-indisponivel")).toBeVisible();
  const casos: [RespostaDeEsperas, string][] = [
    [r.semAnalise, "A análise desta tarefa está sendo preparada."],
    [r.aberta, "A tarefa está em andamento"],
    [r.desligada, "A gravação das análises está desligada."],
    [r.semRelogio, "Falta a hora do pedido ou da conclusão."],
  ];
  for (const [resposta, frase] of casos) {
    const antes = Date.now();
    await abre(page, app, resposta);
    await expect(page.getByTestId("pt-indisponivel")).toContainText("Análise ainda indisponível");
    expect(Date.now() - antes, frase).toBeLessThan(1_000);
    await expect(page.getByTestId("pt-indisponivel")).toContainText(frase);
    await expect(page.locator(".pt-faixa, [data-testid=pt-trechos], [data-testid=pt-total]")).toHaveCount(0);
  }
  await abre(page, app, 404);
  await expect(page.getByText("Tarefa não encontrada")).toBeVisible();
  await abre(page, app, 500);
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
});

test("sem causa conhecida não há sugestão; em inglês todo texto sai em inglês", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, respostas().semCausa);
  await expect(page.getByTestId("pt-resposta")).toContainText("ficaram sem motivo registrado.");
  await expect(page.locator("[data-testid=pt-sugestao], [data-testid=pt-parcial]")).toHaveCount(0);
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "en", url: app.origin }]);
  await abre(page, app, respostas().longa);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Why did it take this long?");
  await expect(page.getByTestId("pt-resposta")).toContainText("have no recorded reason.");
  await expect(page.getByTestId("pt-sugestao")).toContainText("Answer sooner");
  await expect(page.locator(".pt-motivo[data-motivo=pessoa]")).toContainText("Waiting for you");
});
