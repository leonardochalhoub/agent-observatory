// A-1 da tela do fluxo: a faixa do SUPERVISOR não aparece, e cada tarefa viva conta uma vez na soma, a só com o SUPERVISOR inclusive (seta Pedido → Spec). Dados inventados (Loja Aurora).
import type { Browser, Page } from "@playwright/test";
import { type App, expect, test } from "./app";

// a tela lê etapas.supervisor enquanto a faixa existe: o mock traz a chave, como a resposta da base
const IDS = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release", "retorno", "supervisor"];
const SEM_FONTE = ["spec", "aprova", "plano"];
const item = (n: number, over: Record<string, unknown> = {}) => ({ texto: `Loja Aurora ${n}`, href: `/tarefas/${n}`, worker: null, especialista: null, desde: null, ...over });
const etapas = (n: Record<string, unknown[]>, parciais: string[] = []) => Object.fromEntries(IDS.map((id) => [id, SEM_FONTE.includes(id) ? { n: null, parcial: false, itens: [] } : { n: (n[id] ?? []).length, parcial: parciais.includes(id), itens: n[id] ?? [] }]));
const corpo = (n: Record<string, unknown[]>, parciais: string[] = []) => ({ periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" }, registro: parciais.length ? "parcial" : "lido", etapas: etapas(n, parciais) });
const TODAS = corpo({ pedido: [item(1), item(2)], implementa: [item(7, { worker: "Nina", especialista: "especialista-telas", desde: "2026-12-24T14:00:00Z" })], evidencia: [item(7)] }, ["evidencia"]);
const factory = (id: string) => ({ id, nome: `Factory ${id}`, resumo: "Loja.", repos: [id], estado: "parada", agentesAgora: 0, ultimaAtividade: null, tarefas: [], concluidas: 0, execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 } });
const LISTA = { periodo: TODAS.periodo, avisos: [], factories: [factory("aurora")], sem: factory("sem-factory") };
const etapa = (p: Page, id: string) => p.getByTestId(`fluxo-etapa-${id}`);

async function abre(browser: Browser, app: App) {
  const contexto = await browser.newContext({ viewport: { width: 1248, height: 790 } });
  const page: Page = await contexto.newPage();
  await page.route(/\/api\/factories\?/, (r) => r.fulfill({ json: LISTA }));
  await page.route("**/api/factories/fluxo*", (r) => r.fulfill({ json: TODAS }));
  await page.goto(app.url("/factories"));
  return { page, contexto };
}

test("A-1 sem a linha do SUPERVISOR: a etapa supervisor vinda do servidor não vira faixa nem botão", async ({ browser, start }) => {
  const app = await start();
  const { page, contexto } = await abre(browser, app);
  await page.route("**/api/factories/fluxo*", (r) => r.fulfill({ json: { ...TODAS, etapas: { ...TODAS.etapas, supervisor: { n: 1, parcial: false, itens: [item(9)] } } } }));
  await page.reload();
  await expect(etapa(page, "pedido")).toBeAttached();
  await expect(page.getByText("Com o SUPERVISOR")).toHaveCount(0);
  await expect(page.getByTestId("fluxo-supervisor-abre")).toHaveCount(0);
  await expect(page.getByTestId("fluxo-etapa-supervisor")).toHaveCount(0);
  await contexto.close();
});

test("A-1 soma: cada tarefa viva aparece uma vez nas etapas e setas, a só com o SUPERVISOR inclusive", async ({ browser, start }) => {
  const app = await start();
  const { page, contexto } = await abre(browser, app);
  const vivas = [
    { tarefa: 1, lugar: { tipo: "etapa", etapa: "implementa" }, desde: "2026-12-28T13:00:00Z", deduzida: false, modo: null },
    { tarefa: 2, lugar: { tipo: "seta", de: "spec", ate: "aprova" }, desde: "2026-12-28T13:00:00Z", deduzida: false, modo: null },
    { tarefa: 3, lugar: { tipo: "etapa", etapa: "release" }, desde: "2026-12-28T13:00:00Z", deduzida: false, modo: null },
    // a tarefa só com o SUPERVISOR (sem passo, PR nem spec) fica na seta Pedido → Spec, como a conta da criação (D3 da spec)
    { tarefa: 4, lugar: { tipo: "seta", de: "pedido", ate: "spec" }, desde: "2026-12-28T13:00:00Z", deduzida: false, modo: null },
  ];
  await page.route("**/api/factories/fluxo*", (r) => r.fulfill({ json: { ...TODAS, vivas } }));
  await page.reload();
  await expect(etapa(page, "pedido")).toBeAttached();
  const marcados = page.locator('[data-testid^="fluxo-etapa-"][data-cores], [data-testid="fluxo-seta"][data-cores]');
  await expect.poll(() => marcados.count()).toBeGreaterThan(0);
  const soma = await marcados.evaluateAll((els) => els.reduce((n, el) => n + (el.getAttribute("data-cores") ?? "").split(",").filter(Boolean).length, 0));
  expect(soma).toBe(vivas.length);
  await contexto.close();
});
