// F5b api-runs-rapido: a lista pede uma página, mostra o total, carrega mais sob demanda e filtra no servidor.
// Dados fictícios: 120 execuções montadas aqui, no formato do servidor paginado.
import { expect, respostaDeLista, test } from "./app";
import type { Page } from "@playwright/test";

const itens = (page: Page) => page.getByTestId("run-item").filter({ visible: true });

/** 120 execuções; as 3 mais antigas têm worker; a mais antiga se chama "Relatório de Ação". Anota cada URL pedida. */
async function cento(page: Page, pedidos: string[] = []) {
  await page.route("**/api/runs*", async (route) => {
    const url = route.request().url();
    pedidos.push(new URL(url).search);
    // o molde sai da lista inteira: a página pedida pode vir vazia (busca sem resultado)
    const body = await (await route.fetch({ url: url.split("?")[0] })).json();
    const seed = (body.runs ?? []).find((r: any) => !r.child && r.kind === "main");
    const runs = Array.from({ length: 120 }, (_, i) => ({
      ...seed, id: 5000 + i, externalId: `p${i}`, label: i === 119 ? "Relatório de Ação" : `Execução ${String(i).padStart(3, "0")}`,
      repo: "painel", branch: "main", taskId: null,
      startedAt: new Date(Date.UTC(2026, 11, 1, 12) - i * 3_600_000).toISOString(), workers: i >= 117 ? 1 : 0,
    }));
    await route.fulfill({ json: respostaDeLista(url, body, runs) });
  });
}

test("PG-1: pede só a primeira página, mostra o total e carrega mais sob demanda", async ({ page, start }) => {
  const app = await start();
  const pedidos: string[] = [];
  await cento(page, pedidos);
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-count")).toHaveText("120 execuções");
  // 50 na página: 30 à vista e 20 em "Mais 20 itens"
  await expect(itens(page)).toHaveCount(30);
  await expect(page.getByTestId("run-item")).toHaveCount(50);
  expect(pedidos.some((p) => p.includes("limit=50"))).toBe(true);
  await page.getByTestId("run-mais").click();
  await expect(page.getByTestId("run-item")).toHaveCount(100);
  await page.getByTestId("run-mais").click();
  await expect(page.getByTestId("run-item")).toHaveCount(120);
  await expect(page.getByTestId("run-mais")).toHaveCount(0);
  await expect(page.getByText("Nunca")).toHaveCount(0);
});

test("PG-2: 'Só com workers' e a busca valem para todas as execuções, não só para as carregadas", async ({ page, start }) => {
  const app = await start();
  const pedidos: string[] = [];
  await cento(page, pedidos);
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-count")).toHaveText("120 execuções");
  await page.getByLabel("Só com workers").check();
  await expect(page.getByTestId("run-count")).toHaveText("3 de 120 execuções");
  await expect(itens(page)).toHaveCount(3);
  // quem filtra é o servidor: o pedido leva o filtro
  expect(pedidos.some((p) => p.includes("workers=1"))).toBe(true);
  await page.getByLabel("Só com workers").uncheck();
  await page.getByRole("searchbox", { name: "Buscar" }).fill("RELATORIO DE ACAO");
  await expect(page.getByTestId("run-count")).toHaveText("1 de 120 execuções");
  await expect(itens(page)).toHaveCount(1);
  expect(pedidos.some((p) => /q=RELATORIO/.test(p))).toBe(true);
  await expect(page.getByRole("searchbox", { name: "Buscar" })).toBeFocused();
});

test("PG-3: a lista nunca pede a lista inteira: todo pedido de /api/runs na tela inicial leva limit", async ({ page, start }) => {
  const app = await start();
  const pedidos: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname === "/api/runs") pedidos.push(u.search);
  });
  await page.goto(app.url("/execucoes"));
  await expect(itens(page).first()).toBeVisible();
  expect(pedidos.length).toBeGreaterThan(0);
  for (const p of pedidos) expect(p).toMatch(/limit=\d+/);
  await expect(page.getByText(/não foi possível carregar|desatualizados/i)).toHaveCount(0);
});
