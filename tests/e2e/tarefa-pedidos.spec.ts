// Folha pagina-tarefa-pedidos: quantos pedidos a página faz. Encerrada não repete (B-1), a mesma URL sai uma vez só (B-2)
// e tarefa em andamento continua ao vivo (B-3). EventSource e relógio falsos; dados inventados (Loja Aurora).
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { type App, expect, test } from "./app";
import { grupo } from "./imagem";

type Inicio = (o?: { env?: Record<string, string | undefined> }) => Promise<App>;
type Contas = { tarefa: number; runs: number; historias: number; spec: number };

/** Sobe o app com o ao vivo e o relógio falsos e conta os pedidos da página por tipo. */
async function prepara(page: Page, start: Inicio) {
  const app = await start({ env: { FACTORY_SPECS_DIR: mkdtempSync(join(tmpdir(), "obs-spec-")) } });
  await page.addInitScript(() => {
    const w = window as any;
    w.__fontes = [];
    w.EventSource = class extends EventTarget {
      constructor() {
        super();
        w.__fontes.push(this);
      }
      close() {}
    };
  });
  await page.clock.install({ time: new Date("2027-01-02T15:00:00.000Z") });
  const contas: Contas = { tarefa: 0, runs: 0, historias: 0, spec: 0 };
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname === "/api/tarefas/77") contas.tarefa++;
    else if (u.pathname === "/api/runs" && u.searchParams.has("id")) contas.runs++;
    else if (u.pathname === "/api/agile/historias/77") contas.historias++;
    else if (u.pathname === "/api/tarefas/77/spec") contas.spec++;
  });
  return { app, contas, run: app.runId("sup-main") };
}

/** A tarefa 77 inventada no estado pedido, com um supervisor de execução real; conversa e spec respondem na hora. */
async function abreTarefa(page: Page, start: Inicio, estado: string) {
  const p = await prepara(page, start);
  const despachos = [grupo(1, p.run)];
  const tarefa = {
    numero: 77, titulo: "Vitrine da Loja Aurora", resumo: "", estado, bot: "bot-a", criadaEm: "2026-12-22T12:00:00Z", atualizadaEm: "2026-12-22T15:00:00Z",
    despachos, execucoes: [p.run], total: despachos[0]!.total,
  };
  await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: { tarefa, despachos } }));
  await page.route("**/api/tarefas/77/spec*", (r) => r.fulfill({ json: { tipo: "nenhuma" } }));
  await page.route("**/api/agile/historias/77", (r) => r.fulfill({ json: { conversa: { comentarios: 0 } } }));
  await page.goto(p.app.url("/tarefas/77?aba=arquitetura"));
  await expect.poll(() => Math.min(p.contas.runs, p.contas.historias, p.contas.spec)).toBeGreaterThan(0);
  await expect(page.getByTestId("graph")).toBeVisible();
  return p;
}

let avisos = 0;
/** Um aviso ao vivo sem lista de execuções (mudança do Orca): atinge toda busca que assina. */
const avisa = (page: Page, runIds?: number[]) =>
  page.evaluate(([ts, ids]) => (window as any).__fontes.at(-1)?.dispatchEvent(Object.assign(new Event("change"), { data: JSON.stringify({ ts, runIds: ids ?? undefined }) })), [`aviso-${++avisos}`, runIds ?? null] as const);

/** Três rodadas de aviso, cada uma passando a janela mínima de 10 s da página. */
async function rodadas(page: Page, contas: Contas) {
  for (let i = 0; i < 3; i++) {
    const antes = contas.tarefa;
    await avisa(page);
    await page.clock.runFor(11_000);
    await expect.poll(() => contas.tarefa, "o aviso chegou à página").toBeGreaterThan(antes);
    // tempo real para a resposta chegar antes do próximo aviso
    await page.waitForTimeout(700);
  }
}

for (const estado of ["done", "canceled"]) {
  test(`TP-1 [B-1] tarefa ${estado}: aviso e relógio não repetem a lista da execução, a conversa nem a spec`, async ({ page, start }) => {
    const { contas } = await abreTarefa(page, start, estado);
    await page.waitForTimeout(1_000);
    const antes = { ...contas };
    await rodadas(page, contas);
    expect({ runs: contas.runs, historias: contas.historias, spec: contas.spec }).toEqual({ runs: antes.runs, historias: antes.historias, spec: antes.spec });
  });
}

test("TP-2 [B-3] tarefa em andamento: a lista da execução, a conversa e a spec seguem sendo pedidas", async ({ page, start }) => {
  const { contas } = await abreTarefa(page, start, "in_progress");
  await page.waitForTimeout(1_000);
  const antes = { ...contas };
  await rodadas(page, contas);
  expect(contas.runs).toBeGreaterThan(antes.runs);
  expect(contas.historias).toBeGreaterThan(antes.historias);
  expect(contas.spec).toBeGreaterThan(antes.spec);
});

test("TP-3 [B-2] na execução, cabeçalho e grafo dividem um pedido da lista, ao abrir e a cada aviso", async ({ page, start }) => {
  const { app, contas, run } = await prepara(page, start);
  await page.goto(app.url(`/?run=${run}`));
  await expect(page.getByTestId("cab-titulo")).toBeVisible();
  await expect(page.getByTestId("graph")).toBeVisible();
  await page.waitForTimeout(1_000);
  expect(contas.runs).toBe(1);
  await avisa(page, [run]);
  await page.clock.runFor(3_000);
  await expect.poll(() => contas.runs).toBeGreaterThan(1);
  await page.waitForTimeout(1_000);
  expect(contas.runs).toBe(2);
});
