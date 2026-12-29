// o cartão abre com mouse, teclado e toque; os links funcionam; Esc fecha; etapa ou seta sem tarefa não abre nada (A-12). Resposta inventada (Loja Aurora); npm run build antes.
import type { Browser, Page } from "@playwright/test";
import { type App, expect, test } from "./app";

// a tela lê etapas.supervisor (FaixaSupervisor): sem a chave, ela quebra antes do percurso
const IDS = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release", "retorno", "supervisor"];
const factory = (id: string) => ({ id, nome: `Factory ${id}`, resumo: "Loja.", repos: [id], estado: "parada", agentesAgora: 0, ultimaAtividade: null, tarefas: [], concluidas: 0, execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 } });
const LISTA = { periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" }, avisos: [], factories: [factory("aurora")], sem: factory("sem-factory") };
const item = (n: number) => ({ texto: `Loja Aurora ${n}`, href: `/tarefas/${n}`, worker: "Nina", especialista: "especialista-telas", desde: "2026-12-28T13:00:00Z" });
const cartaoDe = (n: number, lugar: unknown) => ({
  numero: n, sigla: `LAU-${n}`, titulo: `Loja Aurora ${n}`, lugar, desde: "2026-12-28T13:00:00Z",
  supervisor: { valor: "Davi", motivo: null },
  workers: [{ nome: "Nina", especialidade: { valor: "especialista-telas", motivo: null }, modelo: { valor: null, motivo: "sem dado" } }],
  custo: { valor: null, motivo: "custo não calculado" }, tempo: { valor: null, motivo: "sem dado" },
  links: { tarefa: `/tarefas/${n}`, spec: `/tarefas/${n}?aba=spec`, pr: null },
});
const corpo = () => ({
  periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" },
  registro: "lido",
  passagens: "lido",
  etapas: Object.fromEntries(IDS.map((id) => [id, { n: id === "implementa" ? 1 : 0, parcial: false, itens: id === "implementa" ? [item(7)] : [] }])),
  vivas: [
    { tarefa: 7, lugar: { tipo: "etapa", etapa: "implementa" }, desde: "2026-12-28T13:00:00Z", deduzida: false, modo: null },
    { tarefa: 8, lugar: { tipo: "seta", de: "spec", ate: "aprova" }, desde: "2026-12-28T13:00:00Z", deduzida: false, modo: null },
  ],
  cartoes: [cartaoDe(7, "implementa"), cartaoDe(8, "spec>aprova")],
});

async function abre(browser: Browser, app: App): Promise<Page> {
  const contexto = await browser.newContext({ viewport: { width: 1272, height: 790 } });
  const page = await contexto.newPage();
  await page.route(/\/api\/factories\?/, (r) => r.fulfill({ json: LISTA }));
  await page.route("**/api/factories/fluxo*", (r) => r.fulfill({ json: corpo() }));
  await page.goto(app.url("/factories"));
  await expect(page.getByTestId("fluxo-etapa-pedido")).toBeAttached();
  return page;
}
const cartao = (p: Page) => p.getByTestId("fluxo-cartao");

test("A-12 passar o mouse numa etapa com tarefa abre o cartão com os dados dela", async ({ browser, start }) => {
  const page = await abre(browser, await start());
  await page.getByTestId("fluxo-etapa-implementa").hover();
  await expect(cartao(page).first()).toBeVisible();
  await expect(cartao(page).first()).toContainText("Loja Aurora 7");
});

test("A-12 o cartão fica aberto enquanto o mouse vai até o link da tarefa", async ({ browser, start }) => {
  const page = await abre(browser, await start());
  await page.getByTestId("fluxo-etapa-implementa").hover();
  const link = cartao(page).first().getByRole("link", { name: "Abrir tarefa" });
  await expect(link).toBeVisible();
  await link.hover();
  await page.waitForTimeout(900); // a tolerância é de 650 ms
  await expect(cartao(page).first()).toBeVisible();
  await expect(link).toHaveAttribute("href", "/tarefas/7");
});

test("A-12 seta com tarefa abre o cartão com foco no teclado, e Esc fecha", async ({ browser, start }) => {
  const page = await abre(browser, await start());
  await page.locator('[data-testid="fluxo-seta-toque"][data-de="spec"][data-ate="aprova"]').focus();
  await expect(cartao(page).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(cartao(page)).toHaveCount(0);
});

test("A-12 o clique na etapa continua abrindo a lista de hoje", async ({ browser, start }) => {
  const page = await abre(browser, await start());
  const etapa = page.getByTestId("fluxo-etapa-implementa");
  await etapa.click();
  await expect(etapa).toHaveAttribute("aria-expanded", "true");
});

test("A-12 etapa sem tarefa não abre cartão", async ({ browser, start }) => {
  const page = await abre(browser, await start());
  await page.getByTestId("fluxo-etapa-spec").hover();
  await page.waitForTimeout(900);
  await expect(cartao(page)).toHaveCount(0);
});

test("A-12 a área de toque da seta tem pelo menos 24 px", async ({ browser, start }) => {
  const page = await abre(browser, await start());
  const caixa = await page.locator('[data-testid="fluxo-seta-toque"][data-de="spec"][data-ate="aprova"]').boundingBox();
  expect(caixa?.width ?? 0).toBeGreaterThanOrEqual(24);
  expect(caixa?.height ?? 0).toBeGreaterThanOrEqual(24);
});
