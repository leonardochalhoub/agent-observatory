// R-1: endereço no idioma escolhido, nos links e na barra. Dados fictícios.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { abrirEm } from "./idiomas";

const caminhos = (page: Page, seletor: string) => page.locator(seletor).evaluateAll((es) => es.map((e) => new URL((e as HTMLAnchorElement).href).pathname));
const ABAS = {
  pt: ["/", "/factories", "/agile", "/tarefas", "/execucoes", "/traces", "/finops", "/tokenomics"],
  es: ["/", "/factories", "/agile", "/tareas", "/ejecuciones", "/traces", "/finops", "/tokenomics"],
  en: ["/", "/factories", "/agile", "/tasks", "/runs", "/traces", "/finops", "/tokenomics"],
};
const MAIS = {
  pt: ["/desempenho", "/ingestao", "/agentes", "/bots", "/tipos-de-tarefas", "/linhagem", "/vigia", "/teste-simples"],
  es: ["/desempeno", "/ingesta", "/agentes", "/bots", "/tipos-de-tareas", "/linaje", "/vigia", "/teste-simples"],
  en: ["/performance", "/ingestion", "/agents", "/bots", "/task-types", "/lineage", "/watcher", "/teste-simples"],
};
const links = async (page: Page, i: keyof typeof ABAS) => {
  await expect.poll(() => caminhos(page, "header.top nav a"), { message: `abas ${i}` }).toEqual(ABAS[i]);
  await expect.poll(() => caminhos(page, "#mais-paginas a"), { message: `três pontos ${i}` }).toEqual(MAIS[i]);
};
const atual = (page: Page) => page.locator('header.top nav a[aria-current="page"]');

test("EN-1: os endereços antigos, em espanhol e em inglês abrem a mesma tela, e a barra sai no idioma", async ({ browser, start }) => {
  const app = await start();
  for (const [i, visivel, aba] of [["pt", "/tarefas", "Tarefas"], ["es", "/tareas", "Tareas"], ["en", "/tasks", "Tasks"]] as const) {
    const page = await abrirEm(browser, app.url("/ingestao"), i);
    for (const rota of ["/tarefas", "/tareas", "/tasks"]) {
      const resposta = await page.goto(app.url(rota));
      expect(resposta!.status(), `${i} ${rota}`).toBe(200);
      await expect(page.getByTestId("tarefa-lista"), `${i} ${rota}`).toBeVisible();
      await expect(page, `${i} ${rota}`).toHaveURL(app.url(visivel));
      await expect(atual(page), `${i} ${rota}`).toHaveText(aba);
    }
    await page.context().close();
  }
});

test("EN-2: os links saem no idioma escolhido", async ({ browser, start }) => {
  const app = await start();
  for (const i of ["es", "en"] as const) {
    const page = await abrirEm(browser, app.url("/"), i);
    await links(page, i);
    await page.context().close();
  }
});

test("EN-3: trocar o idioma atualiza a barra e os links, e a aba atual continua marcada", async ({ browser, start }) => {
  const app = await start();
  const page = await abrirEm(browser, app.url("/execucoes"), "pt");
  await links(page, "pt");
  for (const [i, nome, visivel, aba] of [
    ["en", "English (United States)", "/runs", "Runs"],
    ["es", "Español (España)", "/ejecuciones", "Ejecuciones"],
    ["pt", "Português (Brasil)", "/execucoes", "Execuções"],
  ] as const) {
    await page.getByRole("radio", { name: nome, exact: true }).click();
    await expect(page, i).toHaveURL(app.url(visivel));
    await links(page, i);
    await expect(atual(page), i).toHaveText(aba);
  }
});

test("EN-4: número, chave e query não mudam", async ({ browser, start }) => {
  const app = await start();
  const page = await abrirEm(browser, app.url("/tarefas/10"), "en");
  await expect(page).toHaveURL(app.url("/tasks/10"));
  await page.goto(app.url("/agile/epicos/horta"));
  await expect(page).toHaveURL(app.url("/agile/epics/horta"));
  await page.goto(app.url("/tarefas?factory=horta"));
  await expect(page).toHaveURL(/\/tasks\?(.*&)?factory=horta(&|$)/);
});
