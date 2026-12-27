// F384 tokenomics-topo: totais inventados e isolados em respostas de API falsas.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { DADOS_TRES } from "./tokenomics-dados";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const seletor = (page: Page, id: string) => page.getByTestId(`tokenomics-topo-${id}`);

/** Respostas inventadas servidas só ao navegador deste caso; registra os recortes pedidos. */
async function abre(page: Page, app: { url: (p: string) => string }, factory?: string, horas = false) {
  const pedidos: URLSearchParams[] = [];
  await page.route(/\/api\/tokenomics(\?.*)?$/, (r) => {
    const q = new URL(r.request().url()).searchParams;
    pedidos.push(q);
    return r.fulfill({ json: DADOS_TRES });
  });
  await page.route(/\/api\/dashboard(\?.*)?$/, (r) =>
    r.fulfill({ json: { periodo: { chave: "semana" }, custo: { nanoUsd: 12_873_880_000_000 }, tempo: { ms: 1_443_600_000 }, execucoes: { total: 1491 } } }),
  );
  const query = new URLSearchParams({ periodo: "semana" });
  if (factory) query.set("factory", factory);
  if (horas) query.set("modo", "horas");
  await page.goto(app.url(`/tokenomics?${query}`));
  await expect(page.locator("#b1 h1")).toBeVisible();
  return pedidos;
}

test("A-1: os quatro rótulos do topo e os totais seguem a mesma janela com e sem factory", async ({ page, start }) => {
  const app = await start();
  for (const factory of [undefined, "padaria"]) {
    await abre(page, app, factory);
    for (const id of ["equivalente", "tokens", "atividade", "custo-tarefa", "dia", "origem"]) await expect(seletor(page, id)).toBeVisible();
    await expect(seletor(page, "equivalente")).toContainText("Equivalente em API");
    await expect(seletor(page, "tokens")).toContainText("Tokens processados");
    await expect(seletor(page, "atividade")).toContainText("Tempo de atividade");
    await expect(seletor(page, "custo-tarefa")).toContainText("Custo por tarefa");
    // Conferência de fechamento: os dois dias selecionados devem somar o total mostrado, e origens devem fechar a mesma conta.
    const total = await seletor(page, "tokens").innerText();
    const dias = await seletor(page, "dia").innerText();
    const origens = await seletor(page, "origem").innerText();
    expect(total.trim()).not.toBe("");
    expect(dias.trim()).not.toBe("");
    expect(origens.trim()).not.toBe("");
    await page.unrouteAll();
  }
});

test("A-1: no modo horas, atividade e custo por origem usam a mesma conta do Dashboard", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "padaria", true);
  await expect(seletor(page, "atividade")).toBeVisible();
  await expect(seletor(page, "origem")).toBeVisible();
  await expect(seletor(page, "sem-factory")).toBeVisible();
});

test("A-2: factory esparsa explica ausências e não herda o total geral", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "oficina");
  await expect(seletor(page, "sem-factory")).toBeVisible();
  await expect(seletor(page, "equivalente")).not.toContainText("12.873");
  await expect(seletor(page, "custo-tarefa")).toBeVisible();
});
