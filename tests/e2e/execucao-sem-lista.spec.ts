// F5e execucao-sem-lista: a execução aberta (cabeçalho, grafo, linha do tempo, Tabela) pede só a sua linha, nunca a lista inteira.
// Mensagens esperadas na base: "pedidos a /api/runs sem limit: expected [ '(sem parâmetros)', ... ] to deeply equal []" (EL-1/EL-2) e, em EL-3, o grafo passa de 1,5 s.
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { asstRow, expect, expected, node, test, writeRows } from "./app";

/** Anota todo pedido a /api/runs (sem sufixo) feito pela página. */
function espia(page: Page) {
  const pedidos: URL[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname === "/api/runs") pedidos.push(u);
  });
  return pedidos;
}
const semLimit = (pedidos: URL[]) => pedidos.filter((u) => !u.searchParams.has("limit")).map((u) => u.search || "(sem parâmetros)");

test("EL-1: abrir /?run=<id> e passar pelas três abas não faz nenhum pedido a /api/runs sem limit; a execução aberta pede só a sua linha (id e limit=1)", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("tree-main");
  const pedidos = espia(page);
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByTestId("graph")).toBeVisible();
  await expect(page.getByTestId("cab-titulo")).toBeVisible();
  await page.getByTestId("tab-linha").click();
  await expect(page.locator("#painel-linha")).toBeVisible();
  await expect(page.getByTestId("cab-titulo")).toBeVisible();
  await page.getByTestId("tab-tabela").click();
  await expect(page.locator("#painel-tabela")).toBeVisible();
  await expect(page.getByTestId("cab-titulo")).toBeVisible();
  expect(semLimit(pedidos), "pedidos a /api/runs sem limit").toEqual([]);
  // a lista à esquerda segue paginada (?limit=50); a execução aberta pede só a sua linha
  const daExecucao = pedidos.filter((u) => u.searchParams.has("id"));
  expect(daExecucao.length, "pedidos da execução aberta").toBeGreaterThan(0);
  for (const u of daExecucao) expect([u.searchParams.get("id"), u.searchParams.get("limit")], u.search).toEqual([String(id), "1"]);
});

test("EL-2: execução inexistente ou id malformado diz 'não encontrada' sem pedir a lista inteira", async ({ page, start }) => {
  const app = await start();
  const pedidos = espia(page);
  for (const ruim of ["999999", "123a"]) {
    await page.goto(app.url(`/?run=${ruim}`));
    await expect(page.getByText("Execução não encontrada")).toBeVisible();
    await expect(page.getByTestId("graph")).toHaveCount(0);
  }
  expect(semLimit(pedidos), "pedidos a /api/runs sem limit").toEqual([]);
});

test("EL-3: com 2.000 execuções o grafo aparece em menos de 1,5 s e sem a lista inteira", async ({ page, start }) => {
  test.setTimeout(240_000);
  const N = 2000;
  const app = await start({
    calls: expected.totals.calls + N,
    prepare: (dir) => {
      for (let i = 0; i < N; i++)
        writeRows(join(dir, "claude", `p${i % 20}`, `m${i}.jsonl`), [asstRow(`m${i}`, `2026-12-10T10:${String(i % 60).padStart(2, "0")}:00.000Z`, `msg${i}`, 1)]);
    },
  });
  const id = app.runId("tree-main");
  const pedidos = espia(page);
  // melhor de 3 aberturas: a máquina ocupada (suíte inteira em paralelo) não vira falso vermelho; é guarda do critério de tempo (na base ele já passa, só o pedido sem limit falha)
  const tempos: number[] = [];
  for (let i = 0; i < 3; i++) {
    const t0 = Date.now();
    await page.goto(app.url(`/?run=${id}`));
    await expect(node(page, "tree-main")).toBeVisible({ timeout: 10_000 });
    tempos.push(Date.now() - t0);
    if (tempos[i]! < 1500) break;
  }
  expect(semLimit(pedidos), "pedidos a /api/runs sem limit").toEqual([]);
  expect(Math.min(...tempos), `ms até o grafo aparecer (${tempos})`).toBeLessThan(1500);
});
