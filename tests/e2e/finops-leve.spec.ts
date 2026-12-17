// F5f finops-leve: a tabela por agente e a lista do cost-state vêm com 30 linhas; o resto só quando o dono abre o recolhido.
// Mensagens esperadas na base: FLV-1 "Expected length: 30 / Received length: 4x" em `byAgent` (a API devolve todos os agentes de uma vez);
// FLV-2 "recolhido 'Mais 5 itens': Expected: 1 / Received: 0" (a lista traz só as 30 linhas e a tela não sabe do resto).
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { asstRow, expect, openFinops, test, writeRows } from "./app";

const EXTRA = 40;

test("FLV-1: a tabela por agente mostra 30 linhas; abrir 'Mais N itens' pede o resto uma vez e o mostra", async ({ page, start }) => {
  test.setTimeout(120_000);
  const app = await start({
    prepare: (dir) => {
      for (let i = 0; i < EXTRA; i++) writeRows(join(dir, "claude", `p${i % 5}`, `leve${i}.jsonl`), [asstRow(`leve${i}`, `2026-12-10T11:${String(i).padStart(2, "0")}:00.000Z`, `msg${i}`, 1)]);
    },
  });
  const pedidos: string[] = [];
  const respostas: any[] = [];
  page.on("request", (r) => /\/api\/finops\?/.test(r.url()) && pedidos.push(new URL(r.url()).searchParams.get("more") ?? "(carga)"));
  page.on("response", async (r) => {
    if (/\/api\/finops\?/.test(r.url()) && !r.url().includes("more=")) respostas.push(await r.json().catch(() => null));
  });
  await openFinops(page, app);
  const secao = page.getByTestId("finops-tabela-agent");
  await expect(secao.locator("table").first().locator("tbody tr")).toHaveCount(30);
  await expect.poll(() => respostas.length).toBeGreaterThan(0);
  expect(respostas[0].byAgent).toHaveLength(30);
  const total: number = respostas[0].byAgentTotal;
  expect(total).toBeGreaterThan(30 + EXTRA - 1);
  expect(pedidos, "pedidos antes de abrir o recolhido").not.toContain("agent");
  const resto = secao.locator("details");
  await expect(resto.locator("summary")).toHaveText(`Mais ${total - 30} itens`);
  await resto.locator("summary").click();
  await expect(resto.locator("tbody tr")).toHaveCount(total - 30);
  expect(pedidos.filter((p) => p === "agent"), "pedidos com more=agent").toHaveLength(1);
  // fechar e abrir de novo não pede outra vez
  await resto.locator("summary").click();
  await resto.locator("summary").click();
  await expect(resto.locator("tbody tr")).toHaveCount(total - 30);
  expect(pedidos.filter((p) => p === "agent")).toHaveLength(1);
});

async function emulaCostState(page: Page, total: number) {
  const pedidos: string[] = [];
  await page.route(/\/api\/finops\?/, async (route) => {
    const u = new URL(route.request().url());
    const linha = (i: number) => ({ id: `sintetica-${i}`, project: "proj", models: ["claude-sonnet-5-5"], usd: 0.01, tokens: 10, live: false, costState: `cost-state.json:${i}`, transcript: null });
    if (u.searchParams.get("more") === "costState") {
      pedidos.push("costState");
      return route.fulfill({ json: { rows: Array.from({ length: total - 30 }, (_, i) => linha(30 + i)) } }).catch(() => {});
    }
    const body = await (await route.fetch()).json();
    body.quality.costState = { ...body.quality.costState, rows: Array.from({ length: 30 }, (_, i) => linha(i)), rowsTotal: total };
    await route.fulfill({ json: body }).catch(() => {});
  });
  return pedidos;
}

test("FLV-2: 'ver a fonte' mostra 30 linhas; abrir 'Mais 5 itens' pede o resto do cost-state", async ({ page, start }) => {
  const app = await start({});
  const pedidos = await emulaCostState(page, 35);
  await openFinops(page, app);
  await page.getByRole("button", { name: "ver a fonte" }).click();
  await expect(page.getByTestId("cost-state-row")).toHaveCount(30);
  expect(pedidos, "pedidos com more=costState antes de abrir").toEqual([]);
  const resto = page.locator("ul.quality details", { hasText: "Mais 5 itens" });
  await expect(resto, "recolhido 'Mais 5 itens'").toHaveCount(1);
  await resto.locator("summary").click();
  await expect(page.getByTestId("cost-state-row")).toHaveCount(35);
  expect(pedidos, "pedidos com more=costState").toHaveLength(1);
});
