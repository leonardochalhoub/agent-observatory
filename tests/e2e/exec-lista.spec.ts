import type { Page } from "@playwright/test";
import { expect, respostaDeLista, test } from "./app";

// 34 execuções sintéticas injetadas na resposta da lista, no formato do servidor
const many = async (page: Page) =>
  page.route("**/api/runs*", async (route) => {
    const url = route.request().url();
    // o molde sai da lista inteira: a página pedida pode vir vazia (busca sem resultado)
    const body = await (await route.fetch({ url: url.split("?")[0] })).json();
    const seed = body.runs.find((r: any) => r.externalId === "tree-main");
    const runs = Array.from({ length: 34 }, (_, i) => ({
      ...seed, id: 1000 + i, externalId: `x${i}`, label: `Tarefa ${String(i).padStart(2, "0")}`, repo: i % 2 ? "repo-impar" : "repo-par",
      // fora de ordem de propósito: a tela ordena por data
      startedAt: new Date(Date.UTC(2026, 11, 1, (i * 7) % 34)).toISOString(),
      workers: i === 3 ? 2 : i === 4 ? 1 : 0, judges: i === 3 ? 1 : 0, over200k: i === 3 ? 2 : 0,
    }));
    // mesma hora escrita com outro fuso: 10h-03:00 é depois de 12h Z
    const dia = (label: string, startedAt: string | null, id: number) => ({ ...seed, id, externalId: label, label, repo: "outro", startedAt, workers: 0, judges: 0, over200k: 0 });
    runs.push(dia("Fuso Z", "2027-01-01T12:00:00Z", 2000), dia("Fuso -03", "2027-01-01T10:00:00-03:00", 2001), dia("Sem data", null, 2002));
    await route.fulfill({ json: respostaDeLista(route.request().url(), body, runs) });
  });

const rows = (page: Page) => page.getByTestId("run-item").filter({ visible: true });

test("lista: nome, projeto, selos, data, busca, só com workers e 30 + resto", async ({ page, start }) => {
  const app = await start();
  await many(page);
  await page.goto(app.url("/execucoes"));
  await expect(rows(page)).toHaveCount(30);
  // mais recente primeiro: hora 33 é o i com (i*7)%34 = 33
  await expect(rows(page).first()).toContainText("Fuso -03");
  await expect(rows(page).nth(1)).toContainText("Fuso Z");
  await expect(rows(page).nth(2)).toContainText("Tarefa 29");
  const only = page.getByLabel("Só com workers");
  await expect(only).not.toBeChecked();
  await page.getByText("Mais 7 itens").click();
  await expect(rows(page)).toHaveCount(37);

  const three = rows(page).filter({ hasText: "Tarefa 03" });
  await expect(three).toContainText("repo-impar");
  await expect(three).toContainText("2 WORKERS");
  await expect(three).toContainText("1 JUIZ");
  await expect(three).toContainText("2 acima de 200k");
  await expect(rows(page).filter({ hasText: "Tarefa 00" })).not.toContainText(/worker|juiz|200k/i);

  await expect(rows(page).last()).toContainText("Sem data");
  await only.check();
  await expect(rows(page)).toHaveCount(2);
  await expect(page.getByTestId("run-count")).toHaveText("2 de 37 execuções");
  const search = page.getByRole("searchbox", { name: "Buscar" });
  // busca ignora acento e caixa, e vale junto com o filtro
  await search.fill("TAREFÁ 03");
  await expect(rows(page)).toHaveCount(1);
  await only.uncheck();
  await search.fill("repo-par");
  await expect(rows(page)).toHaveCount(17);
  // a busca acha também o que estava recolhido
  await search.fill("tarefa 00");
  await expect(rows(page)).toHaveCount(1);
  await search.fill("nada disso");
  await expect(rows(page)).toHaveCount(0);
  await expect(page.getByText("Nenhuma execução neste filtro")).toBeVisible();
});

test("dado real das fixtures: sem UUID na lista e o link abre o grafo", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/execucoes"));
  await expect(rows(page).first()).toBeVisible();
  expect(await page.locator("main").innerText()).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  await page.getByLabel("Só com workers").check();
  await page.locator(`a[href="/?run=${app.runId("tree-main")}"]`).click();
  await expect(page.getByTestId("graph")).toBeVisible();
});

test("sem execução: campos e contagem continuam", async ({ page, start }) => {
  const app = await start();
  await page.route("**/api/runs*", async (route) => route.fulfill({ json: respostaDeLista(route.request().url(), await (await route.fetch()).json(), []) }));
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-count")).toHaveText("0 execuções");
  await expect(page.getByLabel("Só com workers")).toBeVisible();
  await expect(page.getByText("Nenhuma execução registrada.")).toBeVisible();
  await page.getByLabel("Só com workers").check();
  await expect(page.getByText("Nenhuma execução neste filtro")).toBeVisible();
  await expect(page.getByTestId("run-count")).toHaveText("0 de 0 execuções");
});
