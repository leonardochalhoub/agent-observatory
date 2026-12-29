// a lição gravada corre pela seta de retorno e o número sobe na chegada; sem lição, a seta fica apagada (A-10). Resposta inventada (Loja Aurora); npm run build antes.
import type { Browser, Page } from "@playwright/test";
import { type App, expect, test } from "./app";

// a tela lê etapas.supervisor (FaixaSupervisor): sem a chave, ela quebra antes do percurso
const IDS = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release", "retorno", "supervisor"];
const factory = (id: string) => ({ id, nome: `Factory ${id}`, resumo: "Loja.", repos: [id], estado: "parada", agentesAgora: 0, ultimaAtividade: null, tarefas: [], concluidas: 0, execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 } });
const LISTA = { periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" }, avisos: [], factories: [factory("aurora")], sem: factory("sem-factory") };
/** A conta pesada fica em 3 lições: qualquer subida na tela tem de vir da passagem que chega pelo leve. */
const corpo = () => ({
  periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" },
  registro: "lido",
  passagens: "lido",
  etapas: Object.fromEntries(IDS.map((id) => [id, { n: id === "retorno" ? 3 : 0, parcial: false, itens: [] }])),
  vivas: [],
});
/** Saída do Release de uma tarefa; `extra` põe ou tira o campo `licao`. */
const saidaRelease = (n: number, extra: Record<string, unknown>) => ({
  n, passagem: `00000000000${n}`, evento: "saida", etapa: "release", hora: "2026-12-28T13:00:00Z", modo: "trabalho", folha: "T-20261228-loja-aurora", supervisor: "Davi", tarefa: 7, ...extra,
});
const retorno = (p: Page) => p.getByTestId("fluxo-etapa-retorno");
/** a seta de retorno, do Release ao Pedido: só existe quando há lição */
const seta = (p: Page) => p.locator('[data-testid="fluxo-seta"][data-de="retorno"][data-ate="pedido"]');

async function abre(browser: Browser, app: App, leve: (k: number) => unknown[]) {
  const contexto = await browser.newContext({ viewport: { width: 1272, height: 790 } });
  const page: Page = await contexto.newPage();
  let pedidos = 0;
  await page.route(/\/api\/factories\?/, (r) => r.fulfill({ json: LISTA }));
  await page.route("**/api/factories/fluxo*", (r) => r.fulfill({ json: corpo() }));
  await page.route("**/api/factories/fluxo/leve*", (r) => {
    pedidos += 1;
    return r.fulfill({ json: { n: pedidos, novas: leve(pedidos), recomeca: false, estado: "lido" } });
  });
  await page.goto(app.url("/factories"));
  await expect(page.getByTestId("fluxo-etapa-pedido")).toBeAttached();
  return { page, contexto };
}

test("A-10 lição gravada corre pela seta de retorno e o número sobe de 3 para 4 na chegada", async ({ browser, start }) => {
  const app = await start();
  const { page, contexto } = await abre(browser, app, (k) => (k === 1 ? [saidaRelease(1, { licao: "L-7" })] : []));
  await expect(retorno(page)).toContainText("3 lições novas");
  await expect.poll(() => seta(page).getAttribute("data-correndo"), { timeout: 20_000 }).toBe("sim");
  await expect(retorno(page)).toContainText("4 lições novas");
  await contexto.close();
});

test("A-10 release com 'nenhuma' mostra 'sem lição nova' e a seta de retorno fica apagada", async ({ browser, start }) => {
  const app = await start();
  const { page, contexto } = await abre(browser, app, (k) => (k === 1 ? [saidaRelease(1, { licao: "nenhuma" })] : []));
  await expect(retorno(page)).toContainText("sem lição nova", { timeout: 20_000 });
  await expect(seta(page)).toHaveCount(0);
  await contexto.close();
});

test("A-10 release sem o campo licao mostra 'sem dado' e não soma lição", async ({ browser, start }) => {
  const app = await start();
  const { page, contexto } = await abre(browser, app, (k) => (k === 1 ? [saidaRelease(1, {})] : []));
  await expect(retorno(page)).toContainText("sem dado", { timeout: 20_000 });
  await expect(retorno(page)).toContainText("3 lições novas");
  await expect(seta(page)).toHaveCount(0);
  await contexto.close();
});

test("A-10 a mesma saída de release, entregue em dois pedidos, soma uma lição só", async ({ browser, start }) => {
  const app = await start();
  const { page, contexto } = await abre(browser, app, () => [saidaRelease(1, { licao: "L-7" })]);
  await expect(retorno(page)).toContainText("4 lições novas", { timeout: 20_000 });
  await page.waitForTimeout(6_000); // mais um pedido leve, que devolve a mesma linha
  await expect(retorno(page)).toContainText("4 lições novas");
  await expect(retorno(page)).not.toContainText("5 lições novas");
  await contexto.close();
});
